/**
 * Recorrido completo en un navegador real, contra la app ya levantada
 * (BASE_URL, por defecto http://localhost:3002) con PAYMENTS_FAKE=1 y
 * storage en disco. Deja capturas en e2e-shots/ para revisar el diseño.
 *
 *   node scripts/e2e.mjs
 */
import { mkdir } from "node:fs/promises";

import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3002";
const OUT = "e2e-shots";
const stamp = Date.now().toString(36);
const email = `e2e-${stamp}@example.com`;
const password = "una-clave-larga-123";

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
});
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const desktop = { viewport: { width: 1366, height: 900 } };
const failures = [];
const errors = [];

async function step(name, fn) {
  const t = Date.now();
  try {
    await fn();
    console.log(`✓ ${name} (${Date.now() - t} ms)`);
  } catch (error) {
    console.error(`✗ ${name}: ${error.message}`);
    failures.push(name);
    throw error;
  }
}

function watch(page, label) {
  page.on("pageerror", (e) => errors.push(`${label}: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/favicon|Failed to load resource.*(401|404)/.test(m.text())) errors.push(`${label}: ${m.text()}`);
  });
}

const shot = (page, name, full = true) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });

try {
  const owner = await browser.newContext(desktop);
  const page = await owner.newPage();
  watch(page, "dueño");
  let id = "";
  let slug = "";

  await step("landing", async () => {
    await page.goto(BASE);
    await page.getByRole("link", { name: /crear|empezar/i }).first().waitFor();
    await shot(page, "01-landing");
    const m = await browser.newPage(phone);
    await m.goto(BASE);
    await m.screenshot({ path: `${OUT}/01-landing-celu.png`, fullPage: true });
    await m.close();
  });

  await step("crear cuenta", async () => {
    await page.goto(`${BASE}/crear-cuenta`);
    await page.fill("#name", "Prueba E2E");
    await page.fill("#email", email);
    await page.fill("#password", password);
    await shot(page, "02-crear-cuenta", false);
    await page.getByRole("button", { name: /crear/i }).click();
    await page.waitForURL(/\/panel/);
  });

  await step("nueva invitación", async () => {
    await page.goto(`${BASE}/panel/nueva`);
    await page.locator('input[name="tipo"][value="casamiento"]').check({ force: true });
    await page.fill("#n1", "Sofía");
    await page.fill("#n2", "Martín");
    await page.fill("#fecha", "2027-03-20");
    await shot(page, "03-nueva");
    await page.getByRole("button", { name: /crear|empezar|armar/i }).click();
    await page.waitForURL(/\/panel\/[^/]+\/editar/);
    id = page.url().split("/panel/")[1].split("/")[0];
  });

  await step("editor guarda en el server", async () => {
    const frame = page.frameLocator("iframe");
    await frame.locator("body").waitFor();
    await page.waitForTimeout(2500);
    await shot(page, "04-editor", false);
    // Cambiar un dato desde el panel de personalización y ver que se guarde.
    const saved = page.waitForResponse((r) => r.url().includes(`/api/inv/${id}`) && r.request().method() === "PUT", { timeout: 20000 });
    await frame.locator("#openPan").click();
    await frame.locator("#tab-textos").click();
    await frame.locator("[data-k=n1]").fill("Sofía Inés");
    await page.waitForTimeout(400);
    await shot(page, "04b-editor-panel", false);
    const res = await saved;
    if (!res.ok()) throw new Error(`guardar devolvió ${res.status()}`);
    await page.getByText(/guardad/i).first().waitFor({ timeout: 5000 }).catch(() => {});
  });

  await step("resumen y vista previa", async () => {
    await page.goto(`${BASE}/panel/${id}`);
    await shot(page, "05-resumen-borrador");
    const href = await page.locator('a[href^="/i/"]').first().getAttribute("href");
    slug = href.split("/i/")[1].split(/[/?]/)[0];
    const guest = await browser.newContext(phone);
    const g = await guest.newPage();
    const res = await g.goto(`${BASE}/i/${slug}`);
    if (res.status() !== 404) throw new Error(`un borrador no debería verse sin login (status ${res.status()})`);
    await guest.close();
  });

  await step("pagar base + fotos + cartel + puerta (prueba)", async () => {
    await page.goto(`${BASE}/panel/${id}/pagar`);
    await page.locator('input[name="items"][value="fotos"]').check({ force: true });
    await page.locator('input[name="items"][value="cartel"]').check({ force: true });
    await page.locator('input[name="items"][value="checkin"]').check({ force: true });
    await shot(page, "06-pagar");
    await page.getByRole("button", { name: /pagar/i }).click();
    await page.waitForURL(/\/pago-prueba\//);
    await page.getByRole("button", { name: /aprobar/i }).click();
    await page.waitForURL(/\/pago/);
    await page.waitForTimeout(500);
    await shot(page, "07-pago-ok");
  });

  await step("publicar", async () => {
    await page.goto(`${BASE}/panel/${id}`);
    await page.getByRole("button", { name: /publicarla/i }).click();
    await page.waitForURL(/publicada=1/);
    await shot(page, "08-publicada");
  });

  let groupUrl = "";
  await step("grupos de invitados", async () => {
    await page.goto(`${BASE}/panel/${id}/invitados`);
    await page.fill("#lista", "Familia Pérez; 3; Jorge, Ana, Sofi; 11 2345 6789\nTío Carlos; 1");
    await page.getByRole("button", { name: /^agregar$/i }).click();
    await page.getByText("Familia Pérez").first().waitFor();
    const wa = await page.locator('a[href*="wa.me"]').first().getAttribute("href");
    groupUrl = decodeURIComponent(wa).match(/https?:\/\/\S+\?g=[a-z0-9]+/)[0];
    await page.getByText("Familia Pérez").first().click();
    await page.locator('input[name="tableName"]').first().fill("4");
    await page.getByRole("button", { name: "Guardar" }).first().click();
    await page.waitForTimeout(500);
  });

  await step("invitado abre su link y confirma", async () => {
    const guest = await browser.newContext(phone);
    const g = await guest.newPage();
    watch(g, "invitado");
    const res = await g.goto(groupUrl);
    if (!res.ok()) throw new Error(`status ${res.status()}`);
    await g.waitForTimeout(2000);
    await g.screenshot({ path: `${OUT}/09-invitado-sobre.png` });
    const token = new URL(groupUrl).searchParams.get("g");
    const r = await g.request.post(`${BASE}/api/i/${slug}/rsvp?g=${token}`, {
      data: { personas: [{ nombre: "Jorge", va: true, menu: "Vegetariano" }, { nombre: "Ana", va: true }, { nombre: "Sofi", va: false }], cancion: "Bailando", mensaje: "¡Felicidades!" },
    });
    if (!r.ok()) throw new Error(`rsvp ${r.status()}`);
    await guest.close();
    await page.goto(`${BASE}/panel/${id}/invitados`);
    await page.getByText("Vegetariano").first().waitFor();
    await shot(page, "10-invitados");
    const csv = await page.request.get(`${BASE}/api/inv/${id}/respuestas.csv`);
    if (!csv.ok() || !(await csv.text()).includes("Jorge")) throw new Error("planilla vacía");
  });

  let uploadUrl = "";
  let wallUrl = "";
  await step("panel de fotos", async () => {
    await page.goto(`${BASE}/panel/${id}/fotos`);
    uploadUrl = (await page.getByTestId("upload-url").textContent()).trim();
    wallUrl = BASE + (await page.getByRole("link", { name: /abrir pantalla/i }).getAttribute("href")).replace(/^https?:\/\/[^/]+/, "");
    await shot(page, "11-fotos-vacio");
  });

  await step("invitados suben fotos con la cámara", async () => {
    const guest = await browser.newContext({ ...phone, permissions: ["camera"] });
    const g = await guest.newPage();
    watch(g, "cámara");
    await g.goto(uploadUrl.replace(/^https?:\/\/[^/]+/, BASE));
    for (let i = 0; i < 3; i++) {
      await g.getByRole("button", { name: "Sacar foto" }).click({ timeout: 15000 });
      if (i === 0) {
        await g.getByLabel("Tu nombre").fill("Tía Marta");
        await g.screenshot({ path: `${OUT}/12-camara-preview.png` });
      }
      await g.getByRole("button", { name: "Subir foto" }).click();
      await g.getByText(/Listo/).waitFor({ timeout: 20000 });
      await g.getByRole("button", { name: "Sacar foto" }).waitFor({ timeout: 10000 });
    }
    await g.screenshot({ path: `${OUT}/13-camara.png` });
    await guest.close();
  });

  await step("pantalla del salón", async () => {
    const tv = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    watch(tv, "pantalla");
    const seen = [];
    tv.on("response", async (r) => {
      if (r.url().includes("/siguiente")) seen.push((await r.json().catch(() => ({}))).photo?.id);
    });
    await tv.goto(wallUrl);
    await tv.locator('img[alt^="Foto de"]').first().waitFor({ timeout: 20000 });
    await tv.waitForTimeout(1500);
    await tv.screenshot({ path: `${OUT}/14-pantalla.png` });
    await tv.close();
    if (!seen[0]) throw new Error("la pantalla no recibió fotos");
  });

  await step("moderar y descargar", async () => {
    await page.goto(`${BASE}/panel/${id}/fotos`);
    await page.locator('img[alt^="Foto de"]').first().waitFor();
    await shot(page, "15-fotos");
    const zip = await page.request.get(`${BASE}/api/inv/${id}/fotos.zip`);
    if (!zip.ok() || zip.headers()["content-type"] !== "application/zip") throw new Error(`zip ${zip.status()}`);
    const size = (await zip.body()).length;
    if (size < 1000) throw new Error(`zip muy chico (${size})`);
    await page.getByRole("button", { name: "Ocultar" }).first().click();
    await page.getByRole("button", { name: "Mostrar" }).first().waitFor();
    const cartel = await page.request.get(`${BASE}/panel/${id}/fotos/cartel`);
    if (!cartel.ok()) throw new Error(`cartel ${cartel.status()}`);
  });

  await step("lista de puerta", async () => {
    await page.goto(`${BASE}/panel/${id}/invitados`);
    const href = await page.getByRole("link", { name: /abrir lista de puerta/i }).getAttribute("href");
    const door = await browser.newPage(phone);
    watch(door, "puerta");
    await door.goto(BASE + href);
    await door.getByLabel("Buscar").fill("perez");
    await door.getByRole("button", { name: "Llegaron" }).first().click();
    await door.getByText("Bienvenidos").waitFor();
    await door.screenshot({ path: `${OUT}/15b-puerta.png` });
    await door.close();
    await page.reload();
    await page.getByText("Llegó").first().waitFor();
  });

  await step("panel en el celu", async () => {
    const cookies = await owner.cookies();
    const m = await browser.newContext(phone);
    await m.addCookies(cookies);
    const p = await m.newPage();
    for (const [path, name] of [["", "16-celu-resumen"], ["/invitados", "17-celu-invitados"], ["/fotos", "18-celu-fotos"], ["/editar", "19-celu-editor"]]) {
      await p.goto(`${BASE}/panel/${id}${path}`);
      await p.waitForTimeout(path === "/editar" ? 2500 : 300);
      await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: path !== "/editar" });
    }
    await m.close();
  });
} catch {
  // El detalle ya se imprimió en el paso que falló.
} finally {
  await browser.close();
}

if (errors.length) {
  console.log("\nErrores de la consola:");
  for (const e of [...new Set(errors)].slice(0, 30)) console.log(`  · ${e}`);
}
if (failures.length) {
  console.error(`\nFallaron: ${failures.join(", ")}`);
  process.exit(1);
}
console.log("\nRecorrido completo OK.");
