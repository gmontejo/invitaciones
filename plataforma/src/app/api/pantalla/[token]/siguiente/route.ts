import { and, count, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { photos } from "@/db/schema";
import { pickNext } from "@/domain/wall";
import { boothState, invitationByWallToken } from "@/invitation/photos";
import { jsonError } from "@/lib/api";
import { presignDownload } from "@/lib/storage";

export const dynamic = "force-dynamic";

/**
 * La próxima foto para la pantalla del salón. `recent` son los ids que esa
 * pantalla mostró último (los manda ella), para no repetir enseguida.
 */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const inv = await invitationByWallToken((await params).token);
  if (!inv) return jsonError("Pantalla no válida.", 404);
  if (boothState(inv) === "sin-extra") return jsonError("Esta invitación no tiene fotos en vivo.", 403);

  const recent = (new URL(request.url).searchParams.get("recent") ?? "")
    .split(",")
    .filter((id) => /^[0-9a-f-]{36}$/.test(id))
    .slice(-24);

  const visible = and(eq(photos.invitationId, inv.id), eq(photos.ready, true), eq(photos.hidden, false));
  const candidates = await db
    .select({ id: photos.id, shownCount: photos.shownCount, createdAt: photos.createdAt })
    .from(photos)
    .where(visible);
  const next = pickNext(candidates, recent);
  const [{ value: pending }] = await db
    .select({ value: count() })
    .from(photos)
    .where(and(visible, eq(photos.shownCount, 0)));

  if (!next) return Response.json({ photo: null, total: 0, pending: 0 }, { headers: { "Cache-Control": "no-store" } });

  const [photo] = await db
    .update(photos)
    .set({ shownCount: sql`${photos.shownCount} + 1`, lastShownAt: new Date() })
    .where(eq(photos.id, next.id))
    .returning();

  return Response.json(
    {
      photo: {
        id: photo!.id,
        url: await presignDownload(photo!.key, 60 * 60),
        author: photo!.author,
        width: photo!.width,
        height: photo!.height,
      },
      total: candidates.length,
      pending: Math.max(0, pending - (next.shownCount === 0 ? 1 : 0)),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
