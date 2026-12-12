import { Readable } from "node:stream";

import archiver from "archiver";
import { and, asc, eq } from "drizzle-orm";

import { db } from "@/db";
import { photos } from "@/db/schema";
import { getOwnedInvitation } from "@/domain/invitations";
import { getCurrentUser } from "@/lib/session";
import { readStream } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const fileStamp = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZone: "America/Argentina/Buenos_Aires",
});

function safeName(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30);
}

/** Todas las fotos visibles en un zip, en orden de llegada. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  const inv = user ? await getOwnedInvitation((await params).id, user.id, user.isAdmin) : null;
  if (!inv) return new Response("No encontrado", { status: 404 });

  const rows = await db.query.photos.findMany({
    where: and(eq(photos.invitationId, inv.id), eq(photos.ready, true), eq(photos.hidden, false)),
    orderBy: asc(photos.createdAt),
  });
  if (rows.length === 0) return new Response("Todavía no hay fotos.", { status: 404 });

  const archive = archiver("zip", { store: true });
  (async () => {
    let n = 0;
    for (const p of rows) {
      n++;
      const stamp = fileStamp.format(p.createdAt).replace(/[^0-9]+/g, "-");
      const who = safeName(p.author);
      const name = `${String(n).padStart(4, "0")}_${stamp}${who ? `_${who}` : ""}.jpg`;
      try {
        archive.append(await readStream(p.key), { name });
      } catch {
        // Una foto que falta en el bucket no corta la descarga entera.
      }
    }
    await archive.finalize();
  })().catch((error) => archive.destroy(error));

  return new Response(Readable.toWeb(archive) as ReadableStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="fotos-${inv.slug}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
