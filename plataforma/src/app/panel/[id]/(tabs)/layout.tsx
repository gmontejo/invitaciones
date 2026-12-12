import Link from "next/link";
import { notFound } from "next/navigation";

import { StageChip } from "@/components/stage-chip";
import { TabNav } from "@/components/tab-nav";
import { getOwnedInvitation, stageOf, TIPO_LABEL } from "@/domain/invitations";
import { requireUser } from "@/lib/session";

export default async function InvitationLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/panel/${id}`);
  const inv = await getOwnedInvitation(id, user.id, user.isAdmin);
  if (!inv) notFound();

  return (
    <main className="mx-auto max-w-5xl px-5 pb-16 pt-8">
      <Link href="/panel" className="text-sm text-muted hover:text-ink">← Mis invitaciones</Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-muted">{TIPO_LABEL[inv.tipo]}</p>
          <h1 className="display text-4xl">{inv.title || "Sin nombre"}</h1>
        </div>
        <div className="flex items-center gap-3">
          <StageChip stage={stageOf(inv)} />
          <Link href={`/panel/${inv.id}/editar`} className="btn btn-primary btn-sm">
            Editar invitación
          </Link>
        </div>
      </div>
      <div className="mt-6 border-b border-line">
        <TabNav id={inv.id} />
      </div>
      <div className="pt-8">{children}</div>
    </main>
  );
}
