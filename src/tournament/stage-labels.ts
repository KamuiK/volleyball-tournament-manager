import type { Tournament } from "@/src/db/schema";

export const stageLabels: Record<Tournament["currentStage"], string> = {
  setup: "Preparation",
  groups: "Group stage",
  quarterfinals: "Quarterfinals",
  semifinals: "Semifinals",
  final_stage: "Final stage",
  finalized: "Finalized"
};
