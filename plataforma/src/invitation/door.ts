import { eq } from "drizzle-orm";

import { db } from "@/db";
import { invitations, type Invitation } from "@/db/schema";
import { hasProduct } from "@/domain/invitations";

export async function invitationByDoorToken(token: string): Promise<Invitation | null> {
  if (!/^[a-z0-9]{10,40}$/.test(token)) return null;
  const inv = (await db.query.invitations.findFirst({ where: eq(invitations.doorToken, token) })) ?? null;
  return inv && hasProduct(inv, "checkin") ? inv : null;
}
