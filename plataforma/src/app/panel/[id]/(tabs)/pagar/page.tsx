import { notFound } from "next/navigation";

import { CheckoutForm } from "@/components/checkout-form";
import { getOwnedInvitation, productsOf } from "@/domain/invitations";
import { EXTRA_KEYS, isProductKey, PRODUCTS, type ProductKey } from "@/domain/pricing";
import { requireUser } from "@/lib/session";

export default async function PayPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sumar?: string }>;
}) {
  const { id } = await params;
  const { sumar } = await searchParams;
  const user = await requireUser(`/panel/${id}/pagar`);
  const inv = await getOwnedInvitation(id, user.id, user.isAdmin);
  if (!inv) notFound();

  const have = productsOf(inv);
  const keys: ProductKey[] = [...(have.has("base") ? [] : (["base"] as ProductKey[])), ...EXTRA_KEYS, ...(have.has("base") ? [] : (["combo"] as ProductKey[]))];
  const preselect: ProductKey[] = [];
  if (!have.has("base")) preselect.push("base");
  if (isProductKey(sumar) && !have.has(sumar) && !PRODUCTS[sumar].soon) preselect.push(sumar);

  return (
    <div className="max-w-3xl">
      <h2 className="display text-3xl">{have.has("base") ? "Sumá extras" : "Publicá tu invitación"}</h2>
      <p className="mt-2 text-muted">
        {have.has("base")
          ? "Lo que sumes se activa en cuanto se acredita el pago."
          : "Elegí qué querés incluir. Los extras también los podés sumar más adelante."}
      </p>
      <div className="mt-6">
        <CheckoutForm
          id={inv.id}
          items={keys.map((k) => PRODUCTS[k])}
          owned={[...have]}
          preselect={preselect}
        />
      </div>
    </div>
  );
}
