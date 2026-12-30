import type { PublicSnapshot } from "@/src/tournament/public-data";
import styles from "./upcoming.module.css";

export function UpcomingGamesList({ games }: Pick<NonNullable<PublicSnapshot<"upcoming">["data"]>, "games">) {
  return <ul className={styles.games} aria-label="Upcoming games">
    {games.map((game) => <li key={game.courtName}>
      <span className={styles.court}><span className="sr-only">Court: </span>{game.courtName}</span>
      <span className={styles.teams}>{game.homeTeamName} <span className={styles.vs}>vs</span> {game.awayTeamName}</span>
      <span className={styles.meta}>{game.group}{game.roundNumber !== null && `, Round ${game.roundNumber}`}</span>
    </li>)}
  </ul>;
}
