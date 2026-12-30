import { InlineMessage, LinkButton } from "@/app/organizer/setup-ui";
import type { loadGroupMatches } from "@/src/tournament/group-matches";
import { StandingsKey, StandingsTable } from "@/app/standings/standings-table";
import { MatchRow } from "./match-row";
import { SemifinalsSection } from "./semifinals";
import { MatchesShell } from "./shell";
import styles from "./matches.module.css";

type GroupMatchesData = NonNullable<Awaited<ReturnType<typeof loadGroupMatches>>>;

const rules = [
  "Each court holds one uncompleted match.",
  "Each team can be on one court at a time.",
  "Matches can move to a free court only.",
  "Saving a result frees the court and both teams.",
  "Results do not need a court assignment first.",
  "A forfeit counts as 2–0 with 21–0, 21–0.",
  "Round order does not restrict when matches are played."
];

export function GroupMatchesView({ data }: { data: GroupMatchesData }) {
  const started = data.tournament.currentStage !== "setup";
  const canAssign = data.tournament.currentStage === "groups";
  const courtOptions = data.courts.map(({ id, name, occupied }) => ({ id, name, occupied }));
  const allCompleted = data.rounds.every((round) => round.matches.every((match) => match.resultType !== "unplayed"));
  return <MatchesShell
    tab="groups" tournament={data.tournament} courts={data.courts}
    description="Round order is guidance only. Matches may be played in any order."
    rulesTitle="Match rules" rules={rules}
    links={started && data.rounds.length > 0 && <><LinkButton href="#standings">Standings</LinkButton><LinkButton href="#semifinals">Semifinals</LinkButton></>}
  >
    {!started ? <section className="plain-section" aria-labelledby="not-started-heading">
      <div className="section-head"><div className="section-head__copy"><h2 id="not-started-heading">Group stage not started</h2><p>Start the group stage from tournament setup to create and view persisted pairings.</p></div></div>
      <p className="empty-copy"><LinkButton href="/organizer">Go to tournament setup</LinkButton></p>
    </section> : data.rounds.length === 0 ? <section className="plain-section" aria-labelledby="matches-empty-heading">
      <div className="section-head"><div className="section-head__copy"><h2 id="matches-empty-heading">No group matches available</h2><p>The group stage has started, but no persisted group matches were found.</p></div></div>
    </section> : <section className="plain-section" aria-labelledby="rounds-heading">
      <div className="section-head"><div className="section-head__copy"><h2 id="rounds-heading">Rounds</h2><p>Choose a free court to assign or move a match, and enter the result when it is finished. In a five-team group, the team without a match in a round is refereeing.</p></div></div>
      {allCompleted && <InlineMessage tone="success">All group matches are completed.</InlineMessage>}
      <div className={styles.roundList}>
        {data.rounds.map((round) => <section key={round.roundNumber} className={styles.round} aria-labelledby={`round-${round.roundNumber}`}>
          <header className={styles.roundHeader}><h3 id={`round-${round.roundNumber}`}>Round {round.roundNumber}</h3><span>{round.matches.length} {round.matches.length === 1 ? "match" : "matches"}</span></header>
          <ul className={styles.matchList} aria-label={`Round ${round.roundNumber} matches`}>
            {round.matches.map((match) => <MatchRow key={match.id} match={match} courts={courtOptions} canAssign={canAssign} />)}
          </ul>
          {round.byes.map((bye) => <p key={`${bye.group}-${bye.teamName}`} className={styles.byeLine}><strong>{bye.group === "Group B" ? "B" : "A"}</strong><span>{bye.teamName} is refereeing</span></p>)}
        </section>)}
      </div>
    </section>}
    {started && data.rounds.length > 0 && <section id="standings" className="plain-section" aria-labelledby="standings-heading">
      <div className="section-head"><div className="section-head__copy"><h2 id="standings-heading">Standings</h2><p>Provisional until every match in the group is completed.</p></div></div>
      <div className={styles.roundList}>{data.standings.map((standings) => <StandingsTable key={standings.group} standings={standings} />)}</div>
      <StandingsKey />
    </section>}
    {started && data.rounds.length > 0 && <SemifinalsSection standings={data.standings} semifinals={data.semifinals} open={canAssign} />}
  </MatchesShell>;
}
