"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function TabNav({ id }: { id: string }) {
  const path = usePathname();
  const tabs = [
    [`/panel/${id}`, "Resumen"],
    [`/panel/${id}/invitados`, "Invitados"],
    [`/panel/${id}/fotos`, "Fotos en vivo"],
    [`/panel/${id}/pagar`, "Extras"],
  ];
  return (
    <nav className="-mx-5 flex gap-1 overflow-x-auto px-5" aria-label="Secciones">
      {tabs.map(([href, label]) => {
        const on = path === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={on ? "page" : undefined}
            className={`whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold ${on ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
