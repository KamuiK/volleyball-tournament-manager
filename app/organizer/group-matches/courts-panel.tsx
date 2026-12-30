import { Badge } from "@/app/organizer/setup-ui";
import type { loadCourtAvailability } from "@/src/tournament/court-availability";
import styles from "./group-matches.module.css";

export function CourtsPanel({ courts }: { courts: Awaited<ReturnType<typeof loadCourtAvailability>> }) {
  const freeCount = courts.filter((court) => !court.occupied).length;
  return <section className={styles.panelSection} aria-labelledby="courts-heading">
    <h2 id="courts-heading">Courts</h2>
    <p>{courts.length === 0
      ? "No courts yet. Add one in tournament setup."
      : freeCount === 0
        ? "All courts are occupied. Save a result or remove an assignment to free a court."
        : `${freeCount} of ${courts.length} free`}</p>
    {courts.length > 0 && <ul className={styles.courtList} aria-label="Court availability">
      {courts.map((court) => <li key={court.id}>
        <span className={styles.courtListHead}><strong>{court.name}</strong><Badge tone={court.occupied ? "neutral" : "success"}>{court.occupied ? "Occupied" : "Free"}</Badge></span>
        {court.assignedMatch && <span className={styles.courtMatch}>{court.assignedMatch.homeTeamName} vs {court.assignedMatch.awayTeamName}<small>{court.assignedMatch.group}{court.assignedMatch.roundNumber !== null && `, Round ${court.assignedMatch.roundNumber}`}</small></span>}
      </li>)}
    </ul>}
  </section>;
}
