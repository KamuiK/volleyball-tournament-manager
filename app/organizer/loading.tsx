import { Badge, RowState, UiIcon } from "@/app/organizer/setup-ui";

export default function OrganizerLoading() {
  return <main className="setup-main" aria-busy="true">
    <div className="setup-shell">
      <div className="topbar"><div className="brand-mark" aria-hidden="true">VM</div><div className="brand-copy"><strong>Volleyball Tournament Manager</strong><span>Organizer</span></div></div>
      <header className="page-head"><div><p className="page-head__eyebrow">Tournament setup</p><h1>Loading tournament setup</h1><p>Loading teams, groups, and courts.</p></div><Badge tone="neutral">Loading</Badge></header>
      <div className="workspace">
        <div className="workspace__main">
          {(["Teams", "Courts"] as const).map((section) => <section className="plain-section" key={section} aria-label={`${section} loading`}>
            <div className="section-head"><h2>{section}</h2><RowState state="loading">Loading…</RowState></div>
            <ul className="divided-list loading-list" aria-label={`Loading ${section.toLowerCase()}`}>
              <li className="loading-row">{section === "Courts" && <span className="row-symbol"><UiIcon name="court" /></span>}<span className="loading-line" /><RowState state="loading">Loading…</RowState></li>
            </ul>
          </section>)}
        </div>
        <aside className="readiness-panel" aria-label="Readiness loading"><div className="readiness-panel__title"><span className="ready-mark"><UiIcon name="alert" /></span><div><h2>Checking setup</h2><p>Loading readiness requirements.</p></div></div></aside>
      </div>
    </div>
  </main>;
}
