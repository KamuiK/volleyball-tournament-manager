import { Badge, RowState } from "@/app/organizer/setup-ui";
import styles from "./group-matches.module.css";

export default function OrganizerGroupMatchesLoading() {
  return <main className="setup-main" aria-busy="true"><div className="setup-shell">
    <header className="page-head"><div><p className="page-head__eyebrow">Group matches</p><h1>Loading group matches</h1><p>Loading saved pairings.</p></div><Badge>Loading</Badge></header>
    <div className="workspace"><div className="workspace__main"><section className="plain-section" aria-label="Group matches loading">
      <div className="section-head"><h2>Rounds</h2><RowState state="loading">Loading…</RowState></div>
      <ul className={styles.loadingList}><li><span className={styles.loadingLine} /><RowState state="loading">Loading saved matches…</RowState></li></ul>
    </section></div></div>
  </div></main>;
}
