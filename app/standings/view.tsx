"use client";

import { LivePage } from "@/app/_public/live-page";
import publicStyles from "@/app/_public/public.module.css";
import { formatScore } from "@/src/tournament/group-scoring";
import type { PublicSnapshot } from "@/src/tournament/public-data";
import { StandingsKey, StandingsTable } from "./standings-table";
import styles from "./standings.module.css";

export function StandingsView({ initial }: { initial: PublicSnapshot<"standings"> | null }) {
  return <LivePage section="standings" initial={initial}>{({ started, groups }) => !started
    ? <p className={publicStyles.empty}>The group stage has not started yet.</p>
    : <div className={publicStyles.sections}>
      {groups.map((group) => <div key={group.group}>
        <StandingsTable standings={group} headingLevel="h2" />
        {group.results.length > 0 && <>
          <h3 className={styles.resultsHeading}>{group.group} results</h3>
          <ul className={styles.results} aria-label={`${group.group} results`}>
            {group.results.map((match) => <li key={`${match.homeTeamName}-${match.awayTeamName}`}>
              <span className={styles.teams}>{match.homeTeamName} <span className={styles.vs}>vs</span> {match.awayTeamName}</span>
              <span className={styles.score}>{formatScore(match.sets)}{match.forfeit && " Forfeit"}</span>
              <span className={styles.meta}>Round {match.roundNumber}</span>
            </li>)}
          </ul>
        </>}
      </div>)}
      <StandingsKey />
    </div>}</LivePage>;
}
