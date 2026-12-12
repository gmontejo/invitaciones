import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { guestGroups, invitations, type Invitation } from "@/db/schema";
import { isValidSlug } from "@/domain/slug";

export async function invitationBySlug(slug: string): Promise<Invitation | null> {
  if (!isValidSlug(slug)) return null;
  return (await db.query.invitations.findFirst({ where: eq(invitations.slug, slug) })) ?? null;
}

/** Los invitados la pueden abrir: está paga y marcada como final. */
export function isLive(inv: Pick<Invitation, "paidAt" | "finalizedAt">) {
  return Boolean(inv.paidAt && inv.finalizedAt);
}

export async function groupByToken(invitationId: string, token: string | null) {
  if (!token || !/^[a-z0-9]{6,40}$/.test(token)) return null;
  return (
    (await db.query.guestGroups.findFirst({
      where: and(eq(guestGroups.invitationId, invitationId), eq(guestGroups.token, token)),
    })) ?? null
  );
}
