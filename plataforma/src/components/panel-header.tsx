import Link from "next/link";

import { logOut } from "@/lib/actions/auth";
import { BRAND } from "@/lib/brand";
import type { SessionUser } from "@/lib/session";

export function PanelHeader({ user }: { user: SessionUser }) {
  return (
    <header className="border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-5">
        <Link href="/panel" className="display text-2xl">
          {BRAND}
        </Link>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden text-muted sm:inline">{user.name ?? user.email}</span>
          <form action={logOut}>
            <button className="btn btn-ghost btn-sm">Salir</button>
          </form>
        </div>
      </div>
    </header>
  );
}
