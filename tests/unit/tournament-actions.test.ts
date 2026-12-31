import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/src/auth/authorization", () => ({ requireOrganizer: vi.fn() }));
vi.mock("@/src/tournament/court-assignments", () => ({ assignMatchToCourt: vi.fn(), moveMatchToCourt: vi.fn(), removeMatchAssignment: vi.fn() }));
vi.mock("@/src/tournament/forfeits", () => ({ saveForfeit: vi.fn() }));
vi.mock("@/src/tournament/group-results", () => ({ saveGroupResult: vi.fn() }));
vi.mock("@/src/tournament/knockout", () => ({ finalizeTournament: vi.fn(), saveKnockoutResult: vi.fn(), setThirdPlaceEnabled: vi.fn(), startFinalStage: vi.fn() }));
vi.mock("@/src/tournament/resets", () => ({ resetTournament: vi.fn() }));
vi.mock("@/src/tournament/semifinals", () => ({ saveLotOutcome: vi.fn(), startSemifinals: vi.fn() }));
vi.mock("@/src/tournament/setup", () => ({
  createCurrentTournament: vi.fn(), saveTeamName: vi.fn(), deleteTeam: vi.fn(), assignTeam: vi.fn(), saveCourtName: vi.fn(), deleteCourt: vi.fn(), startGroupStage: vi.fn()
}));

import { requireOrganizer } from "@/src/auth/authorization";
import { revalidatePath } from "next/cache";
import * as courtAssignments from "@/src/tournament/court-assignments";
import { saveForfeit } from "@/src/tournament/forfeits";
import { saveGroupResult } from "@/src/tournament/group-results";
import { finalizeTournament, saveKnockoutResult, setThirdPlaceEnabled, startFinalStage } from "@/src/tournament/knockout";
import { resetTournament } from "@/src/tournament/resets";
import { saveLotOutcome, startSemifinals } from "@/src/tournament/semifinals";
import * as setup from "@/src/tournament/setup";
import { assignMatchToCourtAction, assignTeamAction, createCourtAction, createTeamAction, createTournamentAction, deleteCourtAction, deleteTeamAction, finalizeTournamentAction, moveMatchToCourtAction, removeMatchAssignmentAction, renameCourtAction, renameTeamAction, resetTournamentAction, saveForfeitAction, saveGroupResultAction, saveKnockoutResultAction, saveLotOutcomeAction, setThirdPlaceAction, startFinalStageAction, startGroupStageAction, startSemifinalsAction } from "@/app/organizer/actions";

