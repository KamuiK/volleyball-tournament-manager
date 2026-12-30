"use client";

import Link from "next/link";
import { LivePage } from "@/app/_public/live-page";
import styles from "@/app/_public/public.module.css";
import { Badge } from "@/app/organizer/setup-ui";
import type { PublicSnapshot } from "@/src/tournament/public-data";

export function GroupsView({ initial }: { initial: PublicSnapshot<"groups"> | null }) {
  return <LivePage section="groups" initial={initial}>{({ started, groups }) => !started
    ? <p className={styles.empty}>The groups are shown once the group stage starts.</p>
    : <div className={styles.sections}>
      {groups.map(({ group, provisional, rows }) => {
        const headingId = `group-${group === "Group B" ? "b" : "a"}`;
        const hasResults = rows.some((row) => row.played > 0);
        return <section key={group} aria-labelledby={headingId}>
          <div className={styles.sectionHead}><h2 id={headingId}>{group}</h2>{hasResults && provisional ? <Badge tone="warning">Provisional</Badge> : <span className={styles.count}>{rows.length} {rows.length === 1 ? "team" : "teams"}</span>}</div>
          <ul className={styles.teamList} aria-label={`${group} teams`}>
            {rows.map((row) => <li key={row.teamName}>
              <span className={styles.teams}>{row.teamName}</span>
              {hasResults && <span className={styles.secondary}>Rank {row.rank}{row.tied && " (tied)"}, {row.tablePoints} {row.tablePoints === 1 ? "point" : "points"}</span>}
            </li>)}
          </ul>
        </section>;
      })}
      <Link className={styles.more} href="/standings">Full standings and results</Link>
    </div>}</LivePage>;
}
