import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";

import { StageChip } from "@/components/stage-chip";
import { db } from "@/db";
import { invitations } from "@/db/schema";
import { stageOf, TIPO_LABEL } from "@/domain/invitations";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Mis invitaciones" };

const fmt = new Intl.DateTimeFormat("es-AR", { dateStyle: "long", timeZone: "America/Argentina/Buenos_Aires" });

export default async function PanelPage() {
  const user = await requireUser("/panel");
  const rows = await db.query.invitations.findMany({
    where: eq(invitations.ownerId, user.id),
    orderBy: desc(invitations.createdAt),
  });

  return (
    <main className="mx-auto max-w-5xl px-5 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-4xl">Mis invitaciones</h1>
          <p className="mt-1 text-muted">Armalas, pagalas cuando estés conforme y seguí las respuestas acá.</p>
        </div>
        <Link href="/panel/nueva" className="btn btn-accent">
          Nueva invitación
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="card mt-10 p-10 text-center">
          <p className="display text-2xl">Todavía no armaste ninguna</p>
          <p className="mt-2 text-muted">Elegí el evento, cargá los nombres y la fecha, y la ves al instante.</p>
          <Link href="/panel/nueva" className="btn btn-primary mt-6">
            Empezar
          </Link>
        </div>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {rows.map((inv) => (
            <li key={inv.id}>
              <Link href={`/panel/${inv.id}`} className="card block p-6 transition hover:border-ink">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-muted">{TIPO_LABEL[inv.tipo]}</span>
                  <StageChip stage={stageOf(inv)} />
                </div>
                <p className="display mt-3 text-2xl">{inv.title || "Sin nombre"}</p>
                <p className="mt-1 text-sm text-muted">{inv.eventDate ? fmt.format(inv.eventDate) : "Sin fecha"}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
