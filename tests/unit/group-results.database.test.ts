import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { neon, neonConfig } from "@neondatabase/serverless";
import { isConfirmedDevelopmentNeonTarget } from "@/tests/support/development-neon-target.mjs";

const databaseUrl = process.env.DATABASE_URL;
const confirmedDevelopmentDatabase = Boolean(databaseUrl && isConfirmedDevelopmentNeonTarget(process.env));
let closePool: (() => Promise<void>) | undefined;

describe.skipIf(!confirmedDevelopmentDatabase)("WP-07 group results on confirmed development Neon branch", () => {
  it("saves, corrects, releases the court, recalculates standings, and rejects invalid or locked writes unchanged", async () => {
    neonConfig.disableWarningInBrowsers = true;
    const query = neon(databaseUrl!);
    const [existingCurrent] = await query`select id from tournaments where is_current = true limit 1`;
    if (existingCurrent) throw new Error("A current tournament exists on the confirmed development branch; WP-07 database checks made no changes.");

    const { closeDatabasePoolForTests } = await import("@/src/db");
    const { assignMatchToCourt } = await import("@/src/tournament/court-assignments");
    const { loadPublicStandings, saveGroupResult } = await import("@/src/tournament/group-results");
    const { loadUpcomingGames } = await import("@/src/tournament/upcoming-games");
    closePool = closeDatabasePoolForTests;

    const name = `WP07 isolated ${randomUUID()}`;
    const [tournamentId, groupId, home, away, third, played, unassigned, raced, court] = Array.from({ length: 9 }, () => randomUUID()) as [string, string, string, string, string, string, string, string, string];
    const score = (...sets: [number, number][]) => sets.map(([homePoints, awayPoints]) => ({ homePoints, awayPoints }));
    const saved = async (matchId: string) => {
      const [match] = await query`select result_type, winner_team_id from matches where id = ${matchId}`;
      const sets = await query`select set_number, home_points, away_points from match_sets where match_id = ${matchId} order by set_number`;
      return { type: match?.result_type, winner: match?.winner_team_id, sets: sets.map((set) => [set.set_number, set.home_points, set.away_points]) };
    };
    let fixtureCreated = false;
    try {
      await query`insert into tournaments (id, name, current_stage, is_current) values (${tournamentId}, ${name}, 'groups', true)`;
      fixtureCreated = true;
      await query`insert into groups (id, tournament_id, label) values (${groupId}, ${tournamentId}, 'Group A')`;
      await query`insert into teams (id, tournament_id, name) values (${home}, ${tournamentId}, 'WP07 Home'), (${away}, ${tournamentId}, 'WP07 Away'), (${third}, ${tournamentId}, 'WP07 Third')`;
      await query`insert into team_groups (team_id, group_id) values (${home}, ${groupId}), (${away}, ${groupId}), (${third}, ${groupId})`;
      await query`insert into matches (id, tournament_id, stage, sequence, group_id, round_number, home_team_id, away_team_id) values
        (${played}, ${tournamentId}, 'groups', 1, ${groupId}, 1, ${home}, ${away}),
        (${unassigned}, ${tournamentId}, 'groups', 2, ${groupId}, 2, ${home}, ${third}),
        (${raced}, ${tournamentId}, 'groups', 3, ${groupId}, 3, ${away}, ${third})`;
      await query`insert into courts (id, tournament_id, name) values (${court}, ${tournamentId}, 'WP07 Court')`;

      expect((await assignMatchToCourt(played, court)).ok).toBe(true);
      expect(await saveGroupResult(played, score([22, 20], [21, 10]), false)).toMatchObject({ ok: false });
      expect(await saved(played)).toEqual({ type: "unplayed", winner: null, sets: [] });
      expect((await loadUpcomingGames())?.games).toHaveLength(1);

      expect((await saveGroupResult(played, score([21, 15], [21, 20]), false)).ok).toBe(true);
      expect(await saved(played)).toEqual({ type: "normal", winner: home, sets: [[1, 21, 15], [2, 21, 20]] });
      expect((await loadUpcomingGames())?.games).toEqual([]);
      const [released] = await query`select court_id, released_at from court_assignments where match_id = ${played}`;
      expect(released?.court_id).toBe(court);
      expect(released?.released_at).not.toBeNull();

      // An unassigned match can be saved, and an existing result is replaced only on purpose.
      expect((await saveGroupResult(unassigned, score([10, 21], [10, 21]), false)).ok).toBe(true);
      expect(await saveGroupResult(played, score([0, 21], [0, 21]), false)).toMatchObject({ ok: false, message: expect.stringContaining("already has a saved result") });
      expect(await saveGroupResult(played, score([21, 21], [0, 21]), true)).toMatchObject({ ok: false });
      expect((await saved(played)).sets).toEqual([[1, 21, 15], [2, 21, 20]]);
      expect((await saveGroupResult(played, score([21, 15], [15, 21]), true)).ok).toBe(true);
      expect(await saved(played)).toEqual({ type: "normal", winner: null, sets: [[1, 21, 15], [2, 15, 21]] });

      const standings = await loadPublicStandings();
      expect(standings?.groups[0]?.provisional).toBe(true);
      expect(standings?.groups[0]?.rows.map((row) => [row.rank, row.teamName, row.tablePoints, row.difference])).toEqual([
        [1, "WP07 Third", 2, 22], [2, "WP07 Away", 1, 0], [3, "WP07 Home", 1, -22]
      ]);
      expect(standings?.groups[0]?.results).toHaveLength(2);

      const race = await Promise.all([saveGroupResult(raced, score([21, 1], [21, 1]), false), saveGroupResult(raced, score([1, 21], [1, 21]), false)]);
      expect(race.filter((result) => result.ok)).toHaveLength(1);
      expect((await saved(raced)).sets).toHaveLength(2);
      expect((await loadPublicStandings())?.groups[0]?.provisional).toBe(false);

      await query`update matches set result_type = 'forfeit' where id = ${raced}`;
      expect(await saveGroupResult(raced, score([21, 1], [21, 1]), false)).toMatchObject({ ok: false, message: expect.stringContaining("already has a saved result") });
      expect((await saveGroupResult(raced, score([21, 1], [21, 1]), true)).ok).toBe(true);
      expect(await saveGroupResult(randomUUID(), score([21, 1], [21, 1]), false)).toMatchObject({ ok: false, message: expect.stringContaining("could not be found") });

      await query`update tournaments set current_stage = 'semifinals' where id = ${tournamentId}`;
      expect(await saveGroupResult(played, score([21, 1], [21, 1]), true)).toEqual({ ok: false, message: "Group results can be entered or corrected only during the group stage." });
      expect((await saved(played)).sets).toEqual([[1, 21, 15], [2, 15, 21]]);
    } finally {
      if (fixtureCreated) await query`delete from tournaments where id = ${tournamentId} and name = ${name}`;
    }
  }, 60_000);

  afterAll(async () => { await closePool?.(); });
});
