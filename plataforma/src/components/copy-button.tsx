"use client";

import { useState } from "react";

export function CopyButton({ text, label = "Copiar link", className = "btn btn-primary" }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          window.prompt("Copiá el link:", text);
        }
        setDone(true);
        setTimeout(() => setDone(false), 2200);
      }}
    >
      {done ? "¡Copiado!" : label}
    </button>
  );
}

export function ShareButton({ url, text }: { url: string; text: string }) {
  return (
    <a
      className="btn btn-line"
      href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      Mandar por WhatsApp
    </a>
  );
}
