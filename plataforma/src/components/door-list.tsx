"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

/**
 * Para quien recibe en la entrada: busca por apellido o por cualquier
 * integrante, marca que llegaron y ve la mesa en grande. Se actualiza sola
 * por si hay más de una persona en la puerta.
 */

type Group = {
  id: string;
  name: string;
  members: string;
  seats: number;
  table: string;
  going: number | null;
  arrivedAt: string | null;
};

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function DoorList({ token, title }: { token: string; title: string }) {
  const [groups, setGroups] = useState<Group[]>([]);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Group | null>(null);
  const [offline, setOffline] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/puerta/${token}`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { groups: Group[] };
      setGroups(data.groups);
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [token]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(load, 10_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load]);

  const shown = useMemo(() => {
    const term = fold(q.trim());
    const list = term ? groups.filter((g) => fold(`${g.name} ${g.members}`).includes(term)) : groups;
    return [...list].sort((a, b) => Number(Boolean(a.arrivedAt)) - Number(Boolean(b.arrivedAt)));
  }, [groups, q]);
  const arrived = groups.filter((g) => g.arrivedAt).length;

  async function mark(g: Group, arrivedFlag: boolean) {
    setGroups((list) => list.map((x) => (x.id === g.id ? { ...x, arrivedAt: arrivedFlag ? new Date().toISOString() : null } : x)));
    setSelected(arrivedFlag ? { ...g, arrivedAt: new Date().toISOString() } : null);
    if (arrivedFlag) setQ("");
    await fetch(`/api/puerta/${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ groupId: g.id, arrived: arrivedFlag }),
    }).catch(() => setOffline(true));
  }

  return (
    <main className="mx-auto min-h-dvh max-w-xl px-4 pt-6 pb-24">
      <p className="text-xs font-semibold uppercase tracking-[.25em] text-accent">Lista de puerta</p>
      <h1 className="display mt-1 text-3xl">{title}</h1>
      <p className="mt-1 text-muted">
        Llegaron {arrived} de {groups.length} {groups.length === 1 ? "grupo" : "grupos"}
        {offline ? " · sin conexión, reintentando" : ""}
      </p>

      {selected ? (
        <section className="card mt-5 border-ok bg-ok-soft p-6 text-center" role="status">
          <p className="text-sm text-ok">Bienvenidos</p>
          <p className="display mt-1 text-2xl">{selected.name}</p>
          {selected.table ? (
            <p className="mt-3">
              <span className="text-sm text-muted">Mesa</span>
              <span className="display block text-6xl">{selected.table}</span>
            </p>
          ) : (
            <p className="mt-3 text-muted">Sin mesa asignada</p>
          )}
          <button className="btn btn-line btn-sm mt-4" onClick={() => setSelected(null)}>Listo</button>
        </section>
      ) : null}

      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="field sticky top-2 z-10 mt-5 text-lg shadow-sm"
        placeholder="Buscar apellido o nombre"
        aria-label="Buscar"
        autoComplete="off"
      />

      <ul className="mt-4 space-y-2">
        {shown.map((g) => (
          <li key={g.id} className={`card flex items-center gap-3 p-4 ${g.arrivedAt ? "opacity-60" : ""}`}>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{g.name}</p>
              <p className="truncate text-sm text-muted">
                {g.going === null
                  ? `${g.seats} ${g.seats === 1 ? "invitado" : "invitados"} · sin confirmar`
                  : `${g.going} ${g.going === 1 ? "confirmado" : "confirmados"}`}
                {g.table ? ` · Mesa ${g.table}` : ""}
              </p>
            </div>
            {g.arrivedAt ? (
              <button className="text-sm text-muted underline underline-offset-4" onClick={() => mark(g, false)}>Deshacer</button>
            ) : (
              <button className="btn btn-accent btn-sm" onClick={() => mark(g, true)}>Llegaron</button>
            )}
          </li>
        ))}
        {shown.length === 0 ? <li className="py-8 text-center text-muted">No hay nadie con ese nombre.</li> : null}
      </ul>
    </main>
  );
}
