import { mediaUrls } from "@/domain/invitations";
import { invitationBySlug, isLive } from "@/invitation/load";
import { notAvailableHtml } from "@/invitation/pages";
import { htmlResponse, renderInvitation } from "@/invitation/render";
import { getCurrentUser } from "@/lib/session";
import { appUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** El builder: la misma plantilla en modo edición, solo para el dueño. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const inv = await invitationBySlug(slug);
  const user = await getCurrentUser();
  if (!inv || !user || (user.id !== inv.ownerId && !user.isAdmin)) {
    return htmlResponse(notAvailableHtml("No podés editar esta invitación", "Entrá con la cuenta que la creó."), 403);
  }
  const html = renderInvitation(
    {
      mode: "editor",
      tipo: inv.tipo,
      est: inv.estilo,
      data: inv.data,
      media: await mediaUrls(inv),
      final: isLive(inv),
      publicUrl: appUrl(`/i/${inv.slug}`),
      api: { save: `/api/inv/${inv.id}`, media: `/api/inv/${inv.id}/media` },
    },
    { title: "Editar invitación", noindex: true },
  );
  return htmlResponse(html);
}
