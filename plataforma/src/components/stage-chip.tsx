import type { InvitationStage } from "@/domain/invitations";

const STAGES: Record<InvitationStage, [string, string]> = {
  borrador: ["Borrador", "bg-paper-2 text-muted"],
  pagada: ["Paga · sin publicar", "bg-warn-soft text-warn"],
  final: ["Publicada", "bg-ok-soft text-ok"],
};

export function StageChip({ stage }: { stage: InvitationStage }) {
  const [label, cls] = STAGES[stage];
  return <span className={`chip ${cls}`}>{label}</span>;
}