describe("protected organizer setup actions", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it("calls requireOrganizer before each protected operation", async () => {
    vi.mocked(setup.saveTeamName).mockResolvedValue({ ok: true });
    vi.mocked(setup.deleteTeam).mockResolvedValue({ ok: true });
    vi.mocked(setup.assignTeam).mockResolvedValue({ ok: true });
    vi.mocked(setup.saveCourtName).mockResolvedValue({ ok: true });
    vi.mocked(setup.deleteCourt).mockResolvedValue({ ok: true });
    vi.mocked(setup.startGroupStage).mockResolvedValue({ ok: true });
    vi.mocked(setup.createCurrentTournament).mockResolvedValue({ ok: true });
    await createTournamentAction();
    await createTeamAction("A"); await renameTeamAction("t", "A"); await deleteTeamAction("t"); await assignTeamAction("t", "Group A");
    await createCourtAction("Court"); await renameCourtAction("c", "Court"); await deleteCourtAction("c"); await startGroupStageAction(true);
    expect(requireOrganizer).toHaveBeenCalledTimes(9);
    expect(setup.createCurrentTournament).toHaveBeenCalledOnce();
    expect(setup.startGroupStage).toHaveBeenCalledOnce();
  });
  it("does not start without explicit confirmation", async () => {
    const result = await startGroupStageAction(false);
    expect(result).toMatchObject({ ok: false, message: "Confirm that you want to start the group stage." });
    expect(setup.startGroupStage).not.toHaveBeenCalled();
  });

  it("does not create a tournament when organizer authorization redirects", async () => {
    vi.mocked(requireOrganizer).mockRejectedValueOnce(new Error("redirect:/login?error=AccessDenied"));
    await expect(createTournamentAction()).rejects.toThrow("redirect:/login?error=AccessDenied");
    expect(setup.createCurrentTournament).not.toHaveBeenCalled();
  });

  it("authorizes assignment actions, validates UUIDs, and revalidates after successful writes", async () => {
    vi.mocked(courtAssignments.assignMatchToCourt).mockResolvedValue({ ok: true });
    vi.mocked(courtAssignments.moveMatchToCourt).mockResolvedValue({ ok: true });
    vi.mocked(courtAssignments.removeMatchAssignment).mockResolvedValue({ ok: true });
    const matchId = "9f4baf18-c03b-44cd-a375-821bdd01e818";
    const courtId = "7d63ea62-31cb-4b6a-9f7d-e99b6f59318b";

    expect(await assignMatchToCourtAction("invalid", courtId)).toMatchObject({ ok: false, message: "Choose a valid match and court." });
    expect(requireOrganizer).toHaveBeenCalledOnce();
    expect(courtAssignments.assignMatchToCourt).not.toHaveBeenCalled();

    vi.mocked(requireOrganizer).mockClear();
    expect(await assignMatchToCourtAction(matchId, courtId)).toEqual({ ok: true });
    expect(await moveMatchToCourtAction(matchId, courtId)).toEqual({ ok: true });
    expect(await removeMatchAssignmentAction(matchId)).toEqual({ ok: true });
    expect(requireOrganizer).toHaveBeenCalledTimes(3);
    expect(revalidatePath).toHaveBeenCalledTimes(3);
    expect(revalidatePath).toHaveBeenCalledWith("/organizer/matches");
  });

  it("does not run protected assignment mutations when authorization redirects", async () => {
    vi.mocked(requireOrganizer).mockRejectedValueOnce(new Error("redirect:/login?error=AccessDenied"));
    await expect(assignMatchToCourtAction("9f4baf18-c03b-44cd-a375-821bdd01e818", "7d63ea62-31cb-4b6a-9f7d-e99b6f59318b")).rejects.toThrow("AccessDenied");
    expect(courtAssignments.assignMatchToCourt).not.toHaveBeenCalled();
  });

  it("authorizes result saving, validates the match ID, and revalidates only after success", async () => {
    const matchId = "9f4baf18-c03b-44cd-a375-821bdd01e818";
    const score = [{ homePoints: 21, awayPoints: 15 }, { homePoints: 21, awayPoints: 20 }];
    vi.mocked(requireOrganizer).mockRejectedValueOnce(new Error("redirect:/login?error=AccessDenied"));
    await expect(saveGroupResultAction(matchId, score, false)).rejects.toThrow("AccessDenied");
    expect(await saveGroupResultAction("invalid", score, false)).toMatchObject({ ok: false });
    expect(saveGroupResult).not.toHaveBeenCalled();

    vi.mocked(saveGroupResult).mockResolvedValueOnce({ ok: false, message: "No" });
    expect(await saveGroupResultAction(matchId, score, false)).toMatchObject({ ok: false });
    expect(revalidatePath).not.toHaveBeenCalled();
    vi.mocked(saveGroupResult).mockResolvedValueOnce({ ok: true });
    expect(await saveGroupResultAction(matchId, score, true)).toEqual({ ok: true });
    expect(saveGroupResult).toHaveBeenLastCalledWith(matchId, score, true);
    expect(revalidatePath).toHaveBeenCalledWith("/organizer/matches");
  });

  it("authorizes lot outcomes and the semifinal start, and validates their input", async () => {
    const ids = ["9f4baf18-c03b-44cd-a375-821bdd01e818", "7d63ea62-31cb-4b6a-9f7d-e99b6f59318b", "0a1f6f0e-93a5-4b7e-8c53-6e1c1f4f7a01", "0a1f6f0e-93a5-4b7e-8c53-6e1c1f4f7a02"];
    vi.mocked(requireOrganizer).mockRejectedValueOnce(new Error("redirect:/login?error=AccessDenied"));
    await expect(saveLotOutcomeAction("Group A", ids, false)).rejects.toThrow("AccessDenied");
    vi.mocked(requireOrganizer).mockRejectedValueOnce(new Error("redirect:/login?error=AccessDenied"));
    await expect(startSemifinalsAction(ids)).rejects.toThrow("AccessDenied");
    expect(await saveLotOutcomeAction("Group C", ids, false)).toMatchObject({ ok: false });
    expect(await saveLotOutcomeAction("Group A", ["", ids[0]!], false)).toMatchObject({ ok: false });
    expect(await saveLotOutcomeAction("Group A", null as never, false)).toMatchObject({ ok: false });
    expect(await startSemifinalsAction(ids.slice(0, 3))).toMatchObject({ ok: false });
    expect(await startSemifinalsAction(undefined as never)).toMatchObject({ ok: false });
    expect(saveLotOutcome).not.toHaveBeenCalled();
    expect(startSemifinals).not.toHaveBeenCalled();

    vi.mocked(saveLotOutcome).mockResolvedValue({ ok: true });
    vi.mocked(startSemifinals).mockResolvedValue({ ok: true });
    expect(await saveLotOutcomeAction("Group B", ids, true)).toEqual({ ok: true });
    expect(await startSemifinalsAction(ids)).toEqual({ ok: true });
    expect(saveLotOutcome).toHaveBeenCalledWith("Group B", ids, true);
    expect(startSemifinals).toHaveBeenCalledWith(ids);
    expect(revalidatePath).toHaveBeenCalledTimes(2);
  });

  it("authorizes knockout results and the final start, and validates their input", async () => {
    const ids = ["9f4baf18-c03b-44cd-a375-821bdd01e818", "7d63ea62-31cb-4b6a-9f7d-e99b6f59318b"];
    vi.mocked(requireOrganizer).mockRejectedValueOnce(new Error("redirect:/login?error=AccessDenied"));
    await expect(saveKnockoutResultAction(ids[0]!, [], false)).rejects.toThrow("AccessDenied");
    vi.mocked(requireOrganizer).mockRejectedValueOnce(new Error("redirect:/login?error=AccessDenied"));
    await expect(startFinalStageAction(ids)).rejects.toThrow("AccessDenied");
    expect(await saveKnockoutResultAction("invalid", [], false)).toMatchObject({ ok: false });
    expect(await startFinalStageAction(ids.slice(0, 1))).toMatchObject({ ok: false });
    expect(await startFinalStageAction(["invalid", ids[0]!])).toMatchObject({ ok: false });
    expect(await startFinalStageAction(undefined as never)).toMatchObject({ ok: false });
    expect(saveKnockoutResult).not.toHaveBeenCalled();
    expect(startFinalStage).not.toHaveBeenCalled();

    vi.mocked(saveKnockoutResult).mockResolvedValue({ ok: true });
    vi.mocked(startFinalStage).mockResolvedValue({ ok: true });
    expect(await saveKnockoutResultAction(ids[0]!, [], "yes" as never)).toEqual({ ok: true });
    expect(await startFinalStageAction(ids)).toEqual({ ok: true });
    expect(saveKnockoutResult).toHaveBeenCalledWith(ids[0], [], false);
    expect(startFinalStage).toHaveBeenCalledWith(ids);
  });

  it("authorizes forfeits, the third-place setting, and finalizing, and validates their input", async () => {
    const id = "9f4baf18-c03b-44cd-a375-821bdd01e818";
    const placements = [1, 2, 3, 3].map((place) => ({ place, teamId: id }));
    for (const action of [() => saveForfeitAction(id, "home", false), () => setThirdPlaceAction(true, false), () => finalizeTournamentAction(placements)]) {
      vi.mocked(requireOrganizer).mockRejectedValueOnce(new Error("redirect:/login?error=AccessDenied"));
      await expect(action()).rejects.toThrow("AccessDenied");
    }
    expect(await saveForfeitAction("invalid", "home", false)).toMatchObject({ ok: false });
    expect(await saveForfeitAction(id, "both" as never, false)).toMatchObject({ ok: false });
    expect(await setThirdPlaceAction("yes" as never, false)).toMatchObject({ ok: false });
    expect(await finalizeTournamentAction(undefined as never)).toMatchObject({ ok: false });
    expect(await finalizeTournamentAction(placements.slice(1))).toMatchObject({ ok: false });
    expect(await finalizeTournamentAction([...placements.slice(1), null as never])).toMatchObject({ ok: false });
    for (const write of [saveForfeit, setThirdPlaceEnabled, finalizeTournament]) expect(write).not.toHaveBeenCalled();

    for (const write of [saveForfeit, setThirdPlaceEnabled, finalizeTournament]) vi.mocked(write).mockResolvedValue({ ok: true });
    await saveForfeitAction(id, "away", "yes" as never);
    await setThirdPlaceAction(false, "yes" as never);
    await finalizeTournamentAction(placements);
    expect(saveForfeit).toHaveBeenCalledWith(id, "away", false);
    expect(setThirdPlaceEnabled).toHaveBeenCalledWith(false, false);
    expect(finalizeTournament).toHaveBeenCalledWith(placements);
    expect(revalidatePath).toHaveBeenCalledTimes(3);
  });

  it("authorizes resets, requires a known kind and a confirmation, and refreshes every page only after success", async () => {
    const id = "9f4baf18-c03b-44cd-a375-821bdd01e818";
    vi.mocked(requireOrganizer).mockRejectedValueOnce(new Error("redirect:/login?error=AccessDenied"));
    await expect(resetTournamentAction("everything", id, true)).rejects.toThrow("AccessDenied");
    expect(await resetTournamentAction("courts" as never, id, true)).toMatchObject({ ok: false });
    expect(await resetTournamentAction("results", "invalid", true)).toMatchObject({ ok: false });
    expect(await resetTournamentAction("results", id, false)).toMatchObject({ ok: false, message: expect.stringContaining("cannot be undone") });
    expect(await resetTournamentAction("results", id, "yes" as never)).toMatchObject({ ok: false });
    expect(resetTournament).not.toHaveBeenCalled();

    vi.mocked(resetTournament).mockRejectedValueOnce(new Error("connection lost"));
    expect(await resetTournamentAction("results", id, true)).toMatchObject({ ok: false });
    expect(revalidatePath).not.toHaveBeenCalled();
    vi.mocked(resetTournament).mockResolvedValue({ ok: true });
    for (const kind of ["results", "groups", "teams", "everything"] as const) {
      expect(await resetTournamentAction(kind, id, true)).toEqual({ ok: true });
      expect(resetTournament).toHaveBeenLastCalledWith(kind, id);
    }
    expect(revalidatePath).toHaveBeenCalledTimes(4);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });
});
