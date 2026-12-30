import type { ReactNode } from "react";
import type { loadUpcomingGames } from "@/src/tournament/upcoming-games";
import styles from "./upcoming.module.css";

type UpcomingGames = Awaited<ReturnType<typeof loadUpcomingGames>>;

export function UpcomingShell({ tournamentName, busy, children }: { tournamentName?: string; busy?: boolean; children: ReactNode }) {
  return <main className="setup-main" aria-busy={busy}><div className="setup-shell">
    <header className="page-head"><div>
      <p className="page-head__eyebrow">{tournamentName ?? "Volleyball Tournament Manager"}</p>
      <h1>Upcoming games</h1>
      <p>Games assigned to a court and not yet completed.</p>
    </div></header>
    <div className={styles.content}>{children}</div>
  </div></main>;
}

export function UpcomingGamesView({ data }: { data: UpcomingGames }) {
  if (!data) return <UpcomingShell><p className={styles.empty}>There is no current tournament.</p></UpcomingShell>;
  return <UpcomingShell tournamentName={data.tournamentName}>
    {data.games.length === 0
      ? <p className={styles.empty}>No games are assigned to a court right now. Reload this page later to check again.</p>
      : <>
        <ul className={styles.games} aria-label="Upcoming games">
          {data.games.map((game) => <li key={game.courtName}>
            <span className={styles.court}><span className="sr-only">Court: </span>{game.courtName}</span>
            <span className={styles.teams}>{game.homeTeamName} <span className={styles.vs}>vs</span> {game.awayTeamName}</span>
            <span className={styles.meta}>{game.group}{game.roundNumber !== null && `, Round ${game.roundNumber}`}</span>
          </li>)}
        </ul>
        <p className={styles.note}>Reload this page to see the latest assignments.</p>
      </>}
  </UpcomingShell>;
}
