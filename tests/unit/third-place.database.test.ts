import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { neon, neonConfig } from "@neondatabase/serverless";
import { isConfirmedDevelopmentNeonTarget } from "@/tests/support/development-neon-target.mjs";

const databaseUrl = process.env.DATABASE_URL;
const confirmedDevelopmentDatabase = Boolean(databaseUrl && isConfirmedDevelopmentNeonTarget(process.env));
let closePool: (() => Promise<void>) | undefined;

describe.skipIf(!confirmedDevelopmentDatabase)("WP-10 third place, forfeits, and placements on confirmed development Neon branch", () => {
  it("creates, forfeits, discards, and recreates the third-place match, then finalizes once and locks everything", async () => {
    neonConfig.disableWarningInBrowsers = true;
    const query = neon(databaseUrl!);
    const [existingCurrent] = await query`select id from tournaments where is_current = true limit 1`;
    if (existingCurrent) throw new Error("A current tournament exists on the confirmed development branch; WP-10 database checks made no changes.");

    const { closeDatabasePoolForTests } = await import("@/src/db");
    const { assignMatchToCourt } = await import("@/src/tournament/court-assignments");
    const { saveForfeit } = await import("@/src/tournament/forfeits");
    const { finalizeTournament, loadKnockout, loadPublicBracket, saveKnockoutResult, setThirdPlaceEnabled, startFinalStage } = await import("@/src/tournament/knockout");
    const { loadUpcomingGames } = await import("@/src/tournament/upcoming-games");
    closePool = closeDatabasePoolForTests;

    const name = `WP10 isolated ${randomUUID()}`;
    const [tournamentId, a1, b2, b1, a2, court, sf1, sf2] = Array.from({ length: 8 }, () => randomUUID()) as [string, string, string, string, string, string, string, string];
    const score = (...sets: [number, number][]) => sets.map(([homePoints, awayPoints]) => ({ homePoints, awayPoints }));
    const thirdPlaceRows = () => query`select id, home_team_id, away_team_id, result_type, winner_team_id from matches where tournament_id = ${tournamentId} and stage = 'third_place'`;
    let fixtureCreated = false;
    try {
      await query`insert into tournaments (id, name, current_stage, is_current) values (${tournamentId}, ${name}, 'semifinals', true)`;
      fixtureCreated = true;
      await query`insert into teams (id, tournament_id, name) values (${a1}, ${tournamentId}, 'WP10 A1'), (${b2}, ${tournamentId}, 'WP10 B2'), (${b1}, ${tournamentId}, 'WP10 B1'), (${a2}, ${tournamentId}, 'WP10 A2')`;
      await query`insert into courts (id, tournament_id, name) values (${court}, ${tournamentId}, 'WP10 Court')`;
      await query`insert into matches (id, tournament_id, stage, sequence, home_team_id, away_team_id) values
        (${sf1}, ${tournamentId}, 'semifinals', 1, ${a1}, ${b2}), (${sf2}, ${tournamentId}, 'semifinals', 2, ${b1}, ${a2})`;

      // A forfeit releases the court and can be corrected while the stage is open.
      expect((await setThirdPlaceEnabled(true, false)).ok).toBe(true);
      expect(await thirdPlaceRows()).toEqual([]);
      expect((await assignMatchToCourt(sf1, court)).ok).toBe(true);
      expect((await saveForfeit(sf1, "home", false)).ok).toBe(true);
      expect((await loadUpcomingGames())?.games).toEqual([]);
      expect(await saveForfeit(sf1, "away", false)).toMatchObject({ ok: false, message: expect.stringContaining("already has a saved result") });
      expect((await saveForfeit(sf1, "away", true)).ok).toBe(true);
      expect((await loadKnockout())?.semifinals[0]).toMatchObject({ resultType: "forfeit", sets: score([21, 0], [21, 0]), assignment: { active: false } });
      expect((await saveKnockoutResult(sf1, score([21, 15], [21, 19]), true)).ok).toBe(true);
      expect((await saveKnockoutResult(sf2, score([21, 14], [22, 20]), false)).ok).toBe(true);

      // Both semifinals exist, so the enabled match is created with the final.
      expect((await startFinalStage([a1, b1])).ok).toBe(true);
      const [created] = await thirdPlaceRows();
      expect(created).toMatchObject({ home_team_id: b2, away_team_id: a2, result_type: "unplayed" });
      const thirdPlaceId = created!.id as string;
      expect((await assignMatchToCourt(thirdPlaceId, court)).ok).toBe(true);
      expect((await loadUpcomingGames())?.games).toMatchObject([{ group: "Third-place match", courtName: "WP10 Court" }]);
      const finalId = (await loadKnockout())!.final!.id;
      expect(await assignMatchToCourt(finalId, court)).toMatchObject({ ok: false });

      // Disabling an unplayed match frees its court; discarding a result needs confirmation.
      expect((await setThirdPlaceEnabled(false, false)).ok).toBe(true);
      expect((await assignMatchToCourt(finalId, court)).ok).toBe(true);
      const race = await Promise.all([setThirdPlaceEnabled(true, false), setThirdPlaceEnabled(true, false)]);
      expect(race.every((result) => result.ok)).toBe(true);
      const recreated = await thirdPlaceRows();
      expect(recreated).toHaveLength(1);
      expect((await saveForfeit(recreated[0]!.id as string, "home", false)).ok).toBe(true);
      expect((await thirdPlaceRows())[0]).toMatchObject({ result_type: "forfeit", winner_team_id: a2 });
      expect(await finalizeTournament([])).toMatchObject({ ok: false, message: expect.stringContaining("The final has no result") });
      expect((await saveKnockoutResult(finalId, score([21, 15], [21, 19]), false)).ok).toBe(true);
      expect((await loadPublicBracket())?.placements.rows.map((row) => row.teamName)).toEqual(["WP10 A1", "WP10 B1", "WP10 A2", "WP10 B2"]);
      expect(await setThirdPlaceEnabled(false, false)).toMatchObject({ ok: false, message: expect.stringContaining("saved result") });
      expect((await setThirdPlaceEnabled(false, true)).ok).toBe(true);
      expect(await thirdPlaceRows()).toEqual([]);

      // Differences −8 (B2) and −9 (A2) decide third place.
      expect(await finalizeTournament([{ place: 1, teamId: a1 }, { place: 2, teamId: b1 }, { place: 3, teamId: a2 }, { place: 4, teamId: b2 }])).toMatchObject({ ok: false, message: expect.stringContaining("placements changed") });
      const placements = [{ place: 1, teamId: a1 }, { place: 2, teamId: b1 }, { place: 3, teamId: b2 }, { place: 4, teamId: a2 }];
      const finalized = await Promise.all([finalizeTournament(placements), finalizeTournament(placements)]);
      expect(finalized.filter((result) => result.ok)).toHaveLength(1);

      expect(await setThirdPlaceEnabled(true, false)).toMatchObject({ ok: false });
      expect(await saveForfeit(finalId, "home", true)).toMatchObject({ ok: false });
      expect(await saveKnockoutResult(finalId, score([1, 21], [1, 21]), true)).toMatchObject({ ok: false });
      const bracket = await loadPublicBracket();
      expect(bracket).toMatchObject({ thirdPlace: null, placements: { finalized: true, differences: [{ teamName: "WP10 B2", difference: -8 }, { teamName: "WP10 A2", difference: -9 }] } });
      for (const id of [tournamentId, finalId, sf1, a1, b2]) expect(JSON.stringify(bracket)).not.toContain(id);
    } finally {
      if (fixtureCreated) await query`delete from tournaments where id = ${tournamentId} and name = ${name}`;
    }
  }, 60_000);

  afterAll(async () => { await closePool?.(); });
});
