import { Badge } from "@/app/organizer/setup-ui";
import { formatDifference } from "@/app/standings/standings-table";
import { formatPlace } from "@/src/tournament/placements";
import styles from "./bracket.module.css";

export type PlacementsData = {
  finalized: boolean;
  thirdPlaceEnabled: boolean;
  rows: { place: 1 | 2 | 3 | 4; joint: boolean; teamName: string | null }[];
  differences: { teamName: string; difference: number }[] | null;
};

export function PlacementsBadge({ finalized, rows }: Pick<PlacementsData, "finalized" | "rows">) {
  if (finalized) return <Badge tone="success">Final</Badge>;
  return rows.some((row) => row.teamName) ? <Badge tone="warning">Provisional</Badge> : null;
}

/** Places 1 to 4. Nothing below fourth place is ranked. */
export function Placements({ thirdPlaceEnabled, rows, differences }: PlacementsData) {
  return <>
    <ul className={styles.placements} aria-label="Placements">
      {rows.map(({ place, joint, teamName }, index) => <li key={index}>
        <span className={styles.slot}>{formatPlace({ place, joint })}</span>
        <span className={teamName ? styles.team : styles.unknown}>{teamName ?? "To be determined"}</span>
      </li>)}
    </ul>
    <p className={styles.note}>{thirdPlaceEnabled
      ? "The third-place match decides third and fourth place."
      : differences
        ? `No third-place match. Semifinal point difference decides: ${differences.map(({ teamName, difference }) => `${teamName} ${formatDifference(difference)}`).join(", ")}.${rows.some((row) => row.joint) ? " The difference is equal, so both teams are third and there is no fourth place." : ""}`
        : "No third-place match. The semifinal losers are compared by point difference once the final stage starts."}</p>
  </>;
}
