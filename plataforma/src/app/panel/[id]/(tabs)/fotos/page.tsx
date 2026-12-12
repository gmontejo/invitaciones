import { and, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";

import { CopyButton } from "@/components/copy-button";
import { db } from "@/db";
import { photos } from "@/db/schema";
import { PRODUCTS } from "@/domain/pricing";
import { getOwnedInvitation, hasProduct } from "@/domain/invitations";
import { boothState } from "@/invitation/photos";
import { rotateWallTokenAction, togglePhotoAction } from "@/lib/actions/invitations";
import { requireUser } from "@/lib/session";
import { presignDownload } from "@/lib/storage";
import { appUrl, formatPesos } from "@/lib/utils";

const day = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" });

export default async function PhotosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/panel/${id}/fotos`);
  const inv = await getOwnedInvitation(id, user.id, user.isAdmin);
  if (!inv) notFound();

  const state = boothState(inv);
  if (state === "sin-extra") {
    return (
      <div className="card grid gap-6 p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-8">
        <div>
          <h2 className="display text-3xl">Fotos en vivo</h2>
          <p className="mt-3 max-w-xl text-muted">
            Ponés un QR en las mesas. Tus invitados lo escanean, sacan fotos con el celular y aparecen al
            momento en una pantalla del salón. Después las descargás todas juntas, sin pedirle nada a nadie.
          </p>
          <ul className="mt-4 space-y-1 text-sm">
            <li>· Sin instalar nada: se abre la cámara desde el navegador.</li>
            <li>· La pantalla muestra primero las fotos nuevas.</li>
            <li>· Podés ocultar cualquier foto desde acá.</li>
          </ul>
        </div>
        <div className="text-center">
          <p className="display text-3xl">{formatPesos(PRODUCTS.fotos.priceCents)}</p>
          <Link href={`/panel/${inv.id}/pagar?sumar=fotos`} className="btn btn-primary mt-3">Sumar fotos en vivo</Link>
        </div>
      </div>
    );
  }

  const uploadUrl = appUrl(`/f/${inv.photoToken}`);
  const wallUrl = appUrl(`/pantalla/${inv.wallToken}`);
  const qr = await QRCode.toDataURL(uploadUrl, { margin: 1, width: 480, color: { dark: "#211c18", light: "#ffffff" } });
  const rows = await db.query.photos.findMany({
    where: and(eq(photos.invitationId, inv.id), eq(photos.ready, true)),
    orderBy: desc(photos.createdAt),
    limit: 300,
  });
  const thumbs = await Promise.all(rows.map((p) => presignDownload(p.thumbKey, 60 * 60)));
  const visible = rows.filter((p) => !p.hidden).length;

  return (
    <div className="space-y-10">
      {state === "vencida" ? (
        <p className="card border-warn bg-warn-soft p-4 text-warn">
          Ya no se pueden subir fotos nuevas. Las fotos se guardan hasta el{" "}
          {inv.photosExpireAt ? day.format(inv.photosExpireAt) : "fin del plazo"}: descargalas antes.
        </p>
      ) : null}

      <section className="grid gap-6 md:grid-cols-2">
        <div className="card p-6">
          <h2 className="display text-2xl">QR para las mesas</h2>
          <p className="mt-2 text-sm text-muted">Los invitados lo escanean y se abre la cámara para sacar y subir fotos.</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="Código QR para subir fotos" width={240} height={240} className="mx-auto mt-5 rounded-lg border border-line" />
          <p className="mt-2 break-all text-center text-xs text-muted" data-testid="upload-url">{uploadUrl}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <a href={qr} download={`qr-fotos-${inv.slug}.png`} className="btn btn-primary btn-sm">Descargar QR</a>
            {hasProduct(inv, "cartel") ? (
              <a href={`/panel/${inv.id}/fotos/cartel`} target="_blank" className="btn btn-line btn-sm">Cartel para imprimir</a>
            ) : (
              <Link href={`/panel/${inv.id}/pagar?sumar=cartel`} className="btn btn-line btn-sm">Cartel de mesa ({formatPesos(PRODUCTS.cartel.priceCents)})</Link>
            )}
            <CopyButton text={uploadUrl} label="Copiar link" className="btn btn-ghost btn-sm" />
          </div>
        </div>
        <div className="card p-6">
          <h2 className="display text-2xl">Pantalla del salón</h2>
          <p className="mt-2 text-sm text-muted">
            Abrí este link en la computadora conectada al proyector o la tele y poné pantalla completa. Muestra
            primero las fotos nuevas y, cuando ya pasaron todas, las va mezclando.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <a href={wallUrl} target="_blank" className="btn btn-primary btn-sm">Abrir pantalla</a>
            <CopyButton text={wallUrl} label="Copiar link" className="btn btn-line btn-sm" />
          </div>
          <form action={rotateWallTokenAction} className="mt-6 border-t border-line pt-4">
            <input type="hidden" name="id" value={inv.id} />
            <input type="hidden" name="which" value="wall" />
            <button className="text-sm text-muted underline underline-offset-4">Generar un link nuevo (el anterior deja de andar)</button>
          </form>
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="display text-3xl">Fotos de los invitados</h2>
            <p className="mt-1 text-muted">
              {visible} {visible === 1 ? "foto" : "fotos"}
              {inv.photosExpireAt ? ` · se guardan hasta el ${day.format(inv.photosExpireAt)}` : ""}
            </p>
          </div>
          {visible ? <a href={`/api/inv/${inv.id}/fotos.zip`} className="btn btn-primary btn-sm">Descargar todas</a> : null}
        </div>
        {rows.length === 0 ? (
          <p className="card mt-5 p-6 text-muted">Cuando tus invitados suban fotos, aparecen acá.</p>
        ) : (
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {rows.map((p, i) => (
              <li key={p.id} className={`card overflow-hidden ${p.hidden ? "opacity-50" : ""}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumbs[i]} alt={p.author ? `Foto de ${p.author}` : "Foto de un invitado"} className="aspect-square w-full object-cover" loading="lazy" />
                <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                  <span className="truncate text-muted">{p.author || "Anónimo"}</span>
                  <form action={togglePhotoAction}>
                    <input type="hidden" name="id" value={inv.id} />
                    <input type="hidden" name="photoId" value={p.id} />
                    <input type="hidden" name="hidden" value={p.hidden ? "0" : "1"} />
                    <button className="underline underline-offset-4">{p.hidden ? "Mostrar" : "Ocultar"}</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
