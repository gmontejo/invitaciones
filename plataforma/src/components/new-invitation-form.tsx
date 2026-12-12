"use client";

import { useActionState, useState } from "react";

import { createInvitationAction } from "@/lib/actions/invitations";

const TIPOS = [
  ["casamiento", "Casamiento", "Para los dos"],
  ["cumple", "Cumpleaños", "De 1 a 100"],
  ["quince", "Quince", "Los XV"],
  ["bautismo", "Bautismo", "Para el bebé"],
] as const;

export function NewInvitationForm() {
  const [state, action, pending] = useActionState(createInvitationAction, {});
  const [tipo, setTipo] = useState<string>("casamiento");
  return (
    <form action={action} className="space-y-7">
      {state.error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <fieldset>
        <legend className="label">¿Qué festejan?</legend>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {TIPOS.map(([value, label, hint]) => (
            <label
              key={value}
              className={`card cursor-pointer p-4 transition ${tipo === value ? "border-ink ring-2 ring-ink/10" : "hover:border-muted"}`}
            >
              <input
                type="radio"
                name="tipo"
                value={value}
                checked={tipo === value}
                onChange={() => setTipo(value)}
                className="sr-only"
              />
              <span className="display block text-xl">{label}</span>
              <span className="text-sm text-muted">{hint}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className={tipo === "casamiento" ? "grid gap-4 sm:grid-cols-2" : ""}>
        <div>
          <label className="label" htmlFor="n1">
            {tipo === "casamiento" ? "Nombre de uno" : tipo === "bautismo" ? "Nombre del bebé" : "Nombre de quien cumple"}
          </label>
          <input className="field" id="n1" name="n1" maxLength={30} required />
        </div>
        {tipo === "casamiento" ? (
          <div>
            <label className="label" htmlFor="n2">Nombre del otro</label>
            <input className="field" id="n2" name="n2" maxLength={30} required />
          </div>
        ) : null}
      </div>
      <div className="max-w-xs">
        <label className="label" htmlFor="fecha">Fecha</label>
        <input className="field" id="fecha" name="fecha" type="date" required />
        <p className="mt-1 text-xs text-muted">La hora, los lugares y el resto los cargás en el paso siguiente.</p>
      </div>
      <button className="btn btn-accent" disabled={pending}>
        {pending ? "Creando…" : "Crear y ver cómo queda"}
      </button>
    </form>
  );
}
