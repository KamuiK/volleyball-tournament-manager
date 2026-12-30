import { Badge } from "@/app/organizer/setup-ui";
import type { BracketMatch } from "@/src/tournament/bracket";
import { formatScore } from "@/src/tournament/group-scoring";
import styles from "./bracket.module.css";

/** Semifinals and final: side by side when there is room, otherwise in playing order. */
export function Bracket({ semifinals, final, headingLevel: Heading }: { semifinals: BracketMatch[]; final: BracketMatch; headingLevel: "h2" | "h3" }) {
  return <div className={styles.container}><ol className={styles.bracket} aria-label="Knockout bracket">
    {[...semifinals, final].map((match) => <li key={match.name} className={match === final ? styles.final : styles.semifinal}>
      <article className={styles.match} aria-label={match.name}>
        <Heading>{match.name}</Heading>
        <ul className={styles.sides} aria-label={`${match.name} teams`}>
          {(["home", "away"] as const).map((side) => <li key={side}>
            <span className={styles.slot}>{match[side].slot}</span>
            <span className={match[side].teamName ? styles.team : styles.unknown}>{match[side].teamName ?? "To be determined"}</span>
            {match.winner === side && <Badge tone="success">Winner</Badge>}
          </li>)}
        </ul>
        <p className={styles.result}>{match.sets ? <><span className="sr-only">Result: </span>{formatScore(match.sets)}{match.forfeit && " Forfeit"}</> : "No result yet"}</p>
      </article>
    </li>)}
  </ol></div>;
}
