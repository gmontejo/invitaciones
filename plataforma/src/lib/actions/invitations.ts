"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { db } from "@/db";
import { guestGroups, guestbook, invitations, payments, photos } from "@/db/schema";
import {
  createInvitation,
  getOwnedInvitation,
  isEventType,
} from "@/domain/invitations";
import { parseGroups } from "@/domain/groups";
import { priceCart, PRODUCTS } from "@/domain/pricing";
import { createPreference, fakePayments, mpConfigured } from "@/payments/mercadopago";
import { requireUser } from "@/lib/session";
import { deletePrefix, invitationPrefix } from "@/lib/storage";
import { appUrl, randomToken } from "@/lib/utils";

export type FormState = { error?: string; notice?: string };

async function ownedOrThrow(id: string) {
  const user = await requireUser();
  const inv = await getOwnedInvitation(id, user.id, user.isAdmin);
  if (!inv) throw new Error("No encontramos la invitación.");
  return { user, inv };
}

/* ------------------------------------------------------------------ *
 * Crear
 * ------------------------------------------------------------------ */

const createSchema = z.object({
  tipo: z.string().refine(isEventType, { error: "Elegí el tipo de evento" }),
  n1: z.string().trim().min(1, { error: "Escribí el nombre" }).max(30),
  n2: z.string().trim().max(30).optional(),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Elegí la fecha" }),
});

