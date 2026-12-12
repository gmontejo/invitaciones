import { eq } from "drizzle-orm";

import { db } from "@/db";
import { invitations, type InvitationMedia } from "@/db/schema";
import { getOwnedInvitation } from "@/domain/invitations";
import { jsonError, readJson, str } from "@/lib/api";
import { getCurrentUser } from "@/lib/session";
import { deleteKeys, isSafeKey, mediaKey, objectSize, presignUpload } from "@/lib/storage";
import { randomToken } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Slot = keyof InvitationMedia;
const SLOTS: Slot[] = ["hero", "intro", "g1", "g2", "g3", "g4", "music"];
const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const AUDIO_TYPES: Record<string, string> = { "audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/ogg": "ogg" };
const MAX_IMAGE = 8 * 1024 * 1024;
const MAX_AUDIO = 12 * 1024 * 1024;

async function owned(id: string) {
  const user = await getCurrentUser();
  if (!user) return { error: jsonError("Tu sesión venció. Entrá de nuevo.", 401) };
  const inv = await getOwnedInvitation(id, user.id, user.isAdmin);
  if (!inv) return { error: jsonError("No encontramos la invitación.", 404) };
  return { inv };
}

const isSlot = (v: unknown): v is Slot => typeof v === "string" && (SLOTS as string[]).includes(v);

/** Pide la URL para subir una foto o la canción. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { inv, error } = await owned((await params).id);
  if (error) return error;
  const body = await readJson<{ slot?: unknown; type?: unknown; size?: unknown }>(request);
  if (!body || !isSlot(body.slot)) return jsonError("Lugar de foto inválido.");
  const type = String(body.type ?? "");
  const size = Number(body.size);
  const music = body.slot === "music";
  const ext = music ? AUDIO_TYPES[type] : IMAGE_TYPES[type];
  if (!ext) return jsonError(music ? "Subí un mp3 o m4a." : "Subí una foto JPG, PNG o WebP.");
  if (!Number.isFinite(size) || size <= 0 || size > (music ? MAX_AUDIO : MAX_IMAGE)) {
    return jsonError(music ? "La canción puede pesar hasta 12 MB." : "La foto puede pesar hasta 8 MB.");
  }
  const key = mediaKey(inv.id, body.slot, randomToken(8), ext);
  return Response.json({ key, uploadUrl: await presignUpload(key, type) });
}

/** Asocia el archivo ya subido al lugar. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { inv, error } = await owned((await params).id);
  if (error) return error;
  const body = await readJson<{ slot?: unknown; key?: unknown; name?: unknown }>(request);
  if (!body || !isSlot(body.slot)) return jsonError("Lugar de foto inválido.");
  const key = String(body.key ?? "");
  if (!isSafeKey(key) || !key.startsWith(`inv/${inv.id}/media/${body.slot}-`)) return jsonError("Archivo inválido.");
  if ((await objectSize(key)) === null) return jsonError("El archivo no llegó. Probá subirlo de nuevo.");

  const previous = inv.media[body.slot]?.key;
  const media: InvitationMedia = { ...inv.media, [body.slot]: { key, name: str(body.name, 80) || undefined } };
  await db.update(invitations).set({ media, updatedAt: new Date() }).where(eq(invitations.id, inv.id));
  if (previous && previous !== key) await deleteKeys([previous]).catch(() => {});
  return Response.json({ ok: true });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { inv, error } = await owned((await params).id);
  if (error) return error;
  const slot = new URL(request.url).searchParams.get("slot");
  if (!isSlot(slot)) return jsonError("Lugar de foto inválido.");
  const previous = inv.media[slot]?.key;
  const media: InvitationMedia = { ...inv.media };
  delete media[slot];
  await db.update(invitations).set({ media, updatedAt: new Date() }).where(eq(invitations.id, inv.id));
  if (previous) await deleteKeys([previous]).catch(() => {});
  return Response.json({ ok: true });
}
