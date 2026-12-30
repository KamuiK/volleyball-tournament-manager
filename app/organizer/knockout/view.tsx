import { signOutOrganizer } from "@/app/login/actions";
import { Bracket } from "@/app/bracket/bracket";
import { CourtsPanel } from "@/app/organizer/group-matches/courts-panel";
import styles from "@/app/organizer/group-matches/group-matches.module.css";
import { MatchRow } from "@/app/organizer/group-matches/match-row";
import { Badge, IconButton, InlineMessage, LinkButton, UiIcon } from "@/app/organizer/setup-ui";
import type { loadKnockout } from "@/src/tournament/knockout";
import { stageLabels } from "@/src/tournament/stage-labels";
import { StartFinal } from "./start-final";

type KnockoutData = NonNullable<Awaited<ReturnType<typeof loadKnockout>>>;
type KnockoutRow = KnockoutData["semifinals"][number];

export function KnockoutView({ data }: { data: KnockoutData | null }) {
  if (!data) {
    return <main className="setup-main"><div className="setup-shell">
      <header className="page-head"><div><p className="page-head__eyebrow">Knockout matches</p><h1>No current tournament</h1><p>Create a tournament and complete setup first.</p></div></header>
      <div className="workspace"><p className="empty-copy"><LinkButton href="/organizer">Go to tournament setup</LinkButton></p></div>
    </div></main>;
  }

  const { semifinals, final } = data;
  const started = semifinals.length > 0;
  const semifinalsOpen = data.tournament.currentStage === "semifinals";
  const matchList = (label: string, rows: KnockoutRow[]) => <div className={styles.round}><ul className={styles.matchList} aria-label={label}>
    {rows.map(({ open, label: knockoutLabel, id, homeTeamName, awayTeamName, resultType, sets, assignment }) => <MatchRow
      key={id} match={{ id, knockoutLabel, homeTeamName, awayTeamName, resultType, sets, assignment }}
      courts={data.courts.map(({ id: courtId, name, occupied }) => ({ id: courtId, name, occupied }))} canAssign={open}
    />)}
  </ul></div>;

  return <main className="setup-main">
    <div className="setup-shell">
      <div className="topbar">
        <div className="brand-mark" aria-hidden="true">VM</div>
        <div className="brand-copy"><strong>Volleyball Tournament Manager</strong><span>Organizer</span></div>
        <form action={signOutOrganizer} className="setup-signout"><IconButton label="Sign out" tooltip="Sign out" type="submit"><UiIcon name="logout" /></IconButton></form>
      </div>
      <header className="page-head">
        <div><p className="page-head__eyebrow">Knockout matches</p><h1>{data.tournament.name}</h1><p>Assign courts and enter results for the semifinals and the final.</p></div>
        <Badge tone={started ? "success" : "warning"}>{stageLabels[data.tournament.currentStage]}</Badge>
      </header>
      <div className={`workspace ${styles.workspace}`}>
        <div className="workspace__main">
          <section className="plain-section" aria-labelledby="semifinals-heading">
            <div className="section-head"><div className="section-head__copy"><h2 id="semifinals-heading">Semifinals</h2><p>{started
              ? "Results can be corrected until the final stage starts."
              : "The semifinals are created when you start them from the group matches page."}</p></div></div>
            {started ? <>
              {!semifinalsOpen && <InlineMessage tone="locked">The semifinals are closed. Their results are locked.</InlineMessage>}
              {matchList("Semifinals", semifinals)}
            </> : <p className="empty-copy"><LinkButton href="/organizer/group-matches#semifinals">Go to group matches</LinkButton></p>}
          </section>
          {started && <section className="plain-section" aria-labelledby="final-heading">
            <div className="section-head"><div className="section-head__copy"><h2 id="final-heading" tabIndex={-1}>Final</h2><p>The winners of the semifinals play the final.</p></div></div>
            {final ? matchList("Final", [final]) : semifinalsOpen && <StartFinal {...data.finalStatus} />}
          </section>}
          <section className="plain-section" aria-labelledby="bracket-heading">
            <div className="section-head"><div className="section-head__copy"><h2 id="bracket-heading">Bracket</h2><p>This is what spectators see on the public bracket page.</p></div></div>
            <Bracket {...data.bracket} headingLevel="h3" />
          </section>
        </div>
        <aside className={styles.sidePanel}>
          {started && <CourtsPanel courts={data.courts} />}
          <section className={styles.panelSection} aria-labelledby="rules-heading"><h2 id="rules-heading">Knockout rules</h2>
            <ul className={styles.rules}>
              <li>Sets 1 and 2 go to 21 with a two-point lead, at most 23 points.</li>
              <li>At one set each, a deciding set goes to 11 without a two-point lead.</li>
              <li>There are no draws.</li>
              <li>Saving a result frees the court and both teams.</li>
              <li>Results do not need a court assignment first.</li>
            </ul>
            <div className={styles.panelLinks}>
              <LinkButton href="/organizer/group-matches">Group matches</LinkButton>
              <LinkButton href="/organizer">Tournament setup</LinkButton>
            </div>
          </section>
        </aside>
      </div>
    </div>
  </main>;
}
