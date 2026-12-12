import { and, asc, eq } from "drizzle-orm";

import { db } from "@/db";
import { guestGroups, rsvps } from "@/db/schema";
import { invitationByDoorToken } from "@/invitation/door";
import { jsonError, readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Lista de puerta: grupos con su mesa, cuántos confirmaron y si ya llegaron. */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const inv = await invitationByDoorToken((await params).token);
  if (!inv) return jsonError("Lista no disponible.", 404);
  const [groups, answers] = await Promise.all([
    db.query.guestGroups.findMany({ where: eq(guestGroups.invitationId, inv.id), orderBy: asc(guestGroups.name) }),
    db.query.rsvps.findMany({ where: eq(rsvps.invitationId, inv.id), columns: { groupId: true, going: true } }),
  ]);
  const going = new Map(answers.filter((a) => a.groupId).map((a) => [a.groupId!, a.going]));
  return Response.json(
    {
      title: inv.title,
      groups: groups.map((g) => ({
        id: g.id,
        name: g.name,
        members: g.members,
        seats: g.seats,
        table: g.tableName,
        going: going.get(g.id) ?? null,
        arrivedAt: g.checkedInAt?.toISOString() ?? null,
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** Marca (o desmarca) que un grupo llegó. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const inv = await invitationByDoorToken((await params).token);
  if (!inv) return jsonError("Lista no disponible.", 404);
  const body = await readJson<{ groupId?: unknown; arrived?: unknown }>(request, 1024);
  const groupId = String(body?.groupId ?? "");
  if (!/^[0-9a-f-]{36}$/.test(groupId)) return jsonError("Datos inválidos.");
  const [row] = await db
    .update(guestGroups)
    .set({ checkedInAt: body?.arrived === false ? null : new Date() })
    .where(and(eq(guestGroups.id, groupId), eq(guestGroups.invitationId, inv.id)))
    .returning({ id: guestGroups.id });
  if (!row) return jsonError("No encontramos ese grupo.", 404);
  return Response.json({ ok: true });
}
