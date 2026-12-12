import { and, desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { guestbook } from "@/db/schema";
import { TIPO_LABEL, mediaUrls } from "@/domain/invitations";
import { groupByToken, invitationBySlug, isLive } from "@/invitation/load";
import { notAvailableHtml } from "@/invitation/pages";
import { htmlResponse, renderInvitation } from "@/invitation/render";
import { getCurrentUser } from "@/lib/session";
import { appUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** El link que reciben los invitados: /i/{slug} y, por familia, ?g={token}. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const inv = await invitationBySlug(slug);
  if (!inv) {
    return htmlResponse(
      notAvailableHtml("No encontramos esta invitación", "Revisá que el link esté completo."),
      404,
    );
  }

  const live = isLive(inv);
  const user = live ? null : await getCurrentUser();
  const owner = Boolean(user && (user.id === inv.ownerId || user.isAdmin));
  if (!live && !owner) {
    return htmlResponse(
      notAvailableHtml(
        "Esta invitación todavía no está publicada",
        "Quien te la mandó todavía la está preparando. Probá de nuevo en un rato.",
      ),
      404,
    );
  }

  const token = new URL(request.url).searchParams.get("g");
  const group = await groupByToken(inv.id, token);
  const q = group ? `?g=${group.token}` : "";

  const firmas = await db.query.guestbook.findMany({
    where: and(eq(guestbook.invitationId, inv.id), eq(guestbook.hidden, false)),
    orderBy: desc(guestbook.createdAt),
    limit: 40,
    columns: { name: true, message: true },
  });

  const html = renderInvitation(
    {
      mode: "guest",
      tipo: inv.tipo,
      est: inv.estilo,
      data: inv.data,
      media: await mediaUrls(inv),
      group: group ? { grupo: group.name, cupo: group.seats, miembros: group.members } : null,
      firmas: firmas.map((f) => ({ m: f.message, a: f.name })),
      publicUrl: appUrl(`/i/${inv.slug}`),
      api: live ? { rsvp: `/api/i/${inv.slug}/rsvp${q}`, firma: `/api/i/${inv.slug}/firma` } : {},
    },
    {
      title: inv.title ? `${inv.title} · ${TIPO_LABEL[inv.tipo]}` : TIPO_LABEL[inv.tipo],
      description: "Abrí la invitación y confirmá tu asistencia.",
      noindex: true,
      banner: live
        ? undefined
        : "Vista previa: así la van a ver tus invitados. Todavía no la pueden abrir.",
    },
  );
  return htmlResponse(html);
}
