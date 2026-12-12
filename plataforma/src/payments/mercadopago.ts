import {
  fromMercadoPagoAmount,
  mapPaymentStatus,
  toMercadoPagoAmount,
  verifyWebhookSignature,
} from "@/payments/mercadopago-core";
import type { PaymentStatusValue } from "@/db/schema";

/**
 * Checkout Pro de Mercado Pago. El webhook solo trae un ID: el estado real se
 * consulta siempre a la API, así que una notificación falsa no acredita nada.
 */

const API = "https://api.mercadopago.com";

export class PaymentError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

function token() {
  return process.env.MP_ACCESS_TOKEN ?? "";
}

export const mpConfigured = () => Boolean(token());

/** Pagos simulados, solo para desarrollo y CI. Nunca con MP configurado. */
export const fakePayments = () =>
  !mpConfigured() && process.env.PAYMENTS_FAKE === "1";

async function mpFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token()}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new PaymentError(
      `Mercado Pago respondió ${response.status} en ${path}: ${detail.slice(0, 300)}`,
      response.status >= 500 ? 502 : 400,
    );
  }
  return (await response.json()) as T;
}

const isHttps = (url: string) => url.startsWith("https://");

export type CheckoutInput = {
  paymentId: string;
  title: string;
  amountCents: number;
  payerEmail: string;
  returnUrl: string;
  webhookUrl: string;
};

export async function createPreference(input: CheckoutInput) {
  const preference = await mpFetch<{ id: string; init_point: string }>("/checkout/preferences", {
    method: "POST",
    body: JSON.stringify({
      items: [
        {
          id: input.paymentId,
          title: input.title,
          quantity: 1,
          unit_price: toMercadoPagoAmount(input.amountCents),
          currency_id: "ARS",
        },
      ],
      payer: { email: input.payerEmail },
      external_reference: input.paymentId,
      ...(isHttps(input.webhookUrl) ? { notification_url: input.webhookUrl } : {}),
      back_urls: { success: input.returnUrl, pending: input.returnUrl, failure: input.returnUrl },
      ...(isHttps(input.returnUrl) ? { auto_return: "approved" } : {}),
      statement_descriptor: "INVITACIONES",
    }),
  });
  return { providerReference: preference.id, redirectUrl: preference.init_point };
}

export type PaymentSnapshot = {
  providerPaymentId: string;
  status: PaymentStatusValue;
  providerStatus: string;
  amountCents: number;
  currency: string;
  externalReference?: string;
  approvedAt?: Date;
};

export async function fetchPayment(providerPaymentId: string): Promise<PaymentSnapshot> {
  const p = await mpFetch<{
    id: number;
    status: string;
    status_detail?: string;
    transaction_amount: number;
    currency_id: string;
    external_reference?: string | null;
    date_approved?: string | null;
  }>(`/v1/payments/${encodeURIComponent(providerPaymentId)}`);
  return {
    providerPaymentId: String(p.id),
    status: mapPaymentStatus(p.status),
    providerStatus: p.status_detail ? `${p.status}/${p.status_detail}` : p.status,
    amountCents: fromMercadoPagoAmount(p.transaction_amount),
    currency: p.currency_id,
    externalReference: p.external_reference ?? undefined,
    approvedAt: p.date_approved ? new Date(p.date_approved) : undefined,
  };
}

/** Extrae el ID del pago de un aviso de MP, validando la firma. */
export async function parseWebhook(request: Request) {
  const url = new URL(request.url);
  const body = (await request.json().catch(() => null)) as {
    type?: string;
    action?: string;
    data?: { id?: string | number };
  } | null;
  const type = body?.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
  if (type !== "payment") return null;
  const dataId = url.searchParams.get("data.id") ?? String(body?.data?.id ?? "");
  if (!dataId) return null;
  const valid = verifyWebhookSignature({
    xSignature: request.headers.get("x-signature"),
    xRequestId: request.headers.get("x-request-id"),
    dataId,
    secret: process.env.MP_WEBHOOK_SECRET ?? "",
  });
  if (!valid) throw new PaymentError("Firma de webhook inválida", 401);
  return {
    externalId: request.headers.get("x-request-id") ?? `${type}:${dataId}:${body?.action ?? ""}`,
    providerPaymentId: dataId,
  };
}
