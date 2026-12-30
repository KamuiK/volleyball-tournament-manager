import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { neon, neonConfig } from "@neondatabase/serverless";
import { isConfirmedDevelopmentNeonTarget } from "@/tests/support/development-neon-target.mjs";

const databaseUrl = process.env.DATABASE_URL;
const confirmedDevelopmentDatabase = Boolean(databaseUrl && isConfirmedDevelopmentNeonTarget(process.env));
let closePool: (() => Promise<void>) | undefined;

describe.skipIf(!confirmedDevelopmentDatabase)("WP-09 knockout matches on confirmed development Neon branch", () => {
  it("assigns and scores semifinals, starts the final stage once, locks the semifinals, and publishes the bracket", async () => {
    neonConfig.disableWarningInBrowsers = true;
    const query = neon(databaseUrl!);
    const [existingCurrent] = await query`select id from tournaments where is_current = true limit 1`;
    if (existingCurrent) throw new Error("A current tournament exists on the confirmed development branch; WP-09 database checks made no changes.");

    const { closeDatabasePoolForTests } = await import("@/src/db");
    const { assignMatchToCourt, moveMatchToCourt, removeMatchAssignment } = await import("@/src/tournament/court-assignments");
    const { loadKnockout, loadPublicBracket, saveKnockoutResult, startFinalStage } = await import("@/src/tournament/knockout");
    const { loadUpcomingGames } = await import("@/src/tournament/upcoming-games");
    const { loadPublicSnapshot } = await import("@/src/tournament/public-data");
    closePool = closeDatabasePoolForTests;

    const name = `WP09 isolated ${randomUUID()}`;
    const [tournamentId, a1, b2, b1, a2, court1, court2, groupMatch, sf1, sf2] = Array.from({ length: 10 }, () => randomUUID()) as [string, string, string, string, string, string, string, string, string, string];
    const score = (...sets: [number, number][]) => sets.map(([homePoints, awayPoints]) => ({ homePoints, awayPoints }));
    let fixtureCreated = false;
    try {
      await query`insert into tournaments (id, name, current_stage, is_current) values (${tournamentId}, ${name}, 'semifinals', true)`;
      fixtureCreated = true;
      await query`insert into teams (id, tournament_id, name) values (${a1}, ${tournamentId}, 'WP09 A1'), (${b2}, ${tournamentId}, 'WP09 B2'), (${b1}, ${tournamentId}, 'WP09 B1'), (${a2}, ${tournamentId}, 'WP09 A2')`;
      await query`insert into courts (id, tournament_id, name) values (${court1}, ${tournamentId}, 'WP09 Court 1'), (${court2}, ${tournamentId}, 'WP09 Court 2')`;
      await query`insert into matches (id, tournament_id, stage, sequence, home_team_id, away_team_id) values
        (${groupMatch}, ${tournamentId}, 'groups', 1, ${a1}, ${a2}),
        (${sf1}, ${tournamentId}, 'semifinals', 2, ${a1}, ${b2}),
        (${sf2}, ${tournamentId}, 'semifinals', 3, ${b1}, ${a2})`;

      expect(await assignMatchToCourt(groupMatch, court1)).toMatchObject({ ok: false, message: expect.stringContaining("open stage") });
      expect(await saveKnockoutResult(groupMatch, score([21, 1], [21, 1]), false)).toMatchObject({ ok: false, message: expect.stringContaining("could not be found") });
      expect((await assignMatchToCourt(sf1, court1)).ok).toBe(true);
      expect((await moveMatchToCourt(sf1, court2)).ok).toBe(true);
      expect((await removeMatchAssignment(sf1)).ok).toBe(true);
      expect((await assignMatchToCourt(sf1, court1)).ok).toBe(true);
      expect(await assignMatchToCourt(sf2, court1)).toMatchObject({ ok: false, message: expect.stringContaining("already assigned to match") });
      expect((await loadUpcomingGames())?.games).toEqual([{ homeTeamName: "WP09 A1", awayTeamName: "WP09 B2", group: "Semifinal", roundNumber: null, courtName: "WP09 Court 1" }]);

      expect((await saveKnockoutResult(sf1, score([21, 15], [15, 21], [11, 10]), false)).ok).toBe(true);
      expect((await loadUpcomingGames())?.games).toEqual([]);
      expect(await startFinalStage([a1, a2])).toMatchObject({ ok: false, message: expect.stringContaining("Semifinal 2 has no result") });
      expect(await saveKnockoutResult(sf1, score([21, 1], [21, 1]), false)).toMatchObject({ ok: false, message: expect.stringContaining("already has a saved result") });
      expect((await saveKnockoutResult(sf1, score([15, 21], [20, 22]), true)).ok).toBe(true);
      const sets = await query`select set_number from match_sets where match_id = ${sf1}`;
      expect(sets).toHaveLength(2);
      expect((await saveKnockoutResult(sf2, score([21, 15], [23, 22]), false)).ok).toBe(true);

      expect(await startFinalStage([a1, b1])).toMatchObject({ ok: false, message: expect.stringContaining("finalists changed") });
      const race = await Promise.all([startFinalStage([b2, b1]), startFinalStage([b2, b1])]);
      expect(race.filter((result) => result.ok)).toHaveLength(1);
      const finals = await query`select id, sequence, home_team_id, away_team_id from matches where tournament_id = ${tournamentId} and stage = 'final'`;
      expect(finals.map((row) => [row.sequence, row.home_team_id, row.away_team_id])).toEqual([[4, b2, b1]]);
      const finalId = finals[0]!.id as string;

      expect(await saveKnockoutResult(sf1, score([21, 1], [21, 1]), true)).toMatchObject({ ok: false, message: expect.stringContaining("earlier stages are locked") });
      expect((await assignMatchToCourt(finalId, court1)).ok).toBe(true);
      expect((await saveKnockoutResult(finalId, score([21, 15], [21, 19]), false)).ok).toBe(true);

      const organizer = await loadKnockout();
      expect(organizer?.semifinals.map((match) => [match.label, match.open, match.assignment?.courtName, match.assignment?.active])).toEqual([["SF1", false, "WP09 Court 1", false], ["SF2", false, undefined, undefined]]);
      expect(organizer?.final).toMatchObject({ open: true, resultType: "normal", assignment: { active: false } });
      const bracket = await loadPublicBracket();
      expect(bracket?.final).toEqual({
        name: "Final", home: { slot: "Winner of semifinal 1", teamName: "WP09 B2" }, away: { slot: "Winner of semifinal 2", teamName: "WP09 B1" },
        winner: "home", sets: score([21, 15], [21, 19]), forfeit: false
      });
      // WP-11: the public snapshots, read in their read-only transaction.
      const home = await loadPublicSnapshot("home");
      expect(home).toMatchObject({ tournament: { name, stage: "final_stage" }, data: { games: [], placements: null } });
      expect(home.data?.recentResults.map((match) => [match.group, match.homeTeamName, match.sets])).toEqual([
        ["Final", "WP09 B2", score([21, 15], [21, 19])], ["Semifinal", "WP09 B1", score([21, 15], [23, 22])], ["Semifinal", "WP09 A1", score([15, 21], [20, 22])]
      ]);
      const publicMatches = await loadPublicSnapshot("matches");
      expect(publicMatches.data?.knockout.map((match) => [match.group, match.courtName])).toEqual([["Semifinal 1", null], ["Semifinal 2", null], ["Final", null]]);
      for (const id of [tournamentId, finalId, sf1, b2]) expect(JSON.stringify([bracket, home, publicMatches])).not.toContain(id);
    } finally {
      if (fixtureCreated) await query`delete from tournaments where id = ${tournamentId} and name = ${name}`;
    }
  }, 60_000);

  afterAll(async () => { await closePool?.(); });
});
