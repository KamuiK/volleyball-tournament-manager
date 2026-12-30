"use client";

import { finalizeTournamentAction } from "@/app/organizer/actions";
import { formatPlace, type getPlacements } from "@/src/tournament/placements";
import { StageTransition } from "./stage-transition";

export function Finalize({ rows, blockers }: Pick<ReturnType<typeof getPlacements>, "rows" | "blockers">) {
  const placed = rows.flatMap(({ place, joint, team }) => team ? [{ place, joint, ...team }] : []);
  return <StageTransition
    id="finalize" headingId="placements-heading"
    blockersLabel="Before the tournament can be finalized:" blockers={blockers}
    label="Finalize tournament" pendingLabel="Finalizing…"
    consequence={`Finalize the tournament with ${placed.map((row) => `${row.teamName} in ${formatPlace(row).replace("Joint", "joint")}`).join(", ")}? All results and the third-place setting are locked. The final stage cannot be reopened.`}
    unconfirmedMessage="Could not confirm that the tournament was finalized. Check the connection and reload before trying again."
    action={blockers.length === 0 ? () => finalizeTournamentAction(placed.map(({ place, teamId }) => ({ place, teamId }))) : null}
  />;
}
