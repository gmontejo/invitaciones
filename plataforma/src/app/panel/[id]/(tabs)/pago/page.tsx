import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";

import { db } from "@/db";
import { payments } from "@/db/schema";
import { getOwnedInvitation } from "@/domain/invitations";
import { PRODUCTS, type ProductKey } from "@/domain/pricing";
import { reconcileMercadoPago } from "@/payments/apply";
import { mpConfigured } from "@/payments/mercadopago";
import { requireUser } from "@/lib/session";
import { formatPesos } from "@/lib/utils";

/** Vuelta de Mercado Pago. Se concilia acá también, por si el webhook tarda. */
export default async function PaymentReturn({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ p?: string; payment_id?: string; collection_id?: string }>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const user = await requireUser(`/panel/${id}`);
  const inv = await getOwnedInvitation(id, user.id, user.isAdmin);
  if (!inv || !q.p || !/^[0-9a-f-]{36}$/.test(q.p)) notFound();

  const mpId = q.payment_id ?? q.collection_id;
  if (mpId && /^\d+$/.test(mpId) && mpConfigured()) {
    await reconcileMercadoPago(mpId).catch((e) => console.error("Conciliación al volver de MP", e));
  }
  const payment = await db.query.payments.findFirst({
    where: and(eq(payments.id, q.p), eq(payments.invitationId, inv.id)),
  });
  if (!payment) notFound();

  const names = (payment.items as ProductKey[]).map((k) => PRODUCTS[k]?.name ?? k).join(", ");
  const ok = payment.status === "approved";
  const pending = payment.status === "pending";

  return (
    <div className="card max-w-2xl p-8">
      <h2 className="display text-3xl">
        {ok ? "¡Pago acreditado!" : pending ? "Estamos esperando la confirmación" : "El pago no se completó"}
      </h2>
      <p className="mt-3 text-muted">
        {ok
          ? `Se activó: ${names}.`
          : pending
            ? `Mercado Pago todavía no nos confirmó el pago de ${formatPesos(payment.amountCents)}. Cuando se acredite, se activa solo; podés cerrar esta página.`
            : "No se cobró nada. Podés intentar de nuevo con otro medio de pago."}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        {ok ? (
          <Link href={`/panel/${inv.id}`} className="btn btn-accent">Seguir</Link>
        ) : pending ? (
          <Link href={`/panel/${inv.id}/pago?p=${payment.id}`} className="btn btn-primary">Actualizar</Link>
        ) : (
          <Link href={`/panel/${inv.id}/pagar`} className="btn btn-primary">Probar de nuevo</Link>
        )}
      </div>
    </div>
  );
}
