import type { Metadata } from "next";
import QRCode from "qrcode";

import { PhotoWall } from "@/components/photo-wall";
import { boothState, invitationByWallToken } from "@/invitation/photos";
import { appUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pantalla de fotos", robots: { index: false, follow: false } };

export default async function WallPage({ params }: { params: Promise<{ token: string }> }) {
  const inv = await invitationByWallToken((await params).token);
  if (!inv || boothState(inv) === "sin-extra") {
    return (
      <main className="grid min-h-dvh place-items-center bg-black text-center text-white">
        <p className="display text-3xl">Esta pantalla no está disponible.</p>
      </main>
    );
  }
  const qr = await QRCode.toString(appUrl(`/f/${inv.photoToken}`), {
    type: "svg",
    margin: 1,
    color: { dark: "#111111", light: "#ffffff" },
  });
  return <PhotoWall token={inv.wallToken} title={inv.title || "Nuestro evento"} qrSvg={qr} />;
}
