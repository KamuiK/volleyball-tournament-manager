import Link from "next/link";
import type { ReactNode } from "react";
import { signOutOrganizer } from "@/app/login/actions";
import { Badge, IconButton, LinkButton, UiIcon } from "@/app/organizer/setup-ui";
import { TestHelpers } from "@/app/organizer/test-helpers";
import type { loadCourtAvailability } from "@/src/tournament/court-availability";
import { openMatchStages, stageLabels } from "@/src/tournament/stage-labels";
import { CourtsPanel } from "./courts-panel";
import styles from "./matches.module.css";

const tabs = [{ stage: "groups", label: "Groups" }, { stage: "knockout", label: "Knockout" }] as const;

export function NoTournament() {
  return <main className="setup-main"><div className="setup-shell">
    <header className="page-head"><div><p className="page-head__eyebrow">Matches</p><h1>No current tournament</h1><p>Create a tournament and complete setup to see matches.</p></div></header>
    <div className="workspace"><p className="empty-copy"><LinkButton href="/organizer">Go to tournament setup</LinkButton></p></div>
  </div></main>;
}

/** Page frame shared by both stage tabs. The tabs are links, so each one has its own URL. */
export function MatchesShell({ tab, tournament, courts, description, rulesTitle, rules, links, children }: {
  tab: (typeof tabs)[number]["stage"];
  tournament: { name: string; currentStage: keyof typeof stageLabels };
  courts: Awaited<ReturnType<typeof loadCourtAvailability>>;
  description: string;
  rulesTitle: string;
  rules: string[];
  links?: ReactNode;
  children: ReactNode;
}) {
  const started = tournament.currentStage !== "setup";
  return <main className="setup-main">
    <div className="setup-shell">
      <div className="topbar">
        <div className="brand-mark" aria-hidden="true">VM</div>
        <div className="brand-copy"><strong>Volleyball Tournament Manager</strong><span>Organizer</span></div>
        <form action={signOutOrganizer} className="setup-signout"><IconButton label="Sign out" tooltip="Sign out" type="submit"><UiIcon name="logout" /></IconButton></form>
      </div>
      <header className="page-head">
        <div><p className="page-head__eyebrow">Matches</p><h1>{tournament.name}</h1><p>{description}</p></div>
        <Badge tone={started ? "success" : "warning"}>{started ? stageLabels[tournament.currentStage] : "Not started"}</Badge>
      </header>
      <nav className={styles.tabs} aria-label="Match stages">
        {tabs.map(({ stage, label }) => <Link key={stage} href={`/organizer/matches?stage=${stage}`} aria-current={stage === tab ? "page" : undefined}>{label}</Link>)}
      </nav>
      <div className={`workspace ${styles.workspace}`}>
        <div className="workspace__main">
          {TestHelpers && openMatchStages[tournament.currentStage].length > 0 && <TestHelpers kind="results" />}
          {children}
        </div>
        <aside className={styles.sidePanel}>
          {started && <CourtsPanel courts={courts} />}
          <section className={styles.panelSection} aria-labelledby="rules-heading"><h2 id="rules-heading">{rulesTitle}</h2>
            <ul className={styles.rules}>{rules.map((rule) => <li key={rule}>{rule}</li>)}</ul>
            <div className={styles.panelLinks}>{links}<LinkButton href="/organizer">Tournament setup</LinkButton></div>
          </section>
        </aside>
      </div>
    </div>
  </main>;
}
