import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { sql as drizzleSql } from "drizzle-orm";
import { neon, neonConfig } from "@neondatabase/serverless";
import { isConfirmedDevelopmentNeonTarget } from "@/tests/support/development-neon-target.mjs";

const databaseUrl = process.env.DATABASE_URL;
const confirmedDevelopmentDatabase = Boolean(databaseUrl && isConfirmedDevelopmentNeonTarget(process.env));
let closePool: (() => Promise<void>) | undefined;

describe.skipIf(!confirmedDevelopmentDatabase)("WP-05 group start on confirmed Neon development branch", () => {
  it("persists interleaved matches once and rolls back a forced match-insert failure", async () => {
    neonConfig.disableWarningInBrowsers = true;
    const query = neon(databaseUrl!);
    const [existingCurrent] = await query`select id from tournaments where is_current = true limit 1`;
    if (existingCurrent) throw new Error("A current tournament exists on the confirmed development branch; WP-05 database checks made no changes.");

    const { closeDatabasePoolForTests } = await import("@/src/db");
    const { startGroupStage } = await import("@/src/tournament/setup");
    const { loadPublicSnapshot } = await import("@/src/tournament/public-data");
    closePool = closeDatabasePoolForTests;

    async function createFixture(name: string) {
      const tournamentId = randomUUID();
      const groupAId = randomUUID();
      const groupBId = randomUUID();
      try {
        await query`insert into tournaments (id, name, current_stage, is_current) values (${tournamentId}, ${name}, 'setup', true)`;
        await query`insert into groups (id, tournament_id, label) values (${groupAId}, ${tournamentId}, 'Group A')`;
        await query`insert into groups (id, tournament_id, label) values (${groupBId}, ${tournamentId}, 'Group B')`;
        const baseTime = Date.now();
        const teamIds = Array.from({ length: 10 }, () => randomUUID());
        const teamNames = Array.from({ length: 10 }, (_, index) => `${name} Team ${index + 1}`);
        const timestamps = Array.from({ length: 10 }, (_, index) => new Date(baseTime + index * 1000));
        await query.query(
          "insert into teams (id, tournament_id, name, created_at, updated_at) select row.id, $1::uuid, row.name, row.created_at, row.created_at from unnest($2::uuid[], $3::text[], $4::timestamptz[]) as row(id, name, created_at)",
          [tournamentId, teamIds, teamNames, timestamps]
        );
        await query.query(
          "insert into team_groups (team_id, group_id) select item.team_id, case when item.position <= 5 then $2::uuid else $3::uuid end from unnest($1::uuid[]) with ordinality as item(team_id, position)",
          [teamIds, groupAId, groupBId]
        );
        await query`insert into courts (tournament_id, name) values (${tournamentId}, ${`${name} Court`})`;
      } catch (error) {
        await query`delete from tournaments where id = ${tournamentId}`;
        throw error;
      }
      return tournamentId;
    }

    const successName = `WP05 start ${randomUUID()}`;
    const successTournamentId = await createFixture(successName);
    try {
      const planned = await loadPublicSnapshot("matches");
      const concurrentResults = await Promise.all([startGroupStage(), startGroupStage()]);
      expect(concurrentResults.filter((result) => result.ok)).toHaveLength(1);
      const savedMatches = await query`select m.sequence, m.round_number, g.label, home.name as home_name, away.name as away_name from matches m join groups g on g.id = m.group_id left join teams home on home.id = m.home_team_id left join teams away on away.id = m.away_team_id where m.tournament_id = ${successTournamentId} and m.stage = 'groups' order by m.sequence`;
      expect(savedMatches).toHaveLength(20);
      expect(savedMatches.map((match) => match.sequence)).toEqual(Array.from({ length: 20 }, (_, index) => index + 1));
      expect(savedMatches.map((match) => match.round_number)).toEqual(Array.from({ length: 5 }, (_, index) => [index + 1, index + 1, index + 1, index + 1]).flat());
      const [startedTournament] = await query`select current_stage from tournaments where id = ${successTournamentId}`;
      expect(startedTournament?.current_stage).toBe("groups");
      for (let round = 1; round <= 5; round += 1) {
        const roundRows = savedMatches.filter((match) => match.round_number === round);
        expect(roundRows).toHaveLength(4);
        expect(roundRows.map((match) => match.label)).toEqual(["Group A", "Group B", "Group A", "Group B"]);
      }
      expect(savedMatches.slice(0, 4).map((match) => [match.label, match.home_name, match.away_name])).toEqual([
        ["Group A", `${successName} Team 2`, `${successName} Team 5`],
        ["Group B", `${successName} Team 7`, `${successName} Team 10`],
        ["Group A", `${successName} Team 3`, `${successName} Team 4`],
        ["Group B", `${successName} Team 8`, `${successName} Team 9`]
      ]);
      // D-36: spectators see the same matches before and after the start.
      expect(planned.data?.started).toBe(false);
      expect(planned.data?.rounds).toEqual((await loadPublicSnapshot("matches")).data?.rounds);
      const repeated = await startGroupStage();
      expect(repeated.ok).toBe(false);
      const [matchCount] = await query`select count(*)::int as count from matches where tournament_id = ${successTournamentId} and stage = 'groups'`;
      expect(Number(matchCount?.count)).toBe(20);
    } finally {
      await query`delete from tournaments where id = ${successTournamentId}`;
    }

    const failureTournamentId = await createFixture(`WP05 rollback ${randomUUID()}`);
    const suffix = randomUUID().replaceAll("-", "");
    const functionName = `wp05_reject_match_${suffix}`;
    const triggerName = `wp05_reject_match_${suffix}`;
    const { db } = await import("@/src/db");
    let triggerCreated = false;
    let functionCreated = false;
    try {
      await db.execute(drizzleSql.raw(`create function ${functionName}() returns trigger language plpgsql as $$ begin if new.tournament_id = '${failureTournamentId}'::uuid then raise exception 'WP05 forced insert failure'; end if; return new; end $$`));
      functionCreated = true;
      await db.execute(drizzleSql.raw(`create trigger ${triggerName} before insert on matches for each row execute function ${functionName}()`));
      triggerCreated = true;
      await expect(startGroupStage()).rejects.toThrow();
      const [tournament] = await query`select current_stage from tournaments where id = ${failureTournamentId}`;
      const [matchCount] = await query`select count(*)::int as count from matches where tournament_id = ${failureTournamentId} and stage = 'groups'`;
      expect(tournament?.current_stage).toBe("setup");
      expect(Number(matchCount?.count)).toBe(0);
    } finally {
      if (triggerCreated) await db.execute(drizzleSql.raw(`drop trigger ${triggerName} on matches`));
      if (functionCreated) await db.execute(drizzleSql.raw(`drop function ${functionName}()`));
      await query`delete from tournaments where id = ${failureTournamentId}`;
    }
  }, 60_000);

  afterAll(async () => { await closePool?.(); });
});
