import { TEMPLATE_HTML } from "@/invitation/template.generated";

export type InvConfig = {
  mode: "guest" | "editor";
  tipo: string;
  est: number;
  data: Record<string, unknown>;
  media: Record<string, { url: string; name?: string }>;
  group?: { grupo: string; cupo: number; miembros: string } | null;
  final?: boolean;
  publicUrl?: string;
  firmas?: { m: string; a: string }[];
  api: { save?: string; media?: string; rsvp?: string; firma?: string };
};

/** JSON seguro dentro de un <script>: nada puede cerrar la etiqueta. */
function scriptJson(value: unknown) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * La plantilla con los datos de la invitación. El primer <script> de la
 * plantilla es el de la app: la configuración va justo antes.
 */
export function renderInvitation(
  config: InvConfig,
  opts: { title?: string; banner?: string; description?: string; noindex?: boolean } = {},
) {
  let html = TEMPLATE_HTML;
  const inject = `<script>window.INV=${scriptJson(config)}</script>\n<script>`;
  const at = html.indexOf("<script>");
  if (at < 0) throw new Error("La plantilla no tiene <script>");
  html = html.slice(0, at) + inject + html.slice(at + "<script>".length);

  if (opts.title) {
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(opts.title)}</title>`);
    html = html.replace(
      /(<meta property="og:title" content=")[^"]*(")/,
      `$1${escapeHtml(opts.title)}$2`,
    );
  }
  if (opts.description) {
    html = html.replace(
      /(<meta (?:name="description"|property="og:description") content=")[^"]*(")/g,
      `$1${escapeHtml(opts.description)}$2`,
    );
  }
  const head: string[] = [];
  if (opts.noindex) head.push('<meta name="robots" content="noindex">');
  if (head.length) html = html.replace("</head>", `${head.join("")}</head>`);
  if (opts.banner) {
    html = html.replace(
      "</body>",
      `<div role="status" style="position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9999;max-width:calc(100% - 24px);background:#211c18;color:#f8f4ee;font:600 13px/1.35 system-ui,sans-serif;padding:10px 16px;border-radius:999px;box-shadow:0 8px 30px rgba(0,0,0,.25);text-align:center;pointer-events:none">${escapeHtml(opts.banner)}</div></body>`,
    );
  }
  return html;
}

export function htmlResponse(html: string, status = 200) {
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
