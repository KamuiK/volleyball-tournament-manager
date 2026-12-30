import { Badge, RowState } from "@/app/organizer/setup-ui";
import styles from "./matches.module.css";

export default function OrganizerMatchesLoading() {
  return <main className="setup-main" aria-busy="true"><div className="setup-shell">
    <header className="page-head"><div><p className="page-head__eyebrow">Matches</p><h1>Loading matches</h1><p>Loading saved matches and results.</p></div><Badge>Loading</Badge></header>
    <div className="workspace"><div className="workspace__main">
      <ul className={styles.loadingList}><li><span className={styles.loadingLine} /><RowState state="loading">Loading saved matches…</RowState></li></ul>
    </div></div>
  </div></main>;
}
