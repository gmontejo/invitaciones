import type { Metadata } from "next";

import { PhotoBooth } from "@/components/photo-booth";
import { boothState, invitationByPhotoToken } from "@/invitation/photos";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Compartí tus fotos", robots: { index: false, follow: false } };

function Message({ title, text }: { title: string; text: string }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-ink px-6 text-center text-paper">
      <div>
        <h1 className="display text-3xl">{title}</h1>
        <p className="mt-3 text-paper/70">{text}</p>
      </div>
    </main>
  );
}

export default async function BoothPage({ params }: { params: Promise<{ token: string }> }) {
  const inv = await invitationByPhotoToken((await params).token);
  if (!inv) return <Message title="Este QR no funciona" text="Pedile a los anfitriones el código actualizado." />;
  const state = boothState(inv);
  if (state === "sin-extra") return <Message title="Fotos no disponibles" text="Este evento no tiene activadas las fotos en vivo." />;
  if (state === "vencida") return <Message title="Ya cerró" text="Este evento ya no recibe fotos. ¡Gracias por participar!" />;
  return <PhotoBooth token={inv.photoToken} title={inv.title || "el evento"} />;
}
