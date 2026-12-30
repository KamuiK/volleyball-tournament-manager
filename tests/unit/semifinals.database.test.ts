import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { neon, neonConfig } from "@neondatabase/serverless";
import { isConfirmedDevelopmentNeonTarget } from "@/tests/support/development-neon-target.mjs";

const databaseUrl = process.env.DATABASE_URL;
const confirmedDevelopmentDatabase = Boolean(databaseUrl && isConfirmedDevelopmentNeonTarget(process.env));
let closePool: (() => Promise<void>) | undefined;

describe.skipIf(!confirmedDevelopmentDatabase)("WP-08 lots and semifinals on confirmed development Neon branch", () => {
  it("records lots, clears them when a correction changes the tie, starts the semifinals once, and locks the group stage", async () => {
    neonConfig.disableWarningInBrowsers = true;
    const query = neon(databaseUrl!);
    const [existingCurrent] = await query`select id from tournaments where is_current = true limit 1`;
    if (existingCurrent) throw new Error("A current tournament exists on the confirmed development branch; WP-08 database checks made no changes.");

    const { closeDatabasePoolForTests } = await import("@/src/db");
    const { saveGroupResult } = await import("@/src/tournament/group-results");
    const { loadGroupMatches } = await import("@/src/tournament/group-matches");
    const { saveLotOutcome, startSemifinals } = await import("@/src/tournament/semifinals");
    closePool = closeDatabasePoolForTests;

    const name = `WP08 isolated ${randomUUID()}`;
    const [tournamentId, groupA, groupB, a1, a2, a3, b1, b2] = Array.from({ length: 8 }, () => randomUUID()) as [string, string, string, string, string, string, string, string];
    const [drawn, second, third, matchB] = Array.from({ length: 4 }, () => randomUUID()) as [string, string, string, string];
    const score = (...sets: [number, number][]) => sets.map(([homePoints, awayPoints]) => ({ homePoints, awayPoints }));
    const lots = async () => (await query`select rank_position, team_id, lot_rank from lot_decisions where tournament_id = ${tournamentId} order by rank_position`)
      .map((row) => [row.rank_position, row.team_id, row.lot_rank]);
    let fixtureCreated = false;
    try {
      await query`insert into tournaments (id, name, current_stage, is_current) values (${tournamentId}, ${name}, 'groups', true)`;
      fixtureCreated = true;
      await query`insert into groups (id, tournament_id, label) values (${groupA}, ${tournamentId}, 'Group A'), (${groupB}, ${tournamentId}, 'Group B')`;
      await query`insert into teams (id, tournament_id, name) values (${a1}, ${tournamentId}, 'WP08 A1'), (${a2}, ${tournamentId}, 'WP08 A2'), (${a3}, ${tournamentId}, 'WP08 A3'), (${b1}, ${tournamentId}, 'WP08 B1'), (${b2}, ${tournamentId}, 'WP08 B2')`;
      await query`insert into team_groups (team_id, group_id) values (${a1}, ${groupA}), (${a2}, ${groupA}), (${a3}, ${groupA}), (${b1}, ${groupB}), (${b2}, ${groupB})`;
      await query`insert into matches (id, tournament_id, stage, sequence, group_id, round_number, home_team_id, away_team_id) values
        (${drawn}, ${tournamentId}, 'groups', 1, ${groupA}, 1, ${a1}, ${a2}),
        (${second}, ${tournamentId}, 'groups', 2, ${groupA}, 2, ${a1}, ${a3}),
        (${third}, ${tournamentId}, 'groups', 3, ${groupA}, 3, ${a2}, ${a3}),
        (${matchB}, ${tournamentId}, 'groups', 4, ${groupB}, 1, ${b1}, ${b2})`;

      expect((await saveGroupResult(drawn, score([21, 15], [15, 21]), false)).ok).toBe(true);
      expect((await saveGroupResult(second, score([21, 10], [21, 10]), false)).ok).toBe(true);
      expect(await saveLotOutcome("Group A", [a2, a1], false)).toMatchObject({ ok: false, message: expect.stringContaining("Complete every") });
      expect((await saveGroupResult(third, score([21, 10], [21, 10]), false)).ok).toBe(true);
      expect(await startSemifinals([a1, b2, b1, a2])).toMatchObject({ ok: false, message: expect.stringContaining("Group B: 1 of 1 matches has no result.") });
      expect((await saveGroupResult(matchB, score([21, 1], [21, 1]), false)).ok).toBe(true);
      expect(await startSemifinals([a1, b2, b1, a2])).toMatchObject({ ok: false, message: expect.stringContaining("record the lot outcome for WP08 A1 and WP08 A2") });

      expect(await saveLotOutcome("Group A", [a2, a3], false)).toMatchObject({ ok: false });
      expect(await lots()).toEqual([]);
      expect((await saveLotOutcome("Group A", [a1, a2], false)).ok).toBe(true);
      expect((await saveLotOutcome("Group A", [a2, a1], true)).ok).toBe(true);
      expect(await lots()).toEqual([[1, a2, 1], [2, a1, 2]]);
      const resolved = await loadGroupMatches();
      expect(resolved?.standings[0]?.rows.map((row) => [row.rank, row.teamName, row.byLot])).toEqual([[1, "WP08 A2", true], [2, "WP08 A1", true], [3, "WP08 A3", false]]);
      expect(resolved?.semifinals.blockers).toEqual([]);

      // A correction elsewhere keeps the lots; one that ends the tie deletes them.
      expect((await saveGroupResult(matchB, score([21, 2], [21, 2]), true)).ok).toBe(true);
      expect(await lots()).toHaveLength(2);
      expect(await saveGroupResult(third, score([21, 11], [21, 10]), true)).toMatchObject({ ok: true, notice: expect.stringContaining("Group A was deleted") });
      expect(await lots()).toEqual([]);

      expect(await startSemifinals([a2, b2, b1, a1])).toMatchObject({ ok: false, message: expect.stringContaining("qualified teams changed") });
      const race = await Promise.all([startSemifinals([a1, b2, b1, a2]), startSemifinals([a1, b2, b1, a2])]);
      expect(race.filter((result) => result.ok)).toHaveLength(1);
      const semifinals = await query`select sequence, home_team_id, away_team_id, result_type from matches where tournament_id = ${tournamentId} and stage = 'semifinals' order by sequence`;
      expect(semifinals.map((row) => [row.sequence, row.home_team_id, row.away_team_id, row.result_type])).toEqual([[5, a1, b2, "unplayed"], [6, b1, a2, "unplayed"]]);
      const [tournament] = await query`select current_stage from tournaments where id = ${tournamentId}`;
      expect(tournament?.current_stage).toBe("semifinals");

      expect(await saveGroupResult(drawn, score([21, 1], [21, 1]), true)).toMatchObject({ ok: false, message: expect.stringContaining("only during the group stage") });
      expect(await saveLotOutcome("Group A", [a1, a2], false)).toMatchObject({ ok: false, message: expect.stringContaining("only during the group stage") });
      expect((await loadGroupMatches())?.rounds.flatMap((round) => round.matches)).toHaveLength(4);
    } finally {
      if (fixtureCreated) await query`delete from tournaments where id = ${tournamentId} and name = ${name}`;
    }
  }, 60_000);

  afterAll(async () => { await closePool?.(); });
});
