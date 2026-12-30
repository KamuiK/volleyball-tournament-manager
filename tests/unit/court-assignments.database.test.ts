import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { neon, neonConfig } from "@neondatabase/serverless";
import { isConfirmedDevelopmentNeonTarget } from "@/tests/support/development-neon-target.mjs";

const databaseUrl = process.env.DATABASE_URL;
const confirmedDevelopmentDatabase = Boolean(databaseUrl && isConfirmedDevelopmentNeonTarget(process.env));
let closePool: (() => Promise<void>) | undefined;

describe.skipIf(!confirmedDevelopmentDatabase)("WP-06 court assignments on confirmed development Neon branch", () => {
  it("assigns, moves, removes, releases idempotently, rejects conflicts, and serializes concurrent assignments", async () => {
    neonConfig.disableWarningInBrowsers = true;
    const query = neon(databaseUrl!);
    const [existingCurrent] = await query`select id from tournaments where is_current = true limit 1`;
    if (existingCurrent) throw new Error("A current tournament exists on the confirmed development branch; WP-06 database checks made no changes.");

    const { closeDatabasePoolForTests, db } = await import("@/src/db");
    const { assignMatchToCourt, moveMatchToCourt, releaseMatchAssignment, removeMatchAssignment } = await import("@/src/tournament/court-assignments");
    const { loadUpcomingGames } = await import("@/src/tournament/upcoming-games");
    closePool = closeDatabasePoolForTests;

    const token = randomUUID();
    const tournamentId = randomUUID();
    const groupId = randomUUID();
    const teamIds = Array.from({ length: 6 }, () => randomUUID());
    const matchIds = Array.from({ length: 5 }, () => randomUUID());
    const courtIds = Array.from({ length: 2 }, () => randomUUID());
    let fixtureCreated = false;
    try {
      await query`insert into tournaments (id, name, current_stage, is_current) values (${tournamentId}, ${`WP06 isolated ${token}`}, 'groups', true)`;
      fixtureCreated = true;
      await query`insert into groups (id, tournament_id, label) values (${groupId}, ${tournamentId}, 'Group A')`;
      await query.query(
        "insert into teams (id, tournament_id, name) select row.id, $1::uuid, row.name from unnest($2::uuid[], $3::text[]) as row(id, name)",
        [tournamentId, teamIds, teamIds.map((_, index) => `WP06 ${token} Team ${index + 1}`)]
      );
      await query.query(
        "insert into matches (id, tournament_id, stage, sequence, group_id, round_number, home_team_id, away_team_id) values ($1, $2, 'groups', 1, $3, 1, $4, $5), ($6, $2, 'groups', 2, $3, 1, $7, $8), ($9, $2, 'groups', 3, $3, 1, $4, $7), ($10, $2, 'groups', 4, $3, 1, $5, $8), ($11, $2, 'groups', 5, $3, 1, $7, null)",
        [matchIds[0], tournamentId, groupId, teamIds[0], teamIds[1], matchIds[1], teamIds[2], teamIds[3], matchIds[2], matchIds[3], matchIds[4]]
      );
      await query.query(
        "insert into courts (id, tournament_id, name) values ($1, $3, $4), ($2, $3, $5)",
        [courtIds[0], courtIds[1], tournamentId, `WP06 ${token} Court 1`, `WP06 ${token} Court 2`]
      );

      const m1 = matchIds[0]!;
      const m2 = matchIds[1]!;
      const m3 = matchIds[2]!;
      const m4 = matchIds[3]!;
      const m5 = matchIds[4]!;
      const c1 = courtIds[0]!;
      const c2 = courtIds[1]!;

      const assigned = await assignMatchToCourt(m1, c1);
      expect(assigned.ok).toBe(true);
      // Exact equality also proves that the public loader returns no internal IDs.
      const publicGame = { homeTeamName: `WP06 ${token} Team 1`, awayTeamName: `WP06 ${token} Team 2`, group: "Group A", roundNumber: 1, courtName: `WP06 ${token} Court 1` };
      expect(await loadUpcomingGames()).toEqual({ tournamentName: `WP06 isolated ${token}`, games: [publicGame] });
      await query`update matches set result_type = 'normal' where id = ${m1}`;
      expect((await loadUpcomingGames())?.games).toEqual([]);
      await query`update matches set result_type = 'unplayed' where id = ${m1}`;
      await query`update court_assignments set released_at = now() where match_id = ${m1}`;
      expect((await loadUpcomingGames())?.games).toEqual([]);
      await query`update court_assignments set released_at = null where match_id = ${m1}`;
      expect((await assignMatchToCourt(m2, c2)).ok).toBe(true);
      await query`update matches set sequence = 99 where id = ${m1}`;
      expect((await loadUpcomingGames())?.games.map((game) => game.homeTeamName)).toEqual([`WP06 ${token} Team 3`, `WP06 ${token} Team 1`]);
      await query`update matches set sequence = 1 where id = ${m1}`;
      expect((await removeMatchAssignment(m2)).ok).toBe(true);
      const courtConflict = await assignMatchToCourt(m2, c1);
      expect(courtConflict).toMatchObject({ ok: false });
      expect(courtConflict.message).toContain(`WP06 ${token} Court 1`);
      expect(courtConflict.message).toContain("match");
      const matchConflict = await assignMatchToCourt(m1, c2);
      expect(matchConflict).toMatchObject({ ok: false });
      expect(matchConflict.message).toContain("already assigned");
      const homeTeamConflict = await assignMatchToCourt(m3, c2);
      expect(homeTeamConflict).toMatchObject({ ok: false });
      expect(homeTeamConflict.message).toContain(`WP06 ${token} Team 1`);
      const awayTeamMatchId = randomUUID();
      await query`insert into matches (id, tournament_id, stage, sequence, group_id, round_number, home_team_id, away_team_id) values (${awayTeamMatchId}, ${tournamentId}, 'groups', 6, ${groupId}, 1, ${teamIds[4]}, ${teamIds[0]})`;
      const awayTeamConflict = await assignMatchToCourt(awayTeamMatchId, c2);
      expect(awayTeamConflict).toMatchObject({ ok: false });
      expect(awayTeamConflict.message).toContain(`WP06 ${token} Team 1`);
      const missingTeam = await assignMatchToCourt(m5, c2);
      expect(missingTeam).toMatchObject({ ok: false });
      expect(missingTeam.message).toContain("both teams");
      await query`update matches set result_type = 'normal' where id = ${m4}`;
      const completedMatch = await assignMatchToCourt(m4, c2);
      expect(completedMatch).toMatchObject({ ok: false });
      expect(completedMatch.message).toContain("already completed");
      await query`update matches set result_type = 'unplayed' where id = ${m4}`;

      const sameCourtMove = await moveMatchToCourt(m1, c1);
      expect(sameCourtMove).toMatchObject({ ok: false });
      expect(sameCourtMove.message).toContain("already assigned to");
      const moved = await moveMatchToCourt(m1, c2);
      expect(moved.ok).toBe(true);
      const [movedRow] = await query`select court_id from court_assignments where match_id = ${m1} and released_at is null`;
      expect(movedRow?.court_id).toBe(c2);
      const removed = await removeMatchAssignment(m1);
      expect(removed.ok).toBe(true);
      expect(await removeMatchAssignment(m1)).toMatchObject({ ok: false, message: expect.stringContaining("no active court assignment") });

      await query`insert into court_assignments (match_id, court_id, released_at) values (${m5}, ${c1}, now())`;
      expect(await removeMatchAssignment(m5)).toMatchObject({ ok: false, message: expect.stringContaining("has no active court assignment") });
      const [stillReleased] = await query`select match_id, court_id, released_at from court_assignments where match_id = ${m5}`;
      expect(stillReleased).toMatchObject({ match_id: m5, court_id: c1 });
      expect(stillReleased?.released_at).not.toBeNull();
      await query`delete from court_assignments where match_id = ${m5}`;
      await query`insert into court_assignments (match_id, court_id) values (${m5}, ${c1})`;
      await db.transaction(async (tx) => releaseMatchAssignment(tx, m5));
      const [releasedBefore] = await query`select released_at from court_assignments where match_id = ${m5}`;
      await db.transaction(async (tx) => releaseMatchAssignment(tx, m5));
      const [releasedAfter] = await query`select released_at from court_assignments where match_id = ${m5}`;
      expect(new Date(releasedAfter!.released_at).getTime()).toBe(new Date(releasedBefore!.released_at).getTime());

      await query`delete from court_assignments where match_id = ${m5}`;
      const sameCourtRace = await Promise.all([assignMatchToCourt(m1, c1), assignMatchToCourt(m2, c1)]);
      expect(sameCourtRace.filter((result) => result.ok)).toHaveLength(1);
      const [courtState] = await query`select count(*)::int as count, min(match_id::text) as match_id from court_assignments where court_id = ${c1} and released_at is null`;
      expect(Number(courtState?.count)).toBe(1);
      expect([m1, m2]).toContain(courtState?.match_id);

      await query`delete from court_assignments where match_id = any(array[${m1}, ${m2}]::uuid[])`;
      const sameTeamRace = await Promise.all([assignMatchToCourt(m1, c1), assignMatchToCourt(m3, c2)]);
      expect(sameTeamRace.filter((result) => result.ok)).toHaveLength(1);
      const [teamState] = await query`select count(*)::int as count, min(match_id::text) as match_id from court_assignments where match_id = any(array[${m1}, ${m3}]::uuid[]) and released_at is null`;
      expect(Number(teamState?.count)).toBe(1);
      expect([m1, m3]).toContain(teamState?.match_id);
    } finally {
      if (fixtureCreated) await query`delete from tournaments where id = ${tournamentId} and name = ${`WP06 isolated ${token}`}`;
    }
  }, 60_000);

  afterAll(async () => { await closePool?.(); });
});
