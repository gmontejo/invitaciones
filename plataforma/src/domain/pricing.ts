/**
 * Precios en centavos de peso. La base es barata a propósito; lo que suma
 * valor (fotos en vivo, lista de puerta) se cobra aparte.
 */

export type ProductKey =
  | "base"
  | "fotos"
  | "recordatorios"
  | "checkin"
  | "cartel"
  | "fotos_1a"
  | "combo";

export type Product = {
  key: ProductKey;
  name: string;
  short: string;
  priceCents: number;
  /** Lo que incluye, para no cobrarlo dos veces. */
  includes?: ProductKey[];
  /** Hace falta tener antes estos productos. */
  requires?: ProductKey[];
  /** Se muestra pero todavía no se vende. */
  soon?: boolean;
};

export const PRODUCTS: Record<ProductKey, Product> = {
  base: {
    key: "base",
    name: "Invitación web",
    short:
      "Tu invitación con link para compartir, confirmaciones en el panel, lista de invitados y libro de firmas.",
    priceCents: 19_990_00,
  },
  fotos: {
    key: "fotos",
    name: "Fotos en vivo",
    short:
      "QR para que los invitados saquen fotos con el celu, pantalla que las muestra en el salón y descarga de todas en un zip.",
    priceCents: 24_990_00,
    requires: ["base"],
  },
  recordatorios: {
    key: "recordatorios",
    name: "Recordatorios automáticos",
    short: "Aviso por WhatsApp a quien no confirmó, y el recordatorio del día anterior.",
    priceCents: 6_990_00,
    requires: ["base"],
    // Necesita la API de WhatsApp Business: hasta tenerla no se cobra.
    soon: true,
  },
  checkin: {
    key: "checkin",
    name: "Lista de puerta con mesas",
    short: "En la entrada buscan el apellido, marcan que llegaron y les dicen su mesa. Vos ves quién llegó.",
    priceCents: 9_990_00,
    requires: ["base"],
  },
  cartel: {
    key: "cartel",
    name: "Cartel QR para imprimir",
    short: "Cartel con el QR de fotos en el estilo de tu invitación, listo para imprimir.",
    priceCents: 4_990_00,
    requires: ["fotos"],
  },
  fotos_1a: {
    key: "fotos_1a",
    name: "Fotos guardadas 1 año",
    short: "Las fotos de los invitados quedan un año en lugar de 60 días.",
    priceCents: 4_990_00,
    requires: ["fotos"],
  },
  combo: {
    key: "combo",
    name: "Combo fiesta completa",
    short: "Invitación + fotos en vivo + fotos por 1 año + lista de puerta + cartel.",
    priceCents: 44_990_00,
    includes: ["base", "fotos", "fotos_1a", "checkin", "cartel"],
  },
};

export const EXTRA_KEYS: ProductKey[] = ["fotos", "recordatorios", "checkin", "cartel", "fotos_1a"];

export function isProductKey(value: unknown): value is ProductKey {
  return typeof value === "string" && value in PRODUCTS;
}

/** Lo que ya tiene una invitación, expandiendo los combos. */
export function owned(paidBase: boolean, extras: readonly string[]): Set<ProductKey> {
  const set = new Set<ProductKey>();
  if (paidBase) set.add("base");
  for (const e of extras) {
    if (!isProductKey(e)) continue;
    set.add(e);
    for (const inc of PRODUCTS[e].includes ?? []) set.add(inc);
  }
  return set;
}

export type CartResult =
  | { ok: true; items: ProductKey[]; totalCents: number }
  | { ok: false; error: string };

/**
 * Valida un carrito contra lo que ya se compró: saca lo repetido, exige la
 * base antes que los extras y no deja pagar algo que ya está incluido.
 */
export function priceCart(
  requested: readonly string[],
  paidBase: boolean,
  extras: readonly string[],
): CartResult {
  const have = owned(paidBase, extras);
  const items: ProductKey[] = [];
  for (const raw of requested) {
    if (!isProductKey(raw)) return { ok: false, error: `Producto desconocido: ${raw}` };
    if (PRODUCTS[raw].soon) return { ok: false, error: `${PRODUCTS[raw].name} todavía no está disponible.` };
    if (have.has(raw) || items.includes(raw)) continue;
    items.push(raw);
  }

  // El combo trae su contenido: no se cobra aparte.
  if (items.includes("combo")) {
    const inc = PRODUCTS.combo.includes ?? [];
    for (let i = items.length - 1; i >= 0; i--) if (inc.includes(items[i]!)) items.splice(i, 1);
  }

  if (items.length === 0) return { ok: false, error: "No hay nada para pagar." };

  const after = new Set(have);
  for (const it of items) {
    after.add(it);
    for (const inc of PRODUCTS[it].includes ?? []) after.add(inc);
  }
  for (const it of items) {
    for (const req of PRODUCTS[it].requires ?? []) {
      if (!after.has(req)) {
        return { ok: false, error: `${PRODUCTS[it].name} necesita ${PRODUCTS[req].name}.` };
      }
    }
  }

  const totalCents = items.reduce((sum, it) => sum + PRODUCTS[it].priceCents, 0);
  return { ok: true, items, totalCents };
}

/** Días que se guardan las fotos según lo comprado. */
export function photoRetentionDays(have: Set<ProductKey>) {
  return have.has("fotos_1a") ? 365 : 60;
}
