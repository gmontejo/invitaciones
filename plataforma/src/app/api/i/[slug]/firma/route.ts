import { db } from "@/db";
import { guestbook } from "@/db/schema";
import { invitationBySlug, isLive } from "@/invitation/load";
import { jsonError, readJson, str } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Libro de firmas. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const inv = await invitationBySlug((await params).slug);
  if (!inv || !isLive(inv)) return jsonError("Esta invitación no recibe mensajes.", 404);
  const body = await readJson<{ nombre?: unknown; mensaje?: unknown }>(request, 8 * 1024);
  const name = str(body?.nombre, 60);
  const message = str(body?.mensaje, 600);
  if (!name || !message) return jsonError("Faltan tu nombre o tu mensaje.");
  await db.insert(guestbook).values({ invitationId: inv.id, name, message });
  return Response.json({ ok: true });
}
