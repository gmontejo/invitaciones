import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { rsvps, type RsvpPerson } from "@/db/schema";
import { groupByToken, invitationBySlug, isLive } from "@/invitation/load";
import { jsonError, readJson, str } from "@/lib/api";

export const dynamic = "force-dynamic";

type Payload = {
  grupo?: unknown;
  personas?: { nombre?: unknown; va?: unknown; menu?: unknown }[];
  cancion?: unknown;
  mensaje?: unknown;
};

/** Confirmación de asistencia desde la invitación. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const inv = await invitationBySlug((await params).slug);
  if (!inv || !isLive(inv)) return jsonError("Esta invitación no recibe respuestas.", 404);

  const body = await readJson<Payload>(request, 16 * 1024);
  if (!body || !Array.isArray(body.personas) || body.personas.length === 0) {
    return jsonError("Faltan los datos de quién responde.");
  }

  const group = await groupByToken(inv.id, new URL(request.url).searchParams.get("g"));
  const seats = group ? group.seats : Math.min(10, body.personas.length);
  // Nadie suma más lugares de los que tiene su grupo.
  const people: RsvpPerson[] = body.personas.slice(0, Math.max(1, seats)).map((p) => ({
    nombre: str(p?.nombre, 60) || "Sin nombre",
    va: p?.va === true,
    menu: str(p?.menu, 120),
  }));
  const values = {
    groupName: group?.name ?? str(body.grupo, 60),
    seats,
    going: people.filter((p) => p.va).length,
    people,
    song: str(body.cancion, 120),
    message: str(body.mensaje, 600),
    updatedAt: new Date(),
  };

  // Un grupo con link propio tiene una sola respuesta: si cambia de idea, se reemplaza.
  if (group) {
    const existing = await db.query.rsvps.findFirst({
      where: and(eq(rsvps.invitationId, inv.id), eq(rsvps.groupId, group.id)),
      columns: { id: true },
    });
    if (existing) {
      await db.update(rsvps).set(values).where(eq(rsvps.id, existing.id));
      return Response.json({ ok: true });
    }
  }
  await db.insert(rsvps).values({ invitationId: inv.id, groupId: group?.id ?? null, ...values });
  return Response.json({ ok: true });
}
