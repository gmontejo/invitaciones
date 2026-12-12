import { eq } from "drizzle-orm";

import { db } from "@/db";
import { invitations, type Invitation } from "@/db/schema";
import { hasProduct } from "@/domain/invitations";

const TOKEN = /^[a-z0-9]{10,40}$/;

/** Tope por invitación, para que nadie llene el bucket con un script. */
export const MAX_PHOTOS = 4000;
export const MAX_PHOTO_BYTES = 9 * 1024 * 1024;
export const MAX_THUMB_BYTES = 600 * 1024;

export async function invitationByPhotoToken(token: string): Promise<Invitation | null> {
  if (!TOKEN.test(token)) return null;
  return (await db.query.invitations.findFirst({ where: eq(invitations.photoToken, token) })) ?? null;
}

export async function invitationByWallToken(token: string): Promise<Invitation | null> {
  if (!TOKEN.test(token)) return null;
  return (await db.query.invitations.findFirst({ where: eq(invitations.wallToken, token) })) ?? null;
}

export type BoothState = "open" | "sin-extra" | "vencida";

/** Si los invitados pueden subir fotos a esta invitación. */
export function boothState(inv: Pick<Invitation, "paidAt" | "extras" | "photosExpireAt">, now = new Date()): BoothState {
  if (!hasProduct(inv, "fotos")) return "sin-extra";
  if (inv.photosExpireAt && inv.photosExpireAt.getTime() < now.getTime()) return "vencida";
  return "open";
}
