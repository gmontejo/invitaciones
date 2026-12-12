// Copia la plantilla de la invitación (../index.html, la misma que sirve
// GitHub Pages) a un módulo TS que la app importa. Así el server standalone
// no necesita leer archivos fuera de su carpeta.
//   node scripts/sync-template.mjs          genera
//   node scripts/sync-template.mjs --check  falla si quedó desactualizado
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "..", "index.html"), "utf8");
const out = join(root, "src", "invitation", "template.generated.ts");
const body =
  "// Generado por scripts/sync-template.mjs desde ../index.html. No editar a mano.\n" +
  `export const TEMPLATE_HTML: string = ${JSON.stringify(html)};\n`;

if (process.argv.includes("--check")) {
  let current = "";
  try {
    current = readFileSync(out, "utf8");
  } catch {}
  if (current !== body) {
    console.error("La plantilla cambió: corré `npm run sync:template` y commiteá el resultado.");
    process.exit(1);
  }
  console.log("Plantilla al día.");
} else {
  writeFileSync(out, body);
  console.log(`Plantilla copiada (${html.length} caracteres).`);
}
