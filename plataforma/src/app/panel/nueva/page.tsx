import type { Metadata } from "next";
import Link from "next/link";

import { NewInvitationForm } from "@/components/new-invitation-form";

export const metadata: Metadata = { title: "Nueva invitación" };

export default function NewInvitationPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <Link href="/panel" className="text-sm text-muted hover:text-ink">← Mis invitaciones</Link>
      <h1 className="display mt-3 text-4xl">Nueva invitación</h1>
      <p className="mt-1 text-muted">Con esto alcanza para empezar. Después elegís el estilo y cargás todo lo demás.</p>
      <div className="card mt-8 p-6 sm:p-8">
        <NewInvitationForm />
      </div>
    </main>
  );
}
