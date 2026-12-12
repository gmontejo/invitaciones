import { and, count, eq } from "drizzle-orm";

import { db } from "@/db";
import { photos } from "@/db/schema";
import { boothState, invitationByPhotoToken, MAX_PHOTO_BYTES, MAX_PHOTOS } from "@/invitation/photos";
import { jsonError, readJson, str } from "@/lib/api";
import { photoKey, photoThumbKey, presignUpload } from "@/lib/storage";

export const dynamic = "force-dynamic";

type Body = { author?: unknown; width?: unknown; height?: unknown; bytes?: unknown };

/** Reserva una foto y devuelve dónde subirla (foto grande y miniatura). */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const inv = await invitationByPhotoToken((await params).token);
  if (!inv) return jsonError("Este QR no es válido.", 404);
  const state = boothState(inv);
  if (state === "sin-extra") return jsonError("Esta invitación no tiene fotos en vivo.", 403);
  if (state === "vencida") return jsonError("Ya no se pueden subir fotos a este evento.", 410);

  const body = await readJson<Body>(request, 4096);
  if (!body) return jsonError("Datos inválidos.");
  const bytes = Number(body.bytes) || 0;
  if (bytes <= 0 || bytes > MAX_PHOTO_BYTES) return jsonError("La foto es demasiado grande.");

  const [{ value: total }] = await db
    .select({ value: count() })
    .from(photos)
    .where(and(eq(photos.invitationId, inv.id), eq(photos.ready, true)));
  if (total >= MAX_PHOTOS) return jsonError("Este evento llegó al máximo de fotos.", 429);

  const [photo] = await db
    .insert(photos)
    .values({
      invitationId: inv.id,
      key: "",
      thumbKey: "",
      width: Math.max(0, Math.min(20000, Math.round(Number(body.width) || 0))),
      height: Math.max(0, Math.min(20000, Math.round(Number(body.height) || 0))),
      author: str(body.author, 40),
    })
    .returning({ id: photos.id });
  const key = photoKey(inv.id, photo!.id);
  const thumbKey = photoThumbKey(inv.id, photo!.id);
  await db.update(photos).set({ key, thumbKey }).where(eq(photos.id, photo!.id));

  return Response.json({
    id: photo!.id,
    uploadUrl: await presignUpload(key, "image/jpeg"),
    thumbUrl: await presignUpload(thumbKey, "image/jpeg"),
  });
}
