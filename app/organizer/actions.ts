"use server";

import { revalidatePath } from "next/cache";
import { requireOrganizer } from "@/src/auth/authorization";
import { assignMatchToCourt, moveMatchToCourt, removeMatchAssignment } from "@/src/tournament/court-assignments";
import { saveForfeit } from "@/src/tournament/forfeits";
import { saveGroupResult } from "@/src/tournament/group-results";
import { finalizeTournament, saveKnockoutResult, setThirdPlaceEnabled, startFinalStage } from "@/src/tournament/knockout";
import type { ConfirmedPlacement } from "@/src/tournament/placements";
import { isResetKind, type ResetKind } from "@/src/tournament/reset-options";
import { resetTournament } from "@/src/tournament/resets";
import { saveLotOutcome, startSemifinals } from "@/src/tournament/semifinals";
import { assignTeam, createCurrentTournament, deleteCourt, deleteTeam, saveCourtName, saveTeamName, startGroupStage, type ActionResult } from "@/src/tournament/setup";

async function save(action: () => Promise<ActionResult>): Promise<ActionResult> {
  try { return await action(); }
  catch { return { ok: false, message: "The change was not saved. Check the current data and try again." }; }
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function validIds(...ids: string[]) { return ids.every((id) => typeof id === "string" && uuidPattern.test(id)); }
async function saveMatchChange(action: () => Promise<ActionResult>): Promise<ActionResult> {
  const result = await save(action);
  if (result.ok) revalidatePath("/organizer/matches");
  return result;
}

export async function createTournamentAction(): Promise<ActionResult> {
  await requireOrganizer();
  return save(createCurrentTournament);
}

export async function createTeamAction(name: string): Promise<ActionResult> { await requireOrganizer(); return save(() => saveTeamName(name)); }
export async function renameTeamAction(teamId: string, name: string): Promise<ActionResult> { await requireOrganizer(); return save(() => saveTeamName(name, teamId)); }
export async function deleteTeamAction(teamId: string): Promise<ActionResult> { await requireOrganizer(); return save(() => deleteTeam(teamId)); }
export async function assignTeamAction(teamId: string, group: string): Promise<ActionResult> { await requireOrganizer(); return save(() => assignTeam(teamId, group)); }
export async function createCourtAction(name: string): Promise<ActionResult> { await requireOrganizer(); return save(() => saveCourtName(name)); }
export async function renameCourtAction(courtId: string, name: string): Promise<ActionResult> { await requireOrganizer(); return save(() => saveCourtName(name, courtId)); }
export async function deleteCourtAction(courtId: string): Promise<ActionResult> { await requireOrganizer(); return save(() => deleteCourt(courtId)); }
export async function startGroupStageAction(confirmed: boolean): Promise<ActionResult> {
  await requireOrganizer();
  if (confirmed !== true) return { ok: false, message: "Confirm that you want to start the group stage." };
  return save(() => startGroupStage());
}

export async function assignMatchToCourtAction(matchId: string, courtId: string): Promise<ActionResult> {
  await requireOrganizer();
  if (!validIds(matchId, courtId)) return { ok: false, message: "Choose a valid match and court." };
  return saveMatchChange(() => assignMatchToCourt(matchId, courtId));
}

export async function moveMatchToCourtAction(matchId: string, courtId: string): Promise<ActionResult> {
  await requireOrganizer();
  if (!validIds(matchId, courtId)) return { ok: false, message: "Choose a valid match and court." };
  return saveMatchChange(() => moveMatchToCourt(matchId, courtId));
}

export async function removeMatchAssignmentAction(matchId: string): Promise<ActionResult> {
  await requireOrganizer();
  if (!validIds(matchId)) return { ok: false, message: "Choose a valid match." };
  return saveMatchChange(() => removeMatchAssignment(matchId));
}

export async function saveGroupResultAction(matchId: string, score: unknown, replaceExisting: boolean): Promise<ActionResult> {
  await requireOrganizer();
  if (!validIds(matchId)) return { ok: false, message: "Choose a valid match." };
  return saveMatchChange(() => saveGroupResult(matchId, score, replaceExisting === true));
}

export async function saveLotOutcomeAction(group: string, orderedTeamIds: string[], replaceExisting: boolean): Promise<ActionResult> {
  await requireOrganizer();
  if (group !== "Group A" && group !== "Group B") return { ok: false, message: "Choose Group A or Group B." };
  if (!Array.isArray(orderedTeamIds) || !validIds(...orderedTeamIds)) return { ok: false, message: "Choose a team for every rank." };
  return saveMatchChange(() => saveLotOutcome(group, orderedTeamIds, replaceExisting === true));
}

/** `confirmedTeamIds` are the qualifiers the organizer confirmed, in pairing order. */
export async function startSemifinalsAction(confirmedTeamIds: string[]): Promise<ActionResult> {
  await requireOrganizer();
  if (!Array.isArray(confirmedTeamIds) || confirmedTeamIds.length !== 4 || !validIds(...confirmedTeamIds)) {
    return { ok: false, message: "Confirm the semifinal pairings before starting the semifinals." };
  }
  return saveMatchChange(() => startSemifinals(confirmedTeamIds));
}

export async function saveKnockoutResultAction(matchId: string, score: unknown, replaceExisting: boolean): Promise<ActionResult> {
  await requireOrganizer();
  if (!validIds(matchId)) return { ok: false, message: "Choose a valid match." };
  return saveMatchChange(() => saveKnockoutResult(matchId, score, replaceExisting === true));
}

/** `confirmedTeamIds` are the finalists the organizer confirmed: winners of semifinals 1 and 2. */
export async function startFinalStageAction(confirmedTeamIds: string[]): Promise<ActionResult> {
  await requireOrganizer();
  if (!Array.isArray(confirmedTeamIds) || confirmedTeamIds.length !== 2 || !validIds(...confirmedTeamIds)) {
    return { ok: false, message: "Confirm the final pairing before starting the final stage." };
  }
  return saveMatchChange(() => startFinalStage(confirmedTeamIds));
}

export async function saveForfeitAction(matchId: string, forfeitingSide: "home" | "away", replaceExisting: boolean): Promise<ActionResult> {
  await requireOrganizer();
  if (!validIds(matchId)) return { ok: false, message: "Choose a valid match." };
  if (forfeitingSide !== "home" && forfeitingSide !== "away") return { ok: false, message: "Choose the team that forfeits." };
  return saveMatchChange(() => saveForfeit(matchId, forfeitingSide, replaceExisting === true));
}

export async function setThirdPlaceAction(enabled: boolean, discardResult: boolean): Promise<ActionResult> {
  await requireOrganizer();
  if (typeof enabled !== "boolean") return { ok: false, message: "Choose whether the third-place match is played." };
  return saveMatchChange(() => setThirdPlaceEnabled(enabled, discardResult === true));
}

/** `confirmed` are the placements the organizer confirmed, best first. */
export async function finalizeTournamentAction(confirmed: ConfirmedPlacement[]): Promise<ActionResult> {
  await requireOrganizer();
  if (!Array.isArray(confirmed) || confirmed.length !== 4 || !confirmed.every((item) => item && Number.isInteger(item.place) && validIds(item.teamId))) {
    return { ok: false, message: "Confirm the placements before finalizing the tournament." };
  }
  return saveMatchChange(() => finalizeTournament(confirmed));
}

/** `tournamentId` is the tournament the organizer saw when confirming. */
export async function resetTournamentAction(kind: ResetKind, tournamentId: string, confirmed: boolean): Promise<ActionResult> {
  await requireOrganizer();
  if (!isResetKind(kind) || !validIds(tournamentId)) return { ok: false, message: "Choose what to reset." };
  if (confirmed !== true) return { ok: false, message: "Confirm the reset. It cannot be undone." };
  const result = await save(() => resetTournament(kind, tournamentId));
  // Every page can show data that no longer exists.
  if (result.ok) revalidatePath("/", "layout");
  return result;
}
