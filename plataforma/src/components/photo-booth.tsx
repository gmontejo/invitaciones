"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * La cámara de los invitados. Abre la cámara del celular directo (sin
 * galería): así lo que se sube es lo que pasa en la fiesta. Si el navegador
 * no deja usar la cámara en la página, cae al selector nativo con
 * `capture`, que en los celulares también abre la cámara.
 */

type Phase = "starting" | "live" | "fallback" | "preview" | "sending" | "sent" | "error";

const BIG = 2560;
const THUMB = 640;

function draw(source: CanvasImageSource, w: number, h: number, max: number) {
  const scale = Math.min(1, max / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const toBlob = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/jpeg", quality),
  );

async function put(url: string, blob: Blob) {
  const res = await fetch(url, { method: "PUT", body: blob, headers: { "Content-Type": "image/jpeg" } });
  if (!res.ok) throw new Error(`put ${res.status}`);
}

export function PhotoBooth({ token, title }: { token: string; title: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>("starting");
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [shot, setShot] = useState<{ big: HTMLCanvasElement; url: string } | null>(null);
  const nameInput = useRef<HTMLInputElement | null>(null);
  const [count, setCount] = useState(0);
  const [error, setError] = useState("");

  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };

  const start = useCallback(async (mode: "environment" | "user") => {
    stop();
    if (!navigator.mediaDevices?.getUserMedia) return setPhase("fallback");
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode }, width: { ideal: 3840 }, height: { ideal: 2160 } },
        audio: false,
      });
      stream.current = s;
      if (video.current) {
        video.current.srcObject = s;
        await video.current.play().catch(() => {});
      }
      setPhase("live");
    } catch {
      setPhase("fallback");
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => start(facing), 0);
    return () => {
      clearTimeout(t);
      stop();
    };
  }, [facing, start]);

  function capture() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const big = draw(v, v.videoWidth, v.videoHeight, BIG);
    setShot({ big, url: big.toDataURL("image/jpeg", 0.8) });
    setPhase("preview");
  }

  async function fromFile(file: File | undefined) {
    if (!file || !file.type.startsWith("image/")) return;
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (!bitmap) return;
    const big = draw(bitmap, bitmap.width, bitmap.height, BIG);
    setShot({ big, url: big.toDataURL("image/jpeg", 0.8) });
    setPhase("preview");
  }

  async function send() {
    if (!shot) return;
    setPhase("sending");
    setError("");
    const name = nameInput.current?.value.trim() ?? "";
    localStorage.setItem("inv-foto-nombre", name);
    try {
      const big = await toBlob(shot.big, 0.86);
      const thumb = await toBlob(draw(shot.big, shot.big.width, shot.big.height, THUMB), 0.75);
      const res = await fetch(`/api/f/${token}/subir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ author: name, width: shot.big.width, height: shot.big.height, bytes: big.size }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo subir.");
      await Promise.all([put(data.uploadUrl, big), put(data.thumbUrl, thumb)]);
      const done = await fetch(`/api/f/${token}/listo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: data.id }),
      });
      if (!done.ok) throw new Error((await done.json()).error || "No se pudo subir.");
      setCount((c) => c + 1);
      setPhase("sent");
      setTimeout(() => {
        setShot(null);
        setPhase(stream.current ? "live" : "fallback");
      }, 1400);
    } catch (e) {
      setError(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "Se cortó la conexión. Probá de nuevo.");
      setPhase("error");
    }
  }

  const retake = () => {
    setShot(null);
    setPhase(stream.current ? "live" : "fallback");
  };

  return (
    <main className="fixed inset-0 flex flex-col bg-black text-white">
      <header className="flex items-center justify-between gap-3 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[.25em] text-white/60">Fotos de</p>
          <h1 className="display truncate text-xl">{title}</h1>
        </div>
        {count ? <span className="chip bg-white/15 text-white">{count} {count === 1 ? "subida" : "subidas"}</span> : null}
      </header>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <video
          ref={video}
          playsInline
          muted
          className={`h-full w-full object-cover ${phase === "live" ? "" : "invisible"} ${facing === "user" ? "-scale-x-100" : ""}`}
        />
        {shot ? (
          <img src={shot.url} alt="Tu foto" className="absolute inset-0 h-full w-full bg-black object-contain" />
        ) : null}
        {phase === "starting" ? <p className="absolute inset-0 grid place-items-center text-white/70">Abriendo la cámara…</p> : null}
        {phase === "fallback" ? (
          <div className="absolute inset-0 grid place-items-center px-8 text-center">
            <div>
              <p className="text-white/80">Tocá el botón para abrir la cámara del celular.</p>
              <button className="btn btn-primary mt-5" onClick={() => fileInput.current?.click()}>Sacar foto</button>
            </div>
          </div>
        ) : null}
        {phase === "sent" ? (
          <p className="absolute inset-0 grid place-items-center bg-black/50 text-2xl font-semibold">¡Listo! Ya está en la pantalla</p>
        ) : null}
      </div>

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          fromFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <footer className="px-4 pt-4 pb-[max(20px,env(safe-area-inset-bottom))]">
        {phase === "live" ? (
          <div className="grid grid-cols-3 items-center">
            <span />
            <button
              aria-label="Sacar foto"
              onClick={capture}
              className="mx-auto size-[74px] rounded-full border-4 border-white bg-white/25 transition active:scale-95"
            />
            <button
              aria-label="Cambiar de cámara"
              onClick={() => setFacing((f) => (f === "environment" ? "user" : "environment"))}
              className="ml-auto grid size-12 place-items-center rounded-full bg-white/15"
            >
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M4 7h3l2-2h6l2 2h3v12H4z" />
                <path d="M9 13a3 3 0 0 0 5.2 2M15 12a3 3 0 0 0-5.2-2" />
              </svg>
            </button>
          </div>
        ) : null}
        {phase === "preview" || phase === "sending" || phase === "error" ? (
          <div className="space-y-3">
            <input
              ref={(el) => {
                nameInput.current = el;
                if (el && !el.dataset.ready) {
                  el.dataset.ready = "1";
                  el.value = localStorage.getItem("inv-foto-nombre") ?? "";
                }
              }}
              maxLength={40}
              placeholder="Tu nombre (opcional)"
              aria-label="Tu nombre"
              className="w-full rounded-full border border-white/25 bg-white/10 px-4 py-3 text-white placeholder:text-white/50"
            />
            {error ? <p role="alert" className="text-sm text-[#ffb4a8]">{error}</p> : null}
            <div className="grid grid-cols-2 gap-3">
              <button className="btn border border-white/30 text-white" onClick={retake} disabled={phase === "sending"}>Otra</button>
              <button className="btn btn-primary" onClick={send} disabled={phase === "sending"}>
                {phase === "sending" ? "Subiendo…" : "Subir foto"}
              </button>
            </div>
          </div>
        ) : null}
      </footer>
    </main>
  );
}
