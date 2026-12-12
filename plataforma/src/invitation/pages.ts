import { BRAND } from "@/lib/brand";

/** Página simple, sin el bundle de Next, para links que no abren. */
export function notAvailableHtml(title: string, text: string) {
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  return `<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#f8f4ee;color:#211c18;font:16px/1.5 system-ui,sans-serif;padding:24px;box-sizing:border-box}main{max-width:420px;text-align:center}h1{font:500 30px/1.15 Georgia,serif;margin:0 0 10px}p{color:#6b6158;margin:0 0 22px}a{color:#211c18;font-weight:600}</style></head>
<body><main><h1>${esc(title)}</h1><p>${esc(text)}</p><a href="/">${esc(BRAND)}</a></main></body></html>`;
}
