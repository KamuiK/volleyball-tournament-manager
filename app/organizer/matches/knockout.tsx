import { Bracket } from "@/app/bracket/bracket";
import { Placements, PlacementsBadge } from "@/app/bracket/placements";
import { Badge, InlineMessage, LinkButton } from "@/app/organizer/setup-ui";
import type { loadKnockout } from "@/src/tournament/knockout";
import { Finalize } from "./finalize";
import { MatchRow } from "./match-row";
import styles from "./matches.module.css";
import { MatchesShell } from "./shell";
import { StartFinal } from "./start-final";
import { ThirdPlaceSetting } from "./third-place-setting";

type KnockoutData = NonNullable<Awaited<ReturnType<typeof loadKnockout>>>;
type KnockoutRow = KnockoutData["semifinals"][number];

const rules = [
  "Sets 1 and 2 go to 21 with a two-point lead, at most 23 points.",
  "At one set each, a deciding set goes to 11 without a two-point lead.",
  "There are no draws.",
  "Saving a result frees the court and both teams.",
  "Results do not need a court assignment first.",
  "A forfeit counts as 2–0 with 21–0, 21–0."
];

export function KnockoutView({ data }: { data: KnockoutData }) {
  const { semifinals, final, thirdPlace, placements } = data;
  const { thirdPlaceEnabled, currentStage } = data.tournament;
  const finalized = currentStage === "finalized";
  const started = semifinals.length > 0;
  const semifinalsOpen = currentStage === "semifinals";
  const placementRows = placements.rows.map(({ place, joint, team }) => ({ place, joint, teamName: team?.teamName ?? null }));
  const matchList = (label: string, rows: KnockoutRow[]) => <div className={styles.round}><ul className={styles.matchList} aria-label={label}>
    {rows.map(({ open, label: knockoutLabel, id, homeTeamName, awayTeamName, resultType, sets, assignment }) => <MatchRow
      key={id} match={{ id, knockoutLabel, homeTeamName, awayTeamName, resultType, sets, assignment }}
      courts={data.courts.map(({ id: courtId, name, occupied }) => ({ id: courtId, name, occupied }))} canAssign={open}
    />)}
  </ul></div>;

  return <MatchesShell
    tab="knockout" tournament={data.tournament} courts={data.courts}
    description="Assign courts and enter results for the knockout matches, then finalize the placements."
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
      {final ? matchList("Final", [final]) : semifinalsOpen && <StartFinal {...data.finalStatus} thirdPlaceEnabled={thirdPlaceEnabled} />}
    </section>}
    <section className="plain-section" aria-labelledby="third-place-heading">
      <div className="section-head"><div className="section-head__copy"><h2 id="third-place-heading">Third place</h2><p>{thirdPlaceEnabled
        ? `The semifinal losers play for third place.${final ? "" : " The match is created when the final stage starts."}`
        : "Without a match, the semifinal loser with the better point difference in its semifinal is third. If the difference is equal, both are third."}</p></div><Badge tone={thirdPlaceEnabled ? "success" : "neutral"}>{thirdPlaceEnabled ? "Match on" : "Match off"}</Badge></div>
      {thirdPlace && matchList("Third-place match", [thirdPlace])}
      {!finalized && <div className={thirdPlace ? styles.spaced : undefined}><ThirdPlaceSetting enabled={thirdPlaceEnabled} match={thirdPlace} /></div>}
    </section>
    {started && <section className="plain-section" aria-labelledby="placements-heading">
      <div className="section-head"><div className="section-head__copy"><h2 id="placements-heading" tabIndex={-1}>Placements</h2><p>Provisional until the tournament is finalized.</p></div><PlacementsBadge finalized={finalized} rows={placementRows} /></div>
      {finalized && <InlineMessage tone="locked">The tournament is finalized. All results are locked.</InlineMessage>}
      <Placements finalized={finalized} thirdPlaceEnabled={thirdPlaceEnabled} rows={placementRows} differences={placements.differences} />
      {final && !finalized && <div className={styles.spaced}><Finalize rows={placements.rows} blockers={placements.blockers} /></div>}
    </section>}
    <section className="plain-section" aria-labelledby="bracket-heading">
      <div className="section-head"><div className="section-head__copy"><h2 id="bracket-heading">Bracket</h2><p>This is what spectators see on the public bracket page.</p></div></div>
      <Bracket {...data.bracket} headingLevel="h3" />
    </section>
  </MatchesShell>;
}
