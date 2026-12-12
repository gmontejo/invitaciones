import { asc, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AddGroupsForm } from "@/components/add-groups-form";
import { CopyButton } from "@/components/copy-button";
import { db } from "@/db";
import { guestbook, guestGroups, rsvps } from "@/db/schema";
import { rsvpTotals } from "@/domain/groups";
import { getOwnedInvitation, hasProduct, stageOf } from "@/domain/invitations";
import { PRODUCTS } from "@/domain/pricing";
import { deleteGroupAction, rotateWallTokenAction, toggleGuestbookAction, updateGroupAction } from "@/lib/actions/invitations";
import { requireUser } from "@/lib/session";
import { appUrl, formatPesos } from "@/lib/utils";

const fmt = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Argentina/Buenos_Aires",
});

function waLink(phone: string, text: string) {
  let n = phone.replace(/\D/g, "");
  if (n.length < 8) return `https://wa.me/?text=${encodeURIComponent(text)}`;
  if (!n.startsWith("54")) n = `549${n.replace(/^0/, "")}`;
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

export default async function GuestsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/panel/${id}/invitados`);
  const inv = await getOwnedInvitation(id, user.id, user.isAdmin);
  if (!inv) notFound();

  const [groups, answers, book] = await Promise.all([
    db.query.guestGroups.findMany({ where: eq(guestGroups.invitationId, inv.id), orderBy: asc(guestGroups.createdAt) }),
    db.query.rsvps.findMany({ where: eq(rsvps.invitationId, inv.id), orderBy: desc(rsvps.updatedAt) }),
    db.query.guestbook.findMany({ where: eq(guestbook.invitationId, inv.id), orderBy: desc(guestbook.createdAt) }),
  ]);
  const totals = rsvpTotals(groups, answers);
  const byGroup = new Map(answers.filter((a) => a.groupId).map((a) => [a.groupId!, a]));
  const live = stageOf(inv) === "final";
  const base = appUrl(`/i/${inv.slug}`);

  return (
    <div className="space-y-10">
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="display text-3xl">Respuestas</h2>
            <p className="mt-1 text-muted">
              {totals.going} {totals.going === 1 ? "va" : "van"} · {totals.notGoing} no{" "}
              {totals.notGoing === 1 ? "puede" : "pueden"} · {totals.pendingGroups}{" "}
              {totals.pendingGroups === 1 ? "grupo sin responder" : "grupos sin responder"}
            </p>
          </div>
          {answers.length ? (
            <a href={`/api/inv/${inv.id}/respuestas.csv`} className="btn btn-line btn-sm">Descargar planilla</a>
          ) : null}
        </div>
        {answers.length === 0 ? (
          <p className="card mt-5 p-6 text-muted">Todavía no respondió nadie. Las respuestas aparecen acá apenas confirman.</p>
        ) : (
          <ul className="mt-5 space-y-3">
            {answers.map((a) => (
              <li key={a.id} className="card p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <b className="font-semibold">{a.groupName || a.people[0]?.nombre || "Sin nombre"}</b>
                  <span className="text-sm text-muted">{fmt.format(a.updatedAt)}</span>
                </div>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {a.people.map((p, i) => (
                    <li key={i} className={`chip ${p.va ? "bg-ok-soft text-ok" : "bg-paper-2 text-muted"}`}>
                      {p.nombre} · {p.va ? "va" : "no va"}
                      {p.menu ? ` · ${p.menu}` : ""}
                    </li>
                  ))}
                </ul>
                {a.song ? <p className="mt-2 text-sm"><span className="text-muted">Canción:</span> {a.song}</p> : null}
                {a.message ? <p className="mt-1 text-sm"><span className="text-muted">Mensaje:</span> {a.message}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="display text-3xl">Links por grupo</h2>
        <p className="mt-1 max-w-2xl text-muted">
          Cada familia recibe su propio link: la invitación la saluda por su nombre y no deja confirmar más
          lugares de los que le diste. {live ? "" : "Los links funcionan cuando publiques la invitación."}
        </p>
        <div className="card mt-5 p-5">
          <AddGroupsForm id={inv.id} />
        </div>
        {groups.length ? (
          <ul className="mt-5 space-y-3">
            {groups.map((g) => {
              const url = `${base}?g=${g.token}`;
              const answer = byGroup.get(g.id);
              return (
                <li key={g.id} className="card p-5">
                  <details>
                    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3">
                      <span>
                        <b className="font-semibold">{g.name}</b>{" "}
                        <span className="text-sm text-muted">· {g.seats} {g.seats === 1 ? "lugar" : "lugares"}{g.tableName ? ` · Mesa ${g.tableName}` : ""}</span>
                        {g.checkedInAt ? <span className="chip ml-2 bg-ok-soft text-ok">Llegó</span> : null}
                        <span className={`chip ml-2 ${answer ? (answer.going ? "bg-ok-soft text-ok" : "bg-paper-2 text-muted") : "bg-warn-soft text-warn"}`}>
                          {answer ? (answer.going ? `Van ${answer.going}` : "No van") : "Sin responder"}
                        </span>
                      </span>
                      <span className="flex gap-2" >
                        <CopyButton text={url} label="Copiar link" className="btn btn-line btn-sm" />
                        <a className="btn btn-line btn-sm" target="_blank" rel="noopener noreferrer" href={waLink(g.phone, `¡${g.name}, los invitamos! Abran la invitación y confirmen: ${url}`)}>WhatsApp</a>
                      </span>
                    </summary>
                    <form action={updateGroupAction} className="mt-4 grid gap-3 sm:grid-cols-[2fr_1fr_3fr_1fr_auto] sm:items-end">
                      <input type="hidden" name="id" value={inv.id} />
                      <input type="hidden" name="groupId" value={g.id} />
                      <div><label className="label">Nombre</label><input className="field" name="name" defaultValue={g.name} maxLength={60} /></div>
                      <div><label className="label">Lugares</label><input className="field" name="seats" type="number" min={1} max={20} defaultValue={g.seats} /></div>
                      <div><label className="label">Integrantes</label><input className="field" name="members" defaultValue={g.members} /></div>
                      <div><label className="label">Mesa</label><input className="field" name="tableName" defaultValue={g.tableName} maxLength={40} /></div>
                      <button className="btn btn-primary btn-sm">Guardar</button>
                    </form>
                    <form action={deleteGroupAction} className="mt-3">
                      <input type="hidden" name="id" value={inv.id} />
                      <input type="hidden" name="groupId" value={g.id} />
                      <button className="text-sm text-danger underline underline-offset-4">Quitar grupo</button>
                    </form>
                  </details>
                </li>
              );
            })}
          </ul>
        ) : null}
      </section>

      <section>
        <h2 className="display text-3xl">Lista de puerta</h2>
        {hasProduct(inv, "checkin") ? (
          <div className="card mt-5 p-6">
            <p className="max-w-2xl text-muted">
              Mandale este link a quien reciba en la entrada. Busca el apellido, toca Llegaron y ve la mesa en
              grande. Cargá la mesa de cada grupo abriéndolo en la lista de arriba.
            </p>
            <p className="mt-3 text-sm">
              Llegaron <b>{groups.filter((g) => g.checkedInAt).length}</b> de {groups.length}{" "}
              {groups.length === 1 ? "grupo" : "grupos"}.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={`/puerta/${inv.doorToken}`} target="_blank" className="btn btn-primary btn-sm">Abrir lista de puerta</a>
              <CopyButton text={appUrl(`/puerta/${inv.doorToken}`)} label="Copiar link" className="btn btn-line btn-sm" />
            </div>
            <form action={rotateWallTokenAction} className="mt-4">
              <input type="hidden" name="id" value={inv.id} />
              <input type="hidden" name="which" value="door" />
              <button className="text-sm text-muted underline underline-offset-4">Generar un link nuevo (el anterior deja de andar)</button>
            </form>
          </div>
        ) : (
          <div className="card mt-5 flex flex-wrap items-center justify-between gap-4 p-6">
            <p className="max-w-xl text-muted">{PRODUCTS.checkin.short}</p>
            <Link href={`/panel/${inv.id}/pagar?sumar=checkin`} className="btn btn-line btn-sm">
              Sumar por {formatPesos(PRODUCTS.checkin.priceCents)}
            </Link>
          </div>
        )}
      </section>

      <section>
        <h2 className="display text-3xl">Libro de firmas</h2>
        {book.length === 0 ? (
          <p className="card mt-5 p-6 text-muted">Los mensajes que dejen tus invitados aparecen acá.</p>
        ) : (
          <ul className="mt-5 space-y-3">
            {book.map((b) => (
              <li key={b.id} className={`card p-5 ${b.hidden ? "opacity-60" : ""}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <b className="font-semibold">{b.name}</b>
                  <form action={toggleGuestbookAction}>
                    <input type="hidden" name="id" value={inv.id} />
                    <input type="hidden" name="entryId" value={b.id} />
                    <input type="hidden" name="hidden" value={b.hidden ? "0" : "1"} />
                    <button className="text-sm text-muted underline underline-offset-4">{b.hidden ? "Mostrar" : "Ocultar"}</button>
                  </form>
                </div>
                <p className="mt-1 whitespace-pre-line">{b.message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
