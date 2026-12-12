import { EVENT_TYPES } from "@/db/schema";
import { htmlResponse, renderInvitation } from "@/invitation/render";

export const dynamic = "force-static";

export function generateStaticParams() {
  return ["casamiento", "cumple", "quince", "bautismo"].map((tipo) => ({ tipo }));
}

/** Ejemplo para la home: la plantilla con sus datos de muestra. */
export async function GET(_request: Request, { params }: { params: Promise<{ tipo: string }> }) {
  const { tipo } = await params;
  if (!(EVENT_TYPES as readonly string[]).includes(tipo)) return new Response("No existe", { status: 404 });
  return htmlResponse(
    renderInvitation(
      { mode: "guest", tipo: tipo as string, est: 0, data: {}, media: {}, api: {} },
      { title: "Invitación de ejemplo", noindex: true },
    ),
  );
}
