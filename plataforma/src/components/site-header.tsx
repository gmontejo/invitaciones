import Link from "next/link";

import { BRAND } from "@/lib/brand";
import { getCurrentUser } from "@/lib/session";

export async function SiteHeader() {
  const user = await getCurrentUser();
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
        <Link href="/" className="display text-2xl text-ink">
          {BRAND}
        </Link>
        <nav className="flex items-center gap-2">
          {user ? (
            <Link href="/panel" className="btn btn-primary btn-sm">
              Mis invitaciones
            </Link>
          ) : (
            <>
              <Link href="/ingresar" className="btn btn-ghost btn-sm">
                Entrar
              </Link>
              <Link href="/crear-cuenta" className="btn btn-primary btn-sm">
                Crear la mía
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
