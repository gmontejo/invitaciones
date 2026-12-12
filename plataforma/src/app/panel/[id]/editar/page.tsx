import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EditorFrame } from "@/components/editor-frame";
import { getOwnedInvitation, stageOf } from "@/domain/invitations";
import { requireUser } from "@/lib/session";
import { appUrl } from "@/lib/utils";

export const metadata: Metadata = { title: "Editar invitación" };

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/panel/${id}/editar`);
  const inv = await getOwnedInvitation(id, user.id, user.isAdmin);
  if (!inv) notFound();
  return (
    <EditorFrame id={inv.id} slug={inv.slug} stage={stageOf(inv)} publicUrl={appUrl(`/i/${inv.slug}`)} />
  );
}
