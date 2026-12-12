"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Props = {
  id: string;
  slug: string;
  stage: "borrador" | "pagada" | "final";
  publicUrl: string;
};

const LABEL = {
  idle: "",
  dirty: "Guardando…",
  saved: "Guardado",
  error: "No se pudo guardar. Revisá tu conexión.",
} as const;

export function EditorFrame({ id, slug, stage, publicUrl }: Props) {
  const router = useRouter();
  const [save, setSave] = useState<keyof typeof LABEL>("idle");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== window.location.origin || typeof e.data?.type !== "string") return;
      if (e.data.type === "inv:dirty") setSave("dirty");
      if (e.data.type === "inv:saved") setSave("saved");
      if (e.data.type === "inv:error") setSave("error");
      if (e.data.type === "inv:share") {
        if (stage === "borrador") router.push(`/panel/${id}/pagar`);
        else if (stage === "pagada") router.push(`/panel/${id}`);
        else
          navigator.clipboard.writeText(publicUrl).then(
            () => {
              setCopied(true);
              setTimeout(() => setCopied(false), 2200);
            },
            () => window.prompt("Copiá el link:", publicUrl),
          );
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [id, stage, publicUrl, router]);

  // Avisa antes de cerrar si hay cambios sin guardar.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (save === "dirty") e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [save]);

  const cta =
    stage === "borrador"
      ? { href: `/panel/${id}/pagar`, label: "Pagar y publicar" }
      : stage === "pagada"
        ? { href: `/panel/${id}`, label: "Publicar" }
        : null;

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-line bg-card px-4">
        <Link href={`/panel/${id}`} className="btn btn-ghost btn-sm">← Panel</Link>
        <span
          role="status"
          className={`truncate text-sm ${save === "error" ? "font-semibold text-danger" : "text-muted"}`}
        >
          {copied ? "Link copiado" : LABEL[save]}
        </span>
        <div className="flex items-center gap-2">
          <a href={`/i/${slug}`} target="_blank" className="btn btn-line btn-sm hidden sm:inline-flex">
            Vista de invitado
          </a>
          {cta ? (
            <Link href={cta.href} className="btn btn-accent btn-sm">{cta.label}</Link>
          ) : null}
        </div>
      </div>
      <iframe
        title="Editor de la invitación"
        src={`/i/${slug}/editor`}
        className="block w-full flex-1 border-0"
        allow="autoplay; clipboard-write"
      />
    </div>
  );
}
