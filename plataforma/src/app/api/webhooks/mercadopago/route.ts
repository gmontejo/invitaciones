import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { webhookDeliveries } from "@/db/schema";
import { reconcileMercadoPago } from "@/payments/apply";
import { parseWebhook, PaymentError } from "@/payments/mercadopago";

export const dynamic = "force-dynamic";

/** Avisos de Mercado Pago. Todo lo que no sea 2xx, MP lo reintenta. */
export async function POST(request: Request) {
  const raw = await request.text();
  const replay = new Request(request.url, { method: "POST", headers: request.headers, body: raw });

  let ref;
  try {
    ref = await parseWebhook(replay);
  } catch (error) {
    if (error instanceof PaymentError && error.status === 401) return new Response("Firma inválida", { status: 401 });
    throw error;
  }
  if (!ref) return new Response("Ignorado", { status: 200 });

  let body: unknown = null;
  try {
    body = JSON.parse(raw);
  } catch {}
  await db
    .insert(webhookDeliveries)
    .values({ provider: "mercadopago", externalId: ref.externalId, body })
    .onConflictDoNothing();
  const where = and(eq(webhookDeliveries.provider, "mercadopago"), eq(webhookDeliveries.externalId, ref.externalId));

  try {
    await reconcileMercadoPago(ref.providerPaymentId);
    await db.update(webhookDeliveries).set({ processedAt: new Date(), error: null }).where(where);
    return new Response("OK", { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("No se pudo conciliar un pago de MP", { id: ref.providerPaymentId, message });
    await db.update(webhookDeliveries).set({ error: message.slice(0, 500) }).where(where);
    return new Response("Error", { status: 500 });
  }
}
