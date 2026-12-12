import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { photos } from "@/db/schema";
import { invitationByPhotoToken, MAX_PHOTO_BYTES, MAX_THUMB_BYTES } from "@/invitation/photos";
import { jsonError, readJson } from "@/lib/api";
import { deleteKeys, objectSize } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** El invitado avisa que terminó de subir: se verifica que el archivo esté. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const inv = await invitationByPhotoToken((await params).token);
  if (!inv) return jsonError("Este QR no es válido.", 404);
  const body = await readJson<{ id?: unknown }>(request, 1024);
  const id = String(body?.id ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return jsonError("Datos inválidos.");

  const photo = await db.query.photos.findFirst({
    where: and(eq(photos.id, id), eq(photos.invitationId, inv.id)),
  });
  if (!photo) return jsonError("No encontramos esa foto.", 404);
  if (photo.ready) return Response.json({ ok: true });

  const [size, thumb] = await Promise.all([objectSize(photo.key), objectSize(photo.thumbKey)]);
  if (!size || !thumb) return jsonError("La foto no terminó de subir. Probá de nuevo.", 409);
  if (size > MAX_PHOTO_BYTES || thumb > MAX_THUMB_BYTES) {
    await deleteKeys([photo.key, photo.thumbKey]);
    await db.delete(photos).where(eq(photos.id, photo.id));
    return jsonError("La foto es demasiado grande.");
  }
  await db.update(photos).set({ ready: true, bytes: size }).where(eq(photos.id, photo.id));
  return Response.json({ ok: true });
}
