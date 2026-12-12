import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { OrDivider } from "../divider";
import { SignUpForm } from "@/components/auth/forms";
import { GoogleButton } from "@/components/auth/google-button";
import { googleEnabled } from "@/lib/auth";
import { getCurrentUser } from "@/lib/session";
import { safeNext } from "@/lib/utils";

export const metadata: Metadata = { title: "Crear cuenta" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const target = safeNext(next, "/panel/nueva");
  if (await getCurrentUser()) redirect(target);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display text-3xl">Creá tu cuenta</h1>
        <p className="mt-1 text-muted">
          Armar la invitación y verla es gratis. Pagás solo cuando la querés compartir.
        </p>
      </div>
      {googleEnabled ? (
        <>
          <GoogleButton next={target} />
          <OrDivider />
        </>
      ) : null}
      <SignUpForm next={target} />
      <p className="border-t border-line pt-5 text-sm text-muted">
        ¿Ya tenés cuenta?{" "}
        <Link href={`/ingresar?next=${encodeURIComponent(target)}`} className="font-semibold text-ink underline underline-offset-4">
          Entrá
        </Link>
      </p>
    </div>
  );
}
