import QRCode from "qrcode";

import { getOwnedInvitation, hasProduct } from "@/domain/invitations";
import { getCurrentUser } from "@/lib/session";
import { appUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Cartel A5 para las mesas, listo para imprimir (dos por hoja A4). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  const { id } = await params;
  const inv = user ? await getOwnedInvitation(id, user.id, user.isAdmin) : null;
  if (!inv) return new Response("No encontrado", { status: 404 });
  if (!hasProduct(inv, "cartel")) return Response.redirect(appUrl(`/panel/${inv.id}/pagar?sumar=cartel`), 303);

  const qr = await QRCode.toString(appUrl(`/f/${inv.photoToken}`), { type: "svg", margin: 0, color: { dark: "#211c18", light: "#0000" } });
  const title = esc(inv.title || "Nuestro evento");
  const card = `<section class="c"><p class="k">Compartí tus fotos</p><h1>${title}</h1><div class="q">${qr}</div><ol><li>Escaneá el código con la cámara del celular</li><li>Sacá la foto</li><li>Aparece en la pantalla del salón</li></ol></section>`;
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cartel · ${title}</title>
<style>
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;background:#eee;font-family:Georgia,'Times New Roman',serif;color:#211c18}
.sheet{width:210mm;height:297mm;margin:10mm auto;background:#fff;display:grid;grid-template-rows:1fr 1fr}
.c{border-bottom:1px dashed #bbb;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:12mm}
.c:last-child{border:0}.k{letter-spacing:.3em;text-transform:uppercase;font:600 10pt system-ui,sans-serif;color:#9b4a3c;margin:0}
h1{font-weight:400;font-size:30pt;margin:4mm 0 7mm}.q{width:62mm;height:62mm}.q svg{width:100%;height:100%}
ol{list-style:none;padding:0;margin:7mm 0 0;font:11pt system-ui,sans-serif;color:#6b6158;counter-reset:s}
ol li{counter-increment:s;margin:1.5mm 0}ol li::before{content:counter(s) ". ";color:#9b4a3c;font-weight:600}
.bar{text-align:center;font:14px system-ui,sans-serif;margin-top:16px}.bar button{font:inherit;padding:10px 18px;border-radius:999px;border:0;background:#9b4a3c;color:#fff;cursor:pointer}
@media print{body{background:#fff}.sheet{margin:0}.bar{display:none}}
</style></head><body><div class="bar"><button onclick="print()">Imprimir</button></div><div class="sheet">${card}${card}</div></body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
