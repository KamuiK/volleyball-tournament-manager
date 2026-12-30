import { Badge } from "@/app/organizer/setup-ui";
import type { loadPublicStandings } from "@/src/tournament/group-results";
import styles from "./standings.module.css";

type GroupStandings = Pick<NonNullable<Awaited<ReturnType<typeof loadPublicStandings>>>["groups"][number], "group" | "provisional" | "rows">;

// Table points come first so they stay visible on phones, where the table scrolls sideways.
const columns = [
  ["Pts", "Table points"],
  ["P", "Played"], ["W", "Wins"], ["D", "Draws"], ["L", "Losses"],
  ["PF", "Points for"], ["PA", "Points against"], ["Diff", "Point difference"]
] as const;

export function formatDifference(value: number) {
  return value > 0 ? `+${value}` : value < 0 ? `−${-value}` : "0";
}

export function StandingsTable({ standings, headingLevel: Heading = "h3" }: { standings: GroupStandings; headingLevel?: "h2" | "h3" }) {
  const { group, provisional, rows } = standings;
  const headingId = `standings-${group === "Group B" ? "b" : "a"}`;
  const hasResults = rows.some((row) => row.played > 0);
  return <section className={styles.group} aria-labelledby={headingId}>
    <header className={styles.groupHeader}><Heading id={headingId}>{group}</Heading>{hasResults && provisional && <Badge tone="warning">Provisional</Badge>}</header>
    {!hasResults ? <p className={styles.note}>No results yet. The table appears after the first saved result.</p> : <>
      <div className={styles.scroll} role="region" aria-label={`${group} standings table`} tabIndex={0}>
        <table className={styles.table}>
          <thead><tr>
            <th scope="col">Rank</th><th scope="col">Team</th>
            {columns.map(([short, full]) => <th key={short} scope="col"><span aria-hidden="true">{short}</span><span className="sr-only">{full}</span></th>)}
          </tr></thead>
          <tbody>{rows.map((row) => <tr key={row.teamName}>
            <td>{row.rank}{row.tied && <span aria-hidden="true">=</span>}{row.tied && <span className="sr-only"> tied</span>}{row.byLot && <><span aria-hidden="true">*</span><span className="sr-only"> decided by drawing lots</span></>}</td>
            <th scope="row">{row.teamName}</th>
            <td className={styles.tablePoints}>{row.tablePoints}</td>
            <td>{row.played}</td><td>{row.wins}</td><td>{row.draws}</td><td>{row.losses}</td>
            <td>{row.pointsFor}</td><td>{row.pointsAgainst}</td><td>{formatDifference(row.difference)}</td>
          </tr>)}</tbody>
        </table>
      </div>
      {rows.some((row) => row.tied) && <p className={styles.note}>= Teams sharing a rank are equal on every criterion before drawing lots.</p>}
      {rows.some((row) => row.byLot) && <p className={styles.note}>* Order decided by drawing lots.</p>}
    </>}
  </section>;
}

export function StandingsKey() {
  return <p className={styles.note}>{columns.map(([short, full]) => `${short}: ${full.toLowerCase()}`).join(" · ")}</p>;
}
