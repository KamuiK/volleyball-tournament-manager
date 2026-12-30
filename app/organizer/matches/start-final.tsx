"use client";

import { startFinalStageAction } from "@/app/organizer/actions";
import type { getFinalStatus } from "@/src/tournament/bracket";
import { StageTransition } from "./stage-transition";

export function StartFinal({ blockers, finalists, thirdPlaceEnabled }: ReturnType<typeof getFinalStatus> & { thirdPlaceEnabled: boolean }) {
  return <StageTransition
    id="final" headingId="final-heading"
    blockersLabel="Before the final stage can start:" blockers={blockers}
    label="Start final stage" pendingLabel="Starting…"
    consequence={finalists ? `Start the final stage with ${finalists[0].teamName} vs ${finalists[1].teamName} in the final? ${thirdPlaceEnabled ? "The semifinal losers play the third-place match. " : ""}Both semifinal results are locked. The semifinals cannot be reopened.` : ""}
    unconfirmedMessage="Could not confirm that the final stage was started. Check the connection and reload before trying again."
    action={finalists && (() => startFinalStageAction(finalists.map((team) => team.teamId)))}
  />;
}