export async function createInvitationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/panel/nueva");
  const parsed = createSchema.safeParse({
    tipo: formData.get("tipo"),
    n1: formData.get("n1"),
    n2: formData.get("n2") ?? undefined,
    fecha: formData.get("fecha"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisá los datos." };
  const { tipo, n1, n2, fecha } = parsed.data;
  if (!isEventType(tipo)) return { error: "Elegí el tipo de evento" };
  if (tipo === "casamiento" && !n2) return { error: "Escribí los dos nombres" };

  const hora = { casamiento: "20:00", cumple: "21:00", quince: "21:30", bautismo: "11:30" }[tipo];
  const data: Record<string, unknown> = { n1, fecha: `${fecha}T${hora}` };
  if (tipo === "casamiento") {
    data.n2 = n2;
    data.firma = `${n1} y ${n2}`;
  }
  const inv = await createInvitation(user.id, tipo, data);
  redirect(`/panel/${inv.id}/editar`);
}

/* ------------------------------------------------------------------ *
 * Publicar
 * ------------------------------------------------------------------ */

export async function finalizeAction(formData: FormData) {
  const { inv } = await ownedOrThrow(String(formData.get("id")));
  if (!inv.paidAt) redirect(`/panel/${inv.id}/pagar`);
  await db
    .update(invitations)
    .set({ finalizedAt: formData.get("undo") ? null : new Date(), updatedAt: new Date() })
    .where(eq(invitations.id, inv.id));
  revalidatePath(`/panel/${inv.id}`);
  redirect(`/panel/${inv.id}${formData.get("undo") ? "" : "?publicada=1"}`);
}

export async function deleteInvitationAction(formData: FormData) {
  const { inv } = await ownedOrThrow(String(formData.get("id")));
  if (inv.paidAt) throw new Error("Una invitación paga no se borra desde acá.");
  await db.delete(invitations).where(eq(invitations.id, inv.id));
  await deletePrefix(invitationPrefix(inv.id)).catch(() => {});
  redirect("/panel");
}

/* ------------------------------------------------------------------ *
 * Invitados
 * ------------------------------------------------------------------ */

export async function addGroupsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { inv } = await ownedOrThrow(String(formData.get("id")));
  const groups = parseGroups(String(formData.get("lista") ?? ""));
  if (groups.length === 0) return { error: "Escribí al menos un grupo: «Familia Pérez; 4; Jorge, Ana»." };
  await db.insert(guestGroups).values(
    groups.map((g) => ({ ...g, invitationId: inv.id, token: randomToken(10) })),
  );
  revalidatePath(`/panel/${inv.id}/invitados`);
  return { notice: groups.length === 1 ? "Agregamos 1 grupo." : `Agregamos ${groups.length} grupos.` };
}

export async function updateGroupAction(formData: FormData) {
  const { inv } = await ownedOrThrow(String(formData.get("id")));
  const groupId = String(formData.get("groupId"));
  const seats = Math.max(1, Math.min(20, Number(formData.get("seats")) || 1));
  await db
    .update(guestGroups)
    .set({
      name: String(formData.get("name") ?? "").trim().slice(0, 60) || "Sin nombre",
      seats,
      members: String(formData.get("members") ?? "").trim().slice(0, 400),
      tableName: String(formData.get("tableName") ?? "").trim().slice(0, 40),
    })
    .where(and(eq(guestGroups.id, groupId), eq(guestGroups.invitationId, inv.id)));
  revalidatePath(`/panel/${inv.id}/invitados`);
}

export async function deleteGroupAction(formData: FormData) {
  const { inv } = await ownedOrThrow(String(formData.get("id")));
  await db
    .delete(guestGroups)
    .where(and(eq(guestGroups.id, String(formData.get("groupId"))), eq(guestGroups.invitationId, inv.id)));
  revalidatePath(`/panel/${inv.id}/invitados`);
}

export async function toggleGuestbookAction(formData: FormData) {
  const { inv } = await ownedOrThrow(String(formData.get("id")));
  await db
    .update(guestbook)
    .set({ hidden: formData.get("hidden") === "1" })
    .where(and(eq(guestbook.id, String(formData.get("entryId"))), eq(guestbook.invitationId, inv.id)));
  revalidatePath(`/panel/${inv.id}/invitados`);
}

/* ------------------------------------------------------------------ *
 * Fotos de los invitados
 * ------------------------------------------------------------------ */

export async function togglePhotoAction(formData: FormData) {
  const { inv } = await ownedOrThrow(String(formData.get("id")));
  await db
    .update(photos)
    .set({ hidden: formData.get("hidden") === "1" })
    .where(and(eq(photos.id, String(formData.get("photoId"))), eq(photos.invitationId, inv.id)));
  revalidatePath(`/panel/${inv.id}/fotos`);
}

export async function rotateWallTokenAction(formData: FormData) {
  const { inv } = await ownedOrThrow(String(formData.get("id")));
  const which = formData.get("which");
  const field =
    which === "wall"
      ? { wallToken: randomToken(18) }
      : which === "door"
        ? { doorToken: randomToken(18) }
        : { photoToken: randomToken(18) };
  await db.update(invitations).set(field).where(eq(invitations.id, inv.id));
  revalidatePath(`/panel/${inv.id}/fotos`);
  revalidatePath(`/panel/${inv.id}/invitados`);
}

/* ------------------------------------------------------------------ *
 * Pagos
 * ------------------------------------------------------------------ */

export async function checkoutAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, inv } = await ownedOrThrow(String(formData.get("id")));
  const cart = priceCart(formData.getAll("items").map(String), Boolean(inv.paidAt), inv.extras);
  if (!cart.ok) return { error: cart.error };

  const provider = mpConfigured() ? "mercadopago" : fakePayments() ? "fake" : null;
  if (!provider) return { error: "Los pagos todavía no están habilitados. Probá en un rato." };

  const [payment] = await db
    .insert(payments)
    .values({
      invitationId: inv.id,
      userId: user.id,
      items: cart.items,
      amountCents: cart.totalCents,
      provider,
    })
    .returning();

  if (provider === "fake") redirect(`/pago-prueba/${payment!.id}`);

  const title =
    cart.items.length === 1
      ? PRODUCTS[cart.items[0]!].name
      : `Invitación web: ${cart.items.map((i) => PRODUCTS[i].name).join(" + ")}`;
  let redirectUrl: string;
  try {
    const pref = await createPreference({
      paymentId: payment!.id,
      title: title.slice(0, 250),
      amountCents: cart.totalCents,
      payerEmail: user.email,
      returnUrl: appUrl(`/panel/${inv.id}/pago?p=${payment!.id}`),
      webhookUrl: appUrl("/api/webhooks/mercadopago"),
    });
    await db
      .update(payments)
      .set({ providerReference: pref.providerReference })
      .where(eq(payments.id, payment!.id));
    redirectUrl = pref.redirectUrl;
  } catch (error) {
    console.error("No se pudo crear la preferencia de MP", error);
    return { error: "Mercado Pago no respondió. Probá de nuevo en un rato." };
  }
  redirect(redirectUrl);
}
