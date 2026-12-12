import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { OrDivider } from "../divider";
import { SignInForm } from "@/components/auth/forms";
import { GoogleButton } from "@/components/auth/google-button";
import { googleEnabled } from "@/lib/auth";
import { getCurrentUser } from "@/lib/session";
import { safeNext } from "@/lib/utils";

export const metadata: Metadata = { title: "Entrar" };

const ERRORS: Record<string, string> = {
  OAuthAccountNotLinked: "Ese email ya tiene cuenta con contraseña. Entrá con tu contraseña.",
  AccessDenied: "No pudimos completar el ingreso con Google.",
  Configuration: "El ingreso con Google todavía no está configurado.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const target = safeNext(next);
  if (await getCurrentUser()) redirect(target);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display text-3xl">Entrar</h1>
        <p className="mt-1 text-muted">Para seguir con tus invitaciones.</p>
      </div>
      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {ERRORS[error] ?? "No pudimos completar el ingreso."}
        </p>
      ) : null}
      {googleEnabled ? (
        <>
          <GoogleButton next={target} />
          <OrDivider />
        </>
      ) : null}
      <SignInForm next={target} />
      <p className="border-t border-line pt-5 text-sm text-muted">
        ¿Todavía no tenés cuenta?{" "}
        <Link href={`/crear-cuenta?next=${encodeURIComponent(target)}`} className="font-semibold text-ink underline underline-offset-4">
          Creala gratis
        </Link>
      </p>
    </div>
  );
}
