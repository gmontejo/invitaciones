import type { Metadata } from "next";

import { DoorList } from "@/components/door-list";
import { invitationByDoorToken } from "@/invitation/door";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Lista de puerta", robots: { index: false, follow: false } };

export default async function DoorPage({ params }: { params: Promise<{ token: string }> }) {
  const inv = await invitationByDoorToken((await params).token);
  if (!inv) {
    return (
      <main className="grid min-h-dvh place-items-center px-6 text-center">
        <p className="display text-3xl">Esta lista no está disponible.</p>
      </main>
    );
  }
  return <DoorList token={inv.doorToken} title={inv.title || "Lista de puerta"} />;
}
