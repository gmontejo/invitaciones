"use client";

import { useActionState, useMemo, useState } from "react";

import type { ProductKey } from "@/domain/pricing";
import { checkoutAction } from "@/lib/actions/invitations";

type Item = { key: ProductKey; name: string; short: string; priceCents: number; requires?: ProductKey[]; includes?: ProductKey[]; soon?: boolean };

const pesos = (cents: number) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(cents / 100);

export function CheckoutForm({
  id,
  items,
  owned,
  preselect,
}: {
  id: string;
  items: Item[];
  owned: ProductKey[];
  preselect: ProductKey[];
}) {
  const [state, action, pending] = useActionState(checkoutAction, {});
  const [picked, setPicked] = useState<Set<ProductKey>>(new Set(preselect));
  const have = useMemo(() => new Set(owned), [owned]);

  const combo = picked.has("combo");
  const comboIncludes = new Set(items.find((i) => i.key === "combo")?.includes ?? []);
  const total = items
    .filter((i) => picked.has(i.key) && !(combo && comboIncludes.has(i.key)))
    .reduce((n, i) => n + i.priceCents, 0);
  const available = (i: Item) =>
    (i.requires ?? []).every((r) => have.has(r) || picked.has(r) || (combo && comboIncludes.has(r)));

  function toggle(key: ProductKey, on: boolean) {
    const next = new Set(picked);
    if (on) next.add(key);
    else next.delete(key);
    // Lo que depende de algo que se sacó, también sale.
    for (const i of items) {
      if (next.has(i.key) && !(i.requires ?? []).every((r) => have.has(r) || next.has(r) || (next.has("combo") && comboIncludes.has(r)))) {
        next.delete(i.key);
      }
    }
    setPicked(next);
  }

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="id" value={id} />
      {state.error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{state.error}</p>
      ) : null}
      <ul className="space-y-3">
        {items.map((i) => {
          const owns = have.has(i.key);
          const inCombo = combo && comboIncludes.has(i.key);
          const disabled = owns || inCombo || Boolean(i.soon) || !available(i);
          return (
            <li key={i.key}>
              <label
                className={`card flex cursor-pointer items-start gap-4 p-5 ${picked.has(i.key) && !inCombo ? "border-ink" : ""} ${disabled ? "cursor-default opacity-70" : ""}`}
              >
                <input
                  type="checkbox"
                  name="items"
                  value={i.key}
                  className="mt-1 size-5 accent-[#211c18]"
                  checked={owns || inCombo || picked.has(i.key)}
                  disabled={disabled}
                  onChange={(e) => toggle(i.key, e.target.checked)}
                />
                <span className="flex-1">
                  <b className="font-semibold">{i.name}</b>
                  <span className="block text-sm text-muted">{i.short}</span>
                  {owns ? <span className="chip mt-2 bg-ok-soft text-ok">Ya lo tenés</span> : null}
                  {inCombo && !owns ? <span className="chip mt-2 bg-accent-soft text-accent-deep">Incluido en el combo</span> : null}
                  {i.soon && !owns ? <span className="chip mt-2 bg-paper-2 text-muted">Próximamente</span> : null}
                  {!owns && !inCombo && !i.soon && !available(i) ? (
                    <span className="mt-1 block text-xs text-muted">
                      Necesita {(i.requires ?? []).map((r) => items.find((x) => x.key === r)?.name ?? r).join(" y ")}.
                    </span>
                  ) : null}
                </span>
                <span className="font-semibold">{pesos(i.priceCents)}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-sm text-muted">Total</p>
          <p className="display text-3xl">{pesos(total)}</p>
        </div>
        <button className="btn btn-accent" disabled={pending || total === 0}>
          {pending ? "Yendo a Mercado Pago…" : "Pagar con Mercado Pago"}
        </button>
      </div>
      <p className="text-sm text-muted">
        Pagás en el sitio de Mercado Pago con tarjeta, dinero en cuenta o efectivo. Cuando se acredita,
        lo comprado se activa solo.
      </p>
    </form>
  );
}
