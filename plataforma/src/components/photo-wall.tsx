"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Pantalla del salón: pide una foto por vez al servidor, que elige primero
 * las que nunca se mostraron. Precarga la siguiente antes de mostrarla para
 * que el fundido no deje ver una imagen a medio cargar.
 */

type Shot = { id: string; url: string; author: string };
type Next = { photo: Shot | null; total: number; pending: number };

const SHOW_MS = 7000;
const EMPTY_MS = 4000;

function preload(url: string) {
  return new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("img"));
    img.src = url;
  });
}

export function PhotoWall({ token, title, qrSvg }: { token: string; title: string; qrSvg: string }) {
  const [layers, setLayers] = useState<[Shot | null, Shot | null]>([null, null]);
  const [front, setFront] = useState<0 | 1>(0);
  const [stats, setStats] = useState({ total: 0, pending: 0 });
  const recent = useRef<string[]>([]);
  const frontRef = useRef<0 | 1>(0);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;

    async function tick() {
      let wait = SHOW_MS;
      try {
        const res = await fetch(`/api/pantalla/${token}/siguiente?recent=${recent.current.join(",")}`, { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as Next;
          if (!alive) return;
          setStats({ total: data.total, pending: data.pending });
          if (data.photo) {
            await preload(data.photo.url);
            if (!alive) return;
            recent.current = [...recent.current, data.photo.id].slice(-24);
            const back = frontRef.current === 0 ? 1 : 0;
            setLayers((l) => {
              const copy: [Shot | null, Shot | null] = [l[0], l[1]];
              copy[back] = data.photo;
              return copy;
            });
            frontRef.current = back;
            setFront(back);
            // Si hay muchas nuevas esperando, pasan un poco más rápido.
            wait = data.pending > 6 ? 4500 : SHOW_MS;
          } else {
            wait = EMPTY_MS;
          }
        } else {
          wait = EMPTY_MS * 2;
        }
      } catch {
        wait = EMPTY_MS * 2;
      }
      if (alive) timer = setTimeout(tick, wait);
    }
    tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [token]);

  // Que la pantalla no se apague mientras está proyectando.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    return () => {
      lock?.release().catch(() => {});
    };
  }, []);

  const empty = !layers[0] && !layers[1];

  return (
    <main
      className="fixed inset-0 cursor-none overflow-hidden bg-black text-white"
      onDoubleClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
    >
      {layers.map((shot, i) =>
        shot ? (
          <figure
            key={i}
            className="absolute inset-0 m-0 transition-opacity duration-[1200ms] ease-in-out"
            style={{ opacity: front === i ? 1 : 0 }}
          >
            {/* Fondo desenfocado para fotos verticales en una pantalla horizontal */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shot.url} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-2xl" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shot.url} alt={shot.author ? `Foto de ${shot.author}` : "Foto de un invitado"} className="relative h-full w-full object-contain" />
            {shot.author ? (
              <figcaption className="absolute bottom-8 left-8 rounded-full bg-black/45 px-5 py-2 text-xl backdrop-blur">
                📷 {shot.author}
              </figcaption>
            ) : null}
          </figure>
        ) : null,
      )}

      {empty ? (
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-sm uppercase tracking-[.35em] text-white/60">Fotos en vivo</p>
            <h1 className="display mt-3 text-6xl">{title}</h1>
            <p className="mt-6 text-2xl text-white/80">Escaneá el código y sacá la primera foto</p>
            <div className="mx-auto mt-8 size-72 overflow-hidden rounded-2xl bg-white p-3 [&_svg]:h-full [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
          </div>
        </div>
      ) : (
        <aside className="absolute right-6 bottom-6 flex items-center gap-4 rounded-2xl bg-black/50 p-3 pr-5 backdrop-blur">
          <div className="size-28 overflow-hidden rounded-xl bg-white p-1.5 [&_svg]:h-full [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
          <div>
            <p className="text-lg font-semibold">Subí tu foto</p>
            <p className="text-sm text-white/70">Escaneá con la cámara</p>
            <p className="mt-2 text-sm text-white/60">{stats.total} {stats.total === 1 ? "foto" : "fotos"}</p>
          </div>
        </aside>
      )}
    </main>
  );
}
