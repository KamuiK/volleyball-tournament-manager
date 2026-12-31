import { Badge, RowState } from "@/app/organizer/setup-ui";

export default function OrganizerResetLoading() {
  return <main className="setup-main" aria-busy="true"><div className="setup-shell">
    <header className="page-head"><div><p className="page-head__eyebrow">Reset</p><h1>Loading reset options</h1><p>Loading the current tournament.</p></div><Badge>Loading</Badge></header>
    <p className="empty-copy"><RowState state="loading">Loading…</RowState></p>
  </div></main>;
}
