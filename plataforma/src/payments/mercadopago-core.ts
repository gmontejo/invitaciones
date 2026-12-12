import { createHmac, timingSafeEqual } from "node:crypto";

import type { PaymentStatusValue } from "@/db/schema";

/**
 * Lógica pura de la integración con Mercado Pago: validar la firma de los
 * webhooks y traducir sus estados a los nuestros. Sin red ni base, para poder
 * testearla.
 */

/* ------------------------------------------------------------------ *
 * Firma de los webhooks
 * ------------------------------------------------------------------ */

export type SignatureInput = {
  /** Header `x-signature`: "ts=1742505638683,v1=abc123..." */
  xSignature: string | null;
  /** Header `x-request-id`. */
  xRequestId: string | null;
  /** Query param `data.id` de la URL de la notificación. */
  dataId: string | null;
  /** Clave secreta de la sección Webhooks de la aplicación en MP. */
  secret: string;
};

function parseSignatureHeader(header: string) {
  const parts = new Map<string, string>();
  for (const piece of header.split(",")) {
    const [key, ...rest] = piece.split("=");
    if (key && rest.length > 0) parts.set(key.trim(), rest.join("=").trim());
  }
  return { ts: parts.get("ts") ?? null, v1: parts.get("v1") ?? null };
}

/**
 * Arma el manifiesto que firma Mercado Pago:
 *   id:[data.id];request-id:[x-request-id];ts:[ts];
 *
 * Según la documentación de MP, si el `data.id` es alfanumérico va en
 * minúsculas, y si falta alguno de los valores su parte se omite entera.
 */
export function buildSignatureManifest(
  dataId: string | null,
  xRequestId: string | null,
  ts: string,
) {
  let manifest = "";
  if (dataId) {
    manifest += `id:${/^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId};`;
  }
  if (xRequestId) manifest += `request-id:${xRequestId};`;
  manifest += `ts:${ts};`;
  return manifest;
}

/**
 * Valida que la notificación la haya firmado Mercado Pago con nuestra clave.
 *
 * Es una capa de defensa, no la única: el estado del pago igual se consulta
 * siempre a la API de MP, así que una notificación falsa no puede acreditar
 * nada. Lo que evita la firma es que cualquiera nos haga consultar la API a
 * pedido.
 */
export function verifyWebhookSignature(input: SignatureInput): boolean {
  if (!input.xSignature || !input.secret) return false;

  const { ts, v1 } = parseSignatureHeader(input.xSignature);
  if (!ts || !v1) return false;

  const manifest = buildSignatureManifest(input.dataId, input.xRequestId, ts);
  const expected = createHmac("sha256", input.secret).update(manifest).digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(v1, "utf8");
  // timingSafeEqual exige largos iguales; si no lo son, ya no coincide.
  return a.length === b.length && timingSafeEqual(a, b);
}

/* ------------------------------------------------------------------ *
 * Estados
 * ------------------------------------------------------------------ */

/**
 * Traduce el estado de un pago de MP al nuestro.
 *
 * Con `binary_mode` activado MP resuelve casi todo en approved o rejected,
 * pero igual contemplamos los intermedios: un contracargo o una devolución
 * hecha desde el panel de MP llegan después, como otro cambio de estado.
 */
export function mapPaymentStatus(mpStatus: string): PaymentStatusValue {
  switch (mpStatus) {
    case "approved":
      return "approved";
    case "rejected":
    case "cancelled":
      return "rejected";
    case "refunded":
    case "charged_back":
      return "refunded";
    // pending, in_process, in_mediation, authorized
    default:
      return "pending";
  }
}

/** MP trabaja en pesos con decimales; nosotros en centavos enteros. */
export function toMercadoPagoAmount(cents: number) {
  return Math.round(cents) / 100;
}

export function fromMercadoPagoAmount(amount: number) {
  return Math.round(amount * 100);
}
