import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";

import { db } from "@/db";
import { payments } from "@/db/schema";
import { PRODUCTS, type ProductKey } from "@/domain/pricing";
import { applyApprovedPayment } from "@/payments/apply";
import { fakePayments } from "@/payments/mercadopago";
import { requireUser } from "@/lib/session";
import { formatPesos } from "@/lib/utils";

/** Checkout simulado para desarrollo y CI. Con Mercado Pago configurado no existe. */
export default async function FakeCheckout({ params }: { params: Promise<{ id: string }> }) {
  if (!fakePayments()) notFound();
  const { id } = await params;
  const user = await requireUser();
  const payment = await db.query.payments.findFirst({ where: eq(payments.id, id) });
  if (!payment || payment.userId !== user.id) notFound();

  async function approve() {
    "use server";
    if (!fakePayments()) return;
    await db
      .update(payments)
      .set({ status: "approved", approvedAt: new Date(), providerPaymentId: `fake-${id}`, updatedAt: new Date() })
      .where(eq(payments.id, id));
    await applyApprovedPayment(id);
    redirect(`/panel/${payment!.invitationId}/pago?p=${id}`);
  }

  return (
    <main className="mx-auto max-w-md px-5 py-16">
      <div className="card p-8">
        <p className="chip bg-warn-soft text-warn">Pago de prueba</p>
        <h1 className="display mt-4 text-3xl">{formatPesos(payment.amountCents)}</h1>
        <p className="mt-2 text-muted">{(payment.items as ProductKey[]).map((k) => PRODUCTS[k]?.name).join(", ")}</p>
        <form action={approve} className="mt-6">
          <button className="btn btn-accent w-full">Aprobar pago de prueba</button>
        </form>
      </div>
    </main>
  );
}
