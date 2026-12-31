import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { neon, neonConfig } from "@neondatabase/serverless";
import { isConfirmedDevelopmentNeonTarget } from "@/tests/support/development-neon-target.mjs";

const databaseUrl = process.env.DATABASE_URL;
const confirmedDevelopmentDatabase = Boolean(databaseUrl && isConfirmedDevelopmentNeonTarget(process.env));
let closePool: (() => Promise<void>) | undefined;

describe.skipIf(!confirmedDevelopmentDatabase)("WP-12 resets on confirmed development Neon branch", () => {
  it("clears exactly the scope of each reset, allows a restart, and leaves other tournaments alone", async () => {
    neonConfig.disableWarningInBrowsers = true;
    const query = neon(databaseUrl!);
    const [existingCurrent] = await query`select id from tournaments where is_current = true limit 1`;
    if (existingCurrent) throw new Error("A current tournament exists on the confirmed development branch; WP-12 database checks made no changes.");

    const { closeDatabasePoolForTests } = await import("@/src/db");
    const { assignMatchToCourt } = await import("@/src/tournament/court-assignments");
    const { saveForfeit } = await import("@/src/tournament/forfeits");
    const { loadResetSummary, resetTournament } = await import("@/src/tournament/resets");
    const { startGroupStage } = await import("@/src/tournament/setup");
    closePool = closeDatabasePoolForTests;

    const suffix = randomUUID();
    const name = `WP12 isolated ${suffix}`;
    const otherName = `WP12 other ${suffix}`;
    const [id, otherId, groupA, groupB, court, otherTeam, otherGroup] = Array.from({ length: 7 }, () => randomUUID()) as [string, string, string, string, string, string, string];
    const teamIds = Array.from({ length: 10 }, () => randomUUID());
    const counts = async (tournamentId: string) => (await query`select
      (select count(*)::int from teams where tournament_id = ${tournamentId}) as teams,
      (select count(*)::int from team_groups tg join teams t on t.id = tg.team_id where t.tournament_id = ${tournamentId}) as members,
      (select count(*)::int from groups where tournament_id = ${tournamentId}) as groups,
      (select count(*)::int from courts where tournament_id = ${tournamentId}) as courts,
      (select count(*)::int from matches where tournament_id = ${tournamentId}) as matches,
      (select count(*)::int from lot_decisions where tournament_id = ${tournamentId}) as lots,
      (select current_stage from tournaments where id = ${tournamentId}) as stage,
      (select third_place_enabled from tournaments where id = ${tournamentId}) as third_place`)[0];
    /** Starts the group stage and adds a result, an active and a released assignment, and a lot decision. */
    const play = async () => {
      expect(await startGroupStage()).toMatchObject({ ok: true });
      const played = await query`select id from matches where tournament_id = ${id} order by sequence limit 2`;
      const [first, second] = played.map((row) => row.id as string) as [string, string];
      expect(await assignMatchToCourt(first, court)).toMatchObject({ ok: true });
      expect(await saveForfeit(first, "home", false)).toMatchObject({ ok: true });
      expect(await assignMatchToCourt(second, court)).toMatchObject({ ok: true });
      await query`insert into lot_decisions (tournament_id, group_id, rank_position, team_id, lot_rank) values (${id}, ${groupA}, 1, ${teamIds[0]}, 1)`;
      return [first, second] as const;
    };
    let fixtureCreated = false;
    try {
      await query`insert into tournaments (id, name, current_stage, is_current, third_place_enabled) values (${id}, ${name}, 'setup', true, true), (${otherId}, ${otherName}, 'groups', false, true)`;
      fixtureCreated = true;
      await query`insert into groups (id, tournament_id, label) values (${groupA}, ${id}, 'Group A'), (${groupB}, ${id}, 'Group B'), (${otherGroup}, ${otherId}, 'Group A')`;
      await query`insert into courts (id, tournament_id, name) values (${court}, ${id}, 'WP12 Court')`;
      await query`insert into teams (id, tournament_id, name) values (${otherTeam}, ${otherId}, 'WP12 Other')`;
      await query`insert into team_groups (team_id, group_id) values (${otherTeam}, ${otherGroup})`;
      await query`insert into matches (tournament_id, stage, sequence) values (${otherId}, 'groups', 1)`;
      for (const [index, teamId] of teamIds.entries()) {
        await query`insert into teams (id, tournament_id, name) values (${teamId}, ${id}, ${`WP12 Team ${index}`})`;
        await query`insert into team_groups (team_id, group_id) values (${teamId}, ${index < 5 ? groupA : groupB})`;
      }
      const other = await counts(otherId);
      const kept = { groups: 2, courts: 1, matches: 0, lots: 0, stage: "setup", third_place: true };

      const [first, second] = await play();
      expect(await loadResetSummary()).toMatchObject({ id, teams: 10, courts: 1, matches: 20, results: 1 });
      expect(await resetTournament("results", otherId)).toMatchObject({ ok: false });
      expect(await counts(id)).toMatchObject({ matches: 20, stage: "groups" });
      expect(await resetTournament("results", id)).toMatchObject({ ok: true });
      expect(await counts(id)).toEqual({ teams: 10, members: 10, ...kept });
      expect(await query`select id from match_sets where match_id = ${first} or match_id = ${second}`).toEqual([]);
      expect(await query`select id from court_assignments where court_id = ${court}`).toEqual([]);

      await play();
      expect(await resetTournament("groups", id)).toMatchObject({ ok: true });
      expect(await counts(id)).toEqual({ teams: 10, members: 0, ...kept });

      for (const [index, teamId] of teamIds.entries()) await query`insert into team_groups (team_id, group_id) values (${teamId}, ${index < 5 ? groupA : groupB})`;
      await play();
      // Resetting from the last stage works as well.
      await query`update tournaments set current_stage = 'finalized' where id = ${id}`;
      expect(await resetTournament("teams", id)).toMatchObject({ ok: true });
      expect(await counts(id)).toEqual({ teams: 0, members: 0, ...kept });

      for (const [index, teamId] of teamIds.entries()) {
        await query`insert into teams (id, tournament_id, name) values (${teamId}, ${id}, ${`WP12 Team ${index}`})`;
        await query`insert into team_groups (team_id, group_id) values (${teamId}, ${index < 5 ? groupA : groupB})`;
      }
      await play();
      const race = await Promise.all([resetTournament("everything", id), resetTournament("everything", id)]);
      expect(race.filter((result) => result.ok)).toHaveLength(1);
      expect(await counts(id)).toEqual({ teams: 0, members: 0, groups: 0, courts: 0, matches: 0, lots: 0, stage: null, third_place: null });
      expect(await loadResetSummary()).toBeNull();
      expect(await counts(otherId)).toEqual(other);
    } finally {
      if (fixtureCreated) {
        await query`delete from tournaments where id = ${id} and name = ${name}`;
        await query`delete from tournaments where id = ${otherId} and name = ${otherName}`;
      }
    }
  }, 120_000);

  afterAll(async () => { await closePool?.(); });
});
