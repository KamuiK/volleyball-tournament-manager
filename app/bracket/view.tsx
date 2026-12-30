import type { ReactNode } from "react";
import type { loadPublicBracket } from "@/src/tournament/knockout";
import { Bracket } from "./bracket";
import { Placements, PlacementsBadge } from "./placements";
import styles from "./bracket.module.css";

type PublicBracket = Awaited<ReturnType<typeof loadPublicBracket>>;

export function BracketShell({ tournamentName, busy, children }: { tournamentName?: string; busy?: boolean; children: ReactNode }) {
  return <main className="setup-main" aria-busy={busy}><div className="setup-shell">
    <header className="page-head"><div>
      <p className="page-head__eyebrow">{tournamentName ?? "Volleyball Tournament Manager"}</p>
      <h1>Knockout bracket</h1>
      <p>The top two teams of each group play the semifinals. The winners play the final.</p>
    </div></header>
    <div className={styles.content}>{children}</div>
  </div></main>;
}

export function BracketView({ data }: { data: PublicBracket }) {
  if (!data) return <BracketShell><p className={styles.empty}>There is no current tournament.</p></BracketShell>;
  return <BracketShell tournamentName={data.tournamentName}>
    <Bracket semifinals={data.semifinals} final={data.final} thirdPlace={data.thirdPlace} headingLevel="h2" />
    <section aria-labelledby="placements-heading">
      <div className={styles.sectionHead}><h2 id="placements-heading">Placements</h2><PlacementsBadge {...data.placements} /></div>
      <Placements {...data.placements} />
    </section>
    <p className={styles.note}>Reload this page to see the latest results.</p>
  </BracketShell>;
}
