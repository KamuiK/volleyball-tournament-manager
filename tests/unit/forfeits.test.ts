import { beforeEach, describe, expect, it, vi } from "vitest";

const { clearLots, store, withLock } = vi.hoisted(() => ({ clearLots: vi.fn(), store: vi.fn(), withLock: vi.fn() }));
vi.mock("@/src/tournament/match-results", () => ({ storeMatchResult: store }));
vi.mock("@/src/tournament/semifinals", () => ({ clearObsoleteLotOutcomes: clearLots }));
vi.mock("@/src/tournament/setup", () => ({ withLockedTournament: withLock }));

import { saveForfeit } from "@/src/tournament/forfeits";

const tx = {};
const useStage = (currentStage: string) => withLock.mockImplementation((operation) => operation(tx, { id: "tournament", currentStage }));

describe("saving a forfeit", () => {
  beforeEach(() => { vi.resetAllMocks(); store.mockResolvedValue(null); clearLots.mockResolvedValue([]); });

  it.each([["home", 0, 21], ["away", 21, 0]] as const)("awards 21–0, 21–0 against the %s team through the shared result path", async (side, homePoints, awayPoints) => {
    useStage("groups");
    expect((await saveForfeit("match", side, true)).ok).toBe(true);
    const set = { homePoints, awayPoints };
    expect(store).toHaveBeenCalledExactlyOnceWith(tx, { tournamentId: "tournament", matchId: "match", stages: ["groups"], score: [set, set], resultType: "forfeit", replaceExisting: true });
  });

  it("reports lot outcomes that a group forfeit made obsolete, and leaves them alone in knockout stages", async () => {
    clearLots.mockResolvedValue(["Group B"]);
    useStage("groups");
    expect(await saveForfeit("match", "home", false)).toMatchObject({ ok: true, notice: expect.stringContaining("lot outcome for Group B was deleted") });
    expect(clearLots).toHaveBeenCalledExactlyOnceWith(tx, "tournament");
    useStage("final_stage");
    expect(await saveForfeit("match", "home", false)).toEqual({ ok: true, message: "Forfeit saved." });
    expect(store.mock.lastCall?.[1].stages).toEqual(["final", "third_place"]);
    expect(clearLots).toHaveBeenCalledOnce();
  });

  it.each(["setup", "finalized"])("is refused in stage %s", async (currentStage) => {
    useStage(currentStage);
    expect(await saveForfeit("match", "home", true)).toMatchObject({ ok: false, message: expect.stringContaining("only while") });
    expect(store).not.toHaveBeenCalled();
  });

  it("passes on a rejected write without touching lot outcomes", async () => {
    useStage("groups");
    store.mockResolvedValue("Already saved.");
    expect(await saveForfeit("match", "home", false)).toEqual({ ok: false, message: "Already saved." });
    expect(clearLots).not.toHaveBeenCalled();
  });
});
