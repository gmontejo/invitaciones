"use client";

import { useActionState, useEffect, useRef } from "react";

import { addGroupsAction } from "@/lib/actions/invitations";

export function AddGroupsForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(addGroupsAction, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.notice) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <label className="label" htmlFor="lista">Agregar grupos, uno por línea</label>
      <textarea
        id="lista"
        name="lista"
        rows={4}
        className="field font-mono text-sm"
        placeholder={"Familia Pérez; 4; Jorge, Ana, Sofi, Tomi; 11 2345 6789\nTío Carlos; 1\nLos Gómez; 3"}
      />
      <p className="text-xs text-muted">Nombre; lugares; integrantes; WhatsApp. Solo el nombre es obligatorio.</p>
      {state.error ? <p role="alert" className="text-sm text-danger">{state.error}</p> : null}
      {state.notice ? <p role="status" className="text-sm text-ok">{state.notice}</p> : null}
      <button className="btn btn-primary btn-sm" disabled={pending}>{pending ? "Agregando…" : "Agregar"}</button>
    </form>
  );
}
