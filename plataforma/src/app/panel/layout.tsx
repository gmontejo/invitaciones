import { PanelHeader } from "@/components/panel-header";
import { requireUser } from "@/lib/session";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/panel");
  return (
    <>
      <PanelHeader user={user} />
      {children}
    </>
  );
}
