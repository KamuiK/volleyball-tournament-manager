import { Bracket } from "@/app/bracket/bracket";
import { InlineMessage, LinkButton } from "@/app/organizer/setup-ui";
import type { loadKnockout } from "@/src/tournament/knockout";
import { MatchRow } from "./match-row";
import styles from "./matches.module.css";
import { MatchesShell } from "./shell";
import { StartFinal } from "./start-final";

type KnockoutData = NonNullable<Awaited<ReturnType<typeof loadKnockout>>>;
type KnockoutRow = KnockoutData["semifinals"][number];

const rules = [
  "Sets 1 and 2 go to 21 with a two-point lead, at most 23 points.",
  "At one set each, a deciding set goes to 11 without a two-point lead.",
  "There are no draws.",
  "Saving a result frees the court and both teams.",
  "Results do not need a court assignment first."
];

export function KnockoutView({ data }: { data: KnockoutData }) {
  const { semifinals, final } = data;
  const started = semifinals.length > 0;
  const semifinalsOpen = data.tournament.currentStage === "semifinals";
  const matchList = (label: string, rows: KnockoutRow[]) => <div className={styles.round}><ul className={styles.matchList} aria-label={label}>
    {rows.map(({ open, label: knockoutLabel, id, homeTeamName, awayTeamName, resultType, sets, assignment }) => <MatchRow
      key={id} match={{ id, knockoutLabel, homeTeamName, awayTeamName, resultType, sets, assignment }}
      courts={data.courts.map(({ id: courtId, name, occupied }) => ({ id: courtId, name, occupied }))} canAssign={open}
    />)}
  </ul></div>;

  return <MatchesShell
    tab="knockout" tournament={data.tournament} courts={data.courts}
    description="Assign courts and enter results for the semifinals and the final."
    rulesTitle="Knockout rules" rules={rules}
  >
    <section className="plain-section" aria-labelledby="semifinals-heading">
      <div className="section-head"><div className="section-head__copy"><h2 id="semifinals-heading">Semifinals</h2><p>{started
        ? "Results can be corrected until the final stage starts."
        : "The semifinals are created when you start them from the Groups tab."}</p></div></div>
      {started ? <>
        {!semifinalsOpen && <InlineMessage tone="locked">The semifinals are closed. Their results are locked.</InlineMessage>}
        {matchList("Semifinals", semifinals)}
      </> : <p className="empty-copy"><LinkButton href="/organizer/matches?stage=groups#semifinals">Go to group matches</LinkButton></p>}
    </section>
    {started && <section className="plain-section" aria-labelledby="final-heading">
      <div className="section-head"><div className="section-head__copy"><h2 id="final-heading" tabIndex={-1}>Final</h2><p>The winners of the semifinals play the final.</p></div></div>
      {final ? matchList("Final", [final]) : semifinalsOpen && <StartFinal {...data.finalStatus} />}
    </section>}
    <section className="plain-section" aria-labelledby="bracket-heading">
      <div className="section-head"><div className="section-head__copy"><h2 id="bracket-heading">Bracket</h2><p>This is what spectators see on the public bracket page.</p></div></div>
      <Bracket {...data.bracket} headingLevel="h3" />
    </section>
  </MatchesShell>;
}
