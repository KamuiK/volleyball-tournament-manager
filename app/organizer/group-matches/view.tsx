import { signOutOrganizer } from "@/app/login/actions";
import { Badge, IconButton, InlineMessage, LinkButton, UiIcon } from "@/app/organizer/setup-ui";
import type { loadGroupMatches } from "@/src/tournament/group-matches";
import { StandingsKey, StandingsTable } from "@/app/standings/standings-table";
import { stageLabels } from "@/src/tournament/stage-labels";
import { MatchRow } from "./match-row";
import { SemifinalsSection } from "./semifinals";
import styles from "./group-matches.module.css";

type GroupMatchesData = NonNullable<Awaited<ReturnType<typeof loadGroupMatches>>>;

export function GroupMatchesView({ data }: { data: GroupMatchesData | null }) {
  if (!data) {
    return <main className="setup-main"><div className="setup-shell">
      <header className="page-head"><div><p className="page-head__eyebrow">Group matches</p><h1>No current tournament</h1><p>Create a tournament and complete setup to see group matches.</p></div></header>
      <div className="workspace"><p className="empty-copy"><LinkButton href="/organizer">Go to tournament setup</LinkButton></p></div>
    </div></main>;
  }

  const started = data.tournament.currentStage !== "setup";
  const canAssign = data.tournament.currentStage === "groups";
  const courtOptions = data.courts.map(({ id, name, occupied }) => ({ id, name, occupied }));
  const allCompleted = data.rounds.every((round) => round.matches.every((match) => match.resultType !== "unplayed"));
  return <main className="setup-main">
    <div className="setup-shell">
      <div className="topbar">
        <div className="brand-mark" aria-hidden="true">VM</div>
        <div className="brand-copy"><strong>Volleyball Tournament Manager</strong><span>Organizer</span></div>
        <form action={signOutOrganizer} className="setup-signout"><IconButton label="Sign out" tooltip="Sign out" type="submit"><UiIcon name="logout" /></IconButton></form>
      </div>
      <header className="page-head">
        <div><p className="page-head__eyebrow">Group matches</p><h1>{data.tournament.name}</h1><p>Round order is guidance only. Matches may be played in any order.</p></div>
        <Badge tone={started ? "success" : "warning"}>{started ? stageLabels[data.tournament.currentStage] : "Not started"}</Badge>
      </header>
      <div className={`workspace ${styles.workspace}`}>
        <div className="workspace__main">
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
        </div>
        <aside className={styles.sidePanel}>
          {started && <CourtsPanel courts={data.courts} />}
          <section className={styles.panelSection} aria-labelledby="rules-heading"><h2 id="rules-heading">Match rules</h2>
            <ul className={styles.rules}>
              <li>Each court holds one uncompleted match.</li>
              <li>Each team can be on one court at a time.</li>
              <li>Matches can move to a free court only.</li>
              <li>Saving a result frees the court and both teams.</li>
              <li>Results do not need a court assignment first.</li>
              <li>Round order does not restrict when matches are played.</li>
            </ul>
            <div className={styles.panelLinks}>
              {started && data.rounds.length > 0 && <><LinkButton href="#standings">Standings</LinkButton><LinkButton href="#semifinals">Semifinals</LinkButton></>}
              <LinkButton href="/organizer">Tournament setup</LinkButton>
            </div>
          </section>
        </aside>
      </div>
    </div>
  </main>;
}

function CourtsPanel({ courts }: { courts: GroupMatchesData["courts"] }) {
  const freeCount = courts.filter((court) => !court.occupied).length;
  return <section className={styles.panelSection} aria-labelledby="courts-heading">
    <h2 id="courts-heading">Courts</h2>
    <p>{courts.length === 0
      ? "No courts yet. Add one in tournament setup."
      : freeCount === 0
        ? "All courts are occupied. Save a result or remove an assignment to free a court."
        : `${freeCount} of ${courts.length} free`}</p>
    {courts.length > 0 && <ul className={styles.courtList} aria-label="Court availability">
      {courts.map((court) => <li key={court.id}>
        <span className={styles.courtListHead}><strong>{court.name}</strong><Badge tone={court.occupied ? "neutral" : "success"}>{court.occupied ? "Occupied" : "Free"}</Badge></span>
        {court.assignedMatch && <span className={styles.courtMatch}>{court.assignedMatch.homeTeamName} vs {court.assignedMatch.awayTeamName}<small>{court.assignedMatch.group}{court.assignedMatch.roundNumber !== null && `, Round ${court.assignedMatch.roundNumber}`}</small></span>}
      </li>)}
    </ul>}
  </section>;
}
