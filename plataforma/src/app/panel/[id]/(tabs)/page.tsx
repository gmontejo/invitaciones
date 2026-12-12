import { count, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CopyButton, ShareButton } from "@/components/copy-button";
import { db } from "@/db";
import { guestGroups, photos, rsvps } from "@/db/schema";
import { getOwnedInvitation, hasProduct, stageOf } from "@/domain/invitations";
import { rsvpTotals } from "@/domain/groups";
import { PRODUCTS } from "@/domain/pricing";
import { deleteInvitationAction, finalizeAction } from "@/lib/actions/invitations";
import { requireUser } from "@/lib/session";
import { appUrl, formatPesos } from "@/lib/utils";

export default async function InvitationSummary({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ publicada?: string }>;
}) {
  const { id } = await params;
  const { publicada } = await searchParams;
  const user = await requireUser(`/panel/${id}`);
  const inv = await getOwnedInvitation(id, user.id, user.isAdmin);
  if (!inv) notFound();

  const stage = stageOf(inv);
  const url = appUrl(`/i/${inv.slug}`);
  const [groups, answers, [photoCount]] = await Promise.all([
    db.query.guestGroups.findMany({ where: eq(guestGroups.invitationId, inv.id), columns: { id: true, seats: true } }),
    db.query.rsvps.findMany({ where: eq(rsvps.invitationId, inv.id), columns: { groupId: true, going: true, seats: true, people: true } }),
    db.select({ n: count() }).from(photos).where(eq(photos.invitationId, inv.id)),
  ]);
  const totals = rsvpTotals(groups, answers);

  return (
    <div className="space-y-6">
      {publicada ? (
        <p role="status" className="rounded-2xl bg-ok-soft px-5 py-4 text-ok">
          ¡Listo! Tu invitación ya está publicada. Copiá el link y mandalo.
        </p>
      ) : null}

      {stage === "borrador" ? (
        <section className="card p-6 sm:p-8">
          <h2 className="display text-2xl">Cuando te guste cómo quedó, publicala</h2>
          <p className="mt-2 max-w-2xl text-muted">
            La podés editar y mirar todo lo que quieras. Para mandarla a tus invitados y recibir las
            confirmaciones, pagás una sola vez {formatPesos(PRODUCTS.base.priceCents)} y la seguís
            editando cuando quieras.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href={`/panel/${inv.id}/pagar`} className="btn btn-accent">
              Pagar y publicar
            </Link>
            <a href={`/i/${inv.slug}`} target="_blank" className="btn btn-line">
              Ver como invitado
            </a>
          </div>
        </section>
      ) : stage === "pagada" ? (
        <section className="card p-6 sm:p-8">
          <h2 className="display text-2xl">Pagada. Falta dejarla como final</h2>
          <p className="mt-2 max-w-2xl text-muted">
            Revisá textos, fechas y fotos. Cuando esté lista, marcala como final y se habilita el link para
            tus invitados. Después la podés seguir corrigiendo: los cambios se ven al instante.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <form action={finalizeAction}>
              <input type="hidden" name="id" value={inv.id} />
              <button className="btn btn-accent">Es la invitación final, publicarla</button>
            </form>
            <a href={`/i/${inv.slug}`} target="_blank" className="btn btn-line">
              Ver como invitado
            </a>
          </div>
        </section>
      ) : (
        <section className="card p-6 sm:p-8">
          <h2 className="display text-2xl">Tu link para invitados</h2>
          <p className="mt-3 break-all rounded-xl bg-paper-2 px-4 py-3 font-mono text-sm">{url}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <CopyButton text={url} />
            <ShareButton url={url} text="¡Te invito! Abrí la invitación y confirmá:" />
            <a href={`/i/${inv.slug}`} target="_blank" className="btn btn-line">Abrir</a>
          </div>
          <p className="mt-4 text-sm text-muted">
            Para que cada familia reciba su saludo y sus lugares, armá los links por grupo en{" "}
            <Link href={`/panel/${inv.id}/invitados`} className="font-semibold text-ink underline underline-offset-4">Invitados</Link>.
          </p>
        </section>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <p className="text-sm text-muted">Confirmaron que van</p>
          <p className="display mt-1 text-4xl">{totals.going}</p>
          <p className="text-sm text-muted">{totals.notGoing ? `${totals.notGoing} no pueden ir` : " "}</p>
        </div>
        <div className="card p-5">
          <p className="text-sm text-muted">Grupos sin responder</p>
          <p className="display mt-1 text-4xl">{totals.pendingGroups}</p>
          <p className="text-sm text-muted">de {groups.length} grupos</p>
        </div>
        <div className="card p-5">
          <p className="text-sm text-muted">Fotos de invitados</p>
          <p className="display mt-1 text-4xl">{hasProduct(inv, "fotos") ? photoCount?.n ?? 0 : "—"}</p>
          <p className="text-sm text-muted">
            {hasProduct(inv, "fotos") ? "subidas con el QR" : (
              <Link href={`/panel/${inv.id}/pagar`} className="underline underline-offset-4">Sumar fotos en vivo</Link>
            )}
          </p>
        </div>
      </section>

      {stage === "final" ? (
        <form action={finalizeAction} className="text-sm text-muted">
          <input type="hidden" name="id" value={inv.id} />
          <input type="hidden" name="undo" value="1" />
          ¿Necesitás sacarla de circulación un rato?{" "}
          <button className="font-semibold text-ink underline underline-offset-4">Despublicar</button>
        </form>
      ) : null}
      {stage === "borrador" ? (
        <form action={deleteInvitationAction} className="text-sm text-muted">
          <input type="hidden" name="id" value={inv.id} />
          <button className="text-danger underline underline-offset-4">Borrar este borrador</button>
        </form>
      ) : null}
    </div>
  );
}
