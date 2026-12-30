import type { ReactNode } from "react";
import type { loadPublicStandings } from "@/src/tournament/group-results";
import { formatScore } from "@/src/tournament/group-scoring";
import { StandingsKey, StandingsTable } from "./standings-table";
import styles from "./standings.module.css";

type PublicStandings = Awaited<ReturnType<typeof loadPublicStandings>>;

export function StandingsShell({ tournamentName, busy, children }: { tournamentName?: string; busy?: boolean; children: ReactNode }) {
  return <main className="setup-main" aria-busy={busy}><div className="setup-shell">
    <header className="page-head"><div>
      <p className="page-head__eyebrow">{tournamentName ?? "Volleyball Tournament Manager"}</p>
      <h1>Group standings and results</h1>
      <p>Standings are provisional until every group match is completed.</p>
    </div></header>
    <div className={styles.content}>{children}</div>
  </div></main>;
}

export function StandingsView({ data }: { data: PublicStandings }) {
  if (!data) return <StandingsShell><p className={styles.empty}>There is no current tournament.</p></StandingsShell>;
  if (!data.started) return <StandingsShell tournamentName={data.tournamentName}><p className={styles.empty}>The group stage has not started yet.</p></StandingsShell>;
  return <StandingsShell tournamentName={data.tournamentName}>
    {data.groups.map((group) => <div key={group.group}>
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
    <div><StandingsKey /><p className={styles.note}>Reload this page to see the latest results.</p></div>
  </StandingsShell>;
}
