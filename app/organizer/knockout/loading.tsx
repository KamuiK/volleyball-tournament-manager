import { Badge, RowState } from "@/app/organizer/setup-ui";

export default function OrganizerKnockoutLoading() {
  return <main className="setup-main" aria-busy="true"><div className="setup-shell">
    <header className="page-head"><div><p className="page-head__eyebrow">Knockout matches</p><h1>Loading knockout matches</h1><p>Loading saved matches.</p></div><Badge>Loading</Badge></header>
    <div className="workspace"><div className="workspace__main"><RowState state="loading">Loading saved matches…</RowState></div></div>
  </div></main>;
}
