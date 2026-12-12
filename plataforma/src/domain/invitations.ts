import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { EVENT_TYPES, invitations, type EventType, type Invitation } from "@/db/schema";
import { slugBase, withSuffix } from "@/domain/slug";
import { owned, type ProductKey } from "@/domain/pricing";
import { presignDownload } from "@/lib/storage";
import { randomToken } from "@/lib/utils";

export const TIPO_LABEL: Record<EventType, string> = {
  casamiento: "Casamiento",
  cumple: "Cumpleaños",
  quince: "Quince",
  bautismo: "Bautismo",
};

export function isEventType(value: unknown): value is EventType {
  return typeof value === "string" && (EVENT_TYPES as readonly string[]).includes(value);
}

/** Título para listar: "Sofía y Martín", "Cumple de Lucas". */
export function titleFrom(tipo: EventType, data: Record<string, unknown>) {
  const s = (k: string) => String(data[k] ?? "").trim();
  if (tipo === "casamiento") return [s("n1"), s("n2")].filter(Boolean).join(" y ");
  if (tipo === "cumple") return s("n1") ? `Cumple de ${s("n1")}` : "";
  if (tipo === "quince") return s("n1") ? `Los XV de ${s("n1")}` : "";
  return s("n1") ? `Bautismo de ${s("n1")}` : "";
}

/** La plantilla guarda la fecha como "2027-03-20T21:00". */
export function dateFrom(data: Record<string, unknown>): Date | null {
  const raw = String(data.fecha ?? "");
  if (!/^\d{4}-\d{2}-\d{2}/.test(raw)) return null;
  // Hora de Argentina (UTC-3, sin horario de verano).
  const d = new Date(`${raw.length === 10 ? `${raw}T21:00` : raw.slice(0, 16)}:00-03:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

async function uniqueSlug(base: string) {
  for (let i = 0; i < 6; i++) {
    const slug = withSuffix(base, randomToken(4));
    const taken = await db.query.invitations.findFirst({
      where: eq(invitations.slug, slug),
      columns: { id: true },
    });
    if (!taken) return slug;
  }
  return withSuffix(base, randomToken(8));
}

export async function createInvitation(
  ownerId: string,
  tipo: EventType,
  data: Record<string, unknown>,
) {
  const title = titleFrom(tipo, data);
  const slug = await uniqueSlug(slugBase(title || tipo));
  const [row] = await db
    .insert(invitations)
    .values({
      ownerId,
      tipo,
      data,
      title,
      eventDate: dateFrom(data),
      slug,
      photoToken: randomToken(18),
      wallToken: randomToken(18),
      doorToken: randomToken(18),
    })
    .returning();
  return row!;
}

/** La invitación, solo si es de este usuario (o es admin). */
export async function getOwnedInvitation(id: string, userId: string, isAdmin = false) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const row = await db.query.invitations.findFirst({
    where: isAdmin ? eq(invitations.id, id) : and(eq(invitations.id, id), eq(invitations.ownerId, userId)),
  });
  return row ?? null;
}

export function productsOf(inv: Pick<Invitation, "paidAt" | "extras">): Set<ProductKey> {
  return owned(Boolean(inv.paidAt), inv.extras);
}

export function hasProduct(inv: Pick<Invitation, "paidAt" | "extras">, key: ProductKey) {
  return productsOf(inv).has(key);
}

export type InvitationStage = "borrador" | "pagada" | "final";

export function stageOf(inv: Pick<Invitation, "paidAt" | "finalizedAt">): InvitationStage {
  if (!inv.paidAt) return "borrador";
  return inv.finalizedAt ? "final" : "pagada";
}

/** URLs firmadas de las fotos y la música del builder. */
export async function mediaUrls(inv: Pick<Invitation, "media">) {
  const out: Record<string, { url: string; name?: string }> = {};
  for (const [slot, item] of Object.entries(inv.media ?? {})) {
    if (!item?.key) continue;
    out[slot] = { url: await presignDownload(item.key, 12 * 60 * 60), name: item.name };
  }
  return out;
}
