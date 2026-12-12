import { eq } from "drizzle-orm";

import { db } from "@/db";
import { invitations } from "@/db/schema";
import { dateFrom, getOwnedInvitation, titleFrom } from "@/domain/invitations";
import { jsonError, readJson } from "@/lib/api";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Guardado automático del builder. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return jsonError("Tu sesión venció. Entrá de nuevo.", 401);
  const inv = await getOwnedInvitation(id, user.id, user.isAdmin);
  if (!inv) return jsonError("No encontramos la invitación.", 404);

  const body = await readJson<{ tipo?: unknown; est?: unknown; data?: unknown }>(request);
  if (!body || typeof body.data !== "object" || body.data === null || Array.isArray(body.data)) {
    return jsonError("Datos inválidos.");
  }
  if (body.tipo !== inv.tipo) return jsonError("El tipo de evento no se puede cambiar.");
  const est = Number(body.est);
  const data = body.data as Record<string, unknown>;
  // La lista de la versión sin plataforma no se guarda: acá los grupos viven en su tabla.
  delete data.lista;

  await db
    .update(invitations)
    .set({
      data,
      estilo: Number.isInteger(est) && est >= 0 && est < 12 ? est : inv.estilo,
      title: titleFrom(inv.tipo, data),
      eventDate: dateFrom(data),
      updatedAt: new Date(),
    })
    .where(eq(invitations.id, inv.id));

  return Response.json({ ok: true });
}
