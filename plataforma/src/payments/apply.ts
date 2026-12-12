import { and, eq, isNull, sql } from "drizzle-orm";

import { db } from "@/db";
import { invitations, payments, type PaymentStatusValue } from "@/db/schema";
import { owned, photoRetentionDays, PRODUCTS, type ProductKey } from "@/domain/pricing";
import { fetchPayment } from "@/payments/mercadopago";

/**
 * Aplica un pago aprobado a la invitación, una sola vez: la base marca la
 * invitación como paga y los extras se suman a la lista.
 */
export async function applyApprovedPayment(paymentId: string) {
  await db.transaction(async (tx) => {
    const [payment] = await tx
      .update(payments)
      .set({ appliedAt: new Date(), updatedAt: new Date() })
      .where(
        and(eq(payments.id, paymentId), eq(payments.status, "approved"), isNull(payments.appliedAt)),
      )
      .returning();
    if (!payment) return;

    const inv = await tx.query.invitations.findFirst({
      where: eq(invitations.id, payment.invitationId),
    });
    if (!inv) return;

    const items = payment.items as ProductKey[];
    const extras = [...new Set([...inv.extras, ...items.filter((i) => i !== "base")])];
    const paidBase =
      Boolean(inv.paidAt) || items.some((i) => i === "base" || PRODUCTS[i]?.includes?.includes("base"));
    const have = owned(paidBase, extras);

    const base = inv.eventDate ?? new Date();
    const photosExpireAt = have.has("fotos")
      ? new Date(base.getTime() + photoRetentionDays(have) * 24 * 60 * 60 * 1000)
      : inv.photosExpireAt;

    await tx
      .update(invitations)
      .set({
        paidAt: paidBase ? (inv.paidAt ?? new Date()) : null,
        extras,
        photosExpireAt,
        updatedAt: sql`now()`,
      })
      .where(eq(invitations.id, inv.id));
  });
}

/** Trae el estado real de MP y lo guarda. Idempotente. */
export async function reconcileMercadoPago(providerPaymentId: string) {
  const snap = await fetchPayment(providerPaymentId);
  if (!snap.externalReference || !/^[0-9a-f-]{36}$/.test(snap.externalReference)) return null;

  const payment = await db.query.payments.findFirst({
    where: eq(payments.id, snap.externalReference),
  });
  if (!payment) return null;

  // Un monto distinto al cobrado no acredita: alguien tocó la preferencia.
  let status: PaymentStatusValue = snap.status;
  if (status === "approved" && (snap.amountCents !== payment.amountCents || snap.currency !== "ARS")) {
    console.error("Pago con monto distinto al esperado", { paymentId: payment.id });
    status = "rejected";
  }

  await db
    .update(payments)
    .set({
      status,
      providerPaymentId: snap.providerPaymentId,
      providerStatus: snap.providerStatus,
      approvedAt: status === "approved" ? (snap.approvedAt ?? new Date()) : null,
      updatedAt: new Date(),
    })
    .where(eq(payments.id, payment.id));

  if (status === "approved") await applyApprovedPayment(payment.id);
  return status;
}
