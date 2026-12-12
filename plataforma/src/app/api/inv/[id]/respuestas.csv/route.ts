import { asc, eq } from "drizzle-orm";

import { db } from "@/db";
import { rsvps } from "@/db/schema";
import { getOwnedInvitation } from "@/domain/invitations";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const cell = (v: unknown) => {
  let s = String(v ?? "");
  // Que Excel no lo interprete como fórmula.
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  const inv = user ? await getOwnedInvitation((await params).id, user.id, user.isAdmin) : null;
  if (!inv) return new Response("No encontrado", { status: 404 });
  const rows = await db.query.rsvps.findMany({ where: eq(rsvps.invitationId, inv.id), orderBy: asc(rsvps.createdAt) });
  const lines = [["Fecha", "Grupo", "Nombre", "Asiste", "Menú", "Canción", "Mensaje"].map(cell).join(",")];
  for (const r of rows) {
    for (const p of r.people) {
      lines.push(
        [r.updatedAt.toISOString(), r.groupName, p.nombre, p.va ? "Sí" : "No", p.menu, r.song, r.message].map(cell).join(","),
      );
    }
  }
  return new Response(`﻿${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="respuestas-${inv.slug}.csv"`,
    },
  });
}
