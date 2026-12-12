import Link from "next/link";

import { SiteHeader } from "@/components/site-header";
import { EXTRA_KEYS, PRODUCTS } from "@/domain/pricing";
import { BRAND } from "@/lib/brand";
import { formatPesos } from "@/lib/utils";

const STEPS = [
  ["Creá tu cuenta", "Con Google o con tu email, en un minuto."],
  ["Armá la invitación", "Elegí el evento y el estilo, cargá textos, fotos y música. La ves como la van a ver tus invitados."],
  ["Pagá y compartí", "Pagás con Mercado Pago, la dejás lista y copiás el link para mandarlo por WhatsApp."],
];

const FEATURES = [
  ["Confirmaciones en tu panel", "Quién va, cuántos son, qué menú necesitan y qué canción piden, todo en una lista."],
  ["Un link por familia", "Cada grupo recibe su link con sus nombres y sus lugares, sin que nadie se sume de más."],
  ["Fotos en vivo", "Tus invitados escanean un QR, sacan la foto y aparece en la pantalla del salón."],
  ["Editás cuando quieras", "Cambiaste el horario o el salón: lo corregís y el mismo link ya muestra lo nuevo."],
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="mx-auto grid max-w-6xl gap-10 px-5 pb-16 pt-14 md:grid-cols-[1.1fr_0.9fr] md:items-center md:pt-24">
          <div>
            <p className="chip bg-accent-soft text-accent-deep">Casamientos · Cumples · Quince · Bautismos</p>
            <h1 className="display mt-5 text-5xl leading-[1.02] md:text-7xl">
              La invitación que tus invitados abren y confirman.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
              Armala vos en minutos, mirá cómo queda antes de pagar y seguí las confirmaciones desde tu
              celu. El día de la fiesta, las fotos de tus invitados van apareciendo en la pantalla.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/crear-cuenta" className="btn btn-accent">
                Empezar gratis
              </Link>
              <Link href="#precios" className="btn btn-line">
                Ver precios
              </Link>
            </div>
            <p className="mt-4 text-sm text-muted">
              Armarla y verla es gratis. Pagás {formatPesos(PRODUCTS.base.priceCents)} cuando la querés compartir.
            </p>
          </div>
          <div className="relative mx-auto w-full max-w-sm">
            <div className="card overflow-hidden shadow-[0_30px_80px_-30px_rgb(60_40_30/0.45)]">
              <iframe
                title="Ejemplo de invitación"
                src="/demo/casamiento"
                className="block aspect-[9/16] w-full"
                loading="lazy"
              />
            </div>
          </div>
        </section>

        <section className="border-y border-line bg-card">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 md:grid-cols-3">
            {STEPS.map(([title, text], i) => (
              <div key={title}>
                <span className="display text-4xl text-accent">{i + 1}</span>
                <h2 className="mt-2 text-lg font-semibold">{title}</h2>
                <p className="mt-1 text-muted">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="display text-4xl">Todo lo de la fiesta, en un link</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {FEATURES.map(([title, text]) => (
              <div key={title} className="card p-6">
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 text-muted">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="precios" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-20">
          <h2 className="display text-4xl">Precios</h2>
          <p className="mt-2 text-muted">Un solo pago por evento. Sin suscripciones.</p>
          <div className="mt-8 grid gap-4 md:grid-cols-[1fr_1.2fr]">
            <div className="card flex flex-col p-7">
              <p className="text-sm font-semibold uppercase tracking-wider text-muted">Invitación</p>
              <p className="display mt-2 text-5xl">{formatPesos(PRODUCTS.base.priceCents)}</p>
              <p className="mt-3 text-muted">{PRODUCTS.base.short}</p>
              <Link href="/crear-cuenta" className="btn btn-primary mt-auto self-start">
                Armar la mía
              </Link>
            </div>
            <div className="card p-7">
              <p className="text-sm font-semibold uppercase tracking-wider text-muted">Extras</p>
              <ul className="mt-3 divide-y divide-line">
                {EXTRA_KEYS.map((k) => (
                  <li key={k} className="flex items-start justify-between gap-4 py-3">
                    <span>
                      <b className="font-semibold">{PRODUCTS[k].name}</b>
                      <span className="block text-sm text-muted">{PRODUCTS[k].short}</span>
                    </span>
                    <span className="shrink-0 font-semibold">
                      {PRODUCTS[k].soon ? <span className="chip bg-paper-2 text-muted">Próximamente</span> : formatPesos(PRODUCTS[k].priceCents)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 rounded-2xl bg-accent-soft p-4">
                <b>{PRODUCTS.combo.name}: {formatPesos(PRODUCTS.combo.priceCents)}</b>
                <span className="block text-sm text-accent-deep">{PRODUCTS.combo.short}</span>
              </div>
            </div>
          </div>
        </section>
      </main>
      <footer className="border-t border-line py-8 text-center text-sm text-muted">
        {BRAND} · Hecho en Argentina
      </footer>
    </>
  );
}
