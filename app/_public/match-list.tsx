import { formatScore } from "@/src/tournament/group-scoring";
import type { PublicMatch } from "@/src/tournament/public-matches";
import styles from "./public.module.css";

/** Matches with their result, assigned court, or neither. An assigned match is not necessarily being played. */
export function MatchList({ label, matches, showRound = false }: { label: string; matches: PublicMatch[]; showRound?: boolean }) {
  return <ul className={styles.matches} aria-label={label}>
    {matches.map((match) => <li key={`${match.group}-${match.homeTeamName}-${match.awayTeamName}`}>
      <span className={styles.teams}>{match.homeTeamName} <span className={styles.secondary}>vs</span> {match.awayTeamName}</span>
      <span className={match.sets ? styles.score : styles.secondary}>{match.sets
        ? <>{formatScore(match.sets)}{match.forfeit && " Forfeit"}</>
        : match.courtName ? <>Assigned to <span className={styles.court}>{match.courtName}</span></> : "No result yet"}</span>
      <span className={styles.secondary}>{match.group}{showRound && match.roundNumber !== null && `, Round ${match.roundNumber}`}</span>
    </li>)}
  </ul>;
}
