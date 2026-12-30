import type { Match, Tournament } from "@/src/db/schema";

export const stageLabels: Record<Tournament["currentStage"], string> = {
  setup: "Preparation",
  groups: "Group stage",
  quarterfinals: "Quarterfinals",
  semifinals: "Semifinals",
  final_stage: "Final stage",
  finalized: "Finalized"
};

export const matchStageLabels: Record<Match["stage"], string> = {
  groups: "Group match",
  quarterfinals: "Quarterfinal",
  semifinals: "Semifinal",
  final: "Final",
  third_place: "Third-place match"
};

/** The matches that can be assigned to courts and receive results in each tournament stage. Everything else is locked. */
export const openMatchStages: Record<Tournament["currentStage"], Match["stage"][]> = {
  setup: [],
  groups: ["groups"],
  quarterfinals: [],
  semifinals: ["semifinals"],
  final_stage: ["final", "third_place"],
  finalized: []
};
