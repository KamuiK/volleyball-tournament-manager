import { signOutOrganizer } from "@/app/login/actions";
import { Badge, IconButton, LinkButton, UiIcon } from "@/app/organizer/setup-ui";
import type { loadGroupMatches } from "@/src/tournament/group-matches";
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
  return <main className="setup-main">
    <div className="setup-shell">
      <div className="topbar">
        <div className="brand-mark" aria-hidden="true">VM</div>
        <div className="brand-copy"><strong>Volleyball Tournament Manager</strong><span>Organizer</span></div>
        <form action={signOutOrganizer} className="setup-signout"><IconButton label="Sign out" tooltip="Sign out" type="submit"><UiIcon name="logout" /></IconButton></form>
      </div>
      <header className="page-head">
        <div><p className="page-head__eyebrow">Group matches</p><h1>{data.tournament.name}</h1><p>Round order is guidance only. Matches may be played in any order.</p></div>
        <Badge tone={started ? "success" : "warning"}>{started ? "Group stage" : "Not started"}</Badge>
      </header>
      <div className="workspace">
        <div className="workspace__main">
          {!started ? <section className="plain-section" aria-labelledby="not-started-heading">
            <div className="section-head"><div className="section-head__copy"><h2 id="not-started-heading">Group stage not started</h2><p>Start the group stage from tournament setup to create and view persisted pairings.</p></div></div>
            <p className="empty-copy"><LinkButton href="/organizer">Go to tournament setup</LinkButton></p>
          </section> : data.rounds.length === 0 ? <section className="plain-section" aria-labelledby="matches-empty-heading">
            <div className="section-head"><div className="section-head__copy"><h2 id="matches-empty-heading">No group matches available</h2><p>The group stage has started, but no persisted group matches were found.</p></div></div>
          </section> : <section className="plain-section" aria-labelledby="rounds-heading">
            <div className="section-head"><div className="section-head__copy"><h2 id="rounds-heading">Rounds</h2><p>Teams absent from a five-team group round are shown as having a bye.</p></div></div>
            <div className={styles.roundList}>
              {data.rounds.map((round) => <section key={round.roundNumber} className={styles.round} aria-labelledby={`round-${round.roundNumber}`}>
                <header className={styles.roundHeader}><h3 id={`round-${round.roundNumber}`}>Round {round.roundNumber}</h3><span>{round.matches.length} {round.matches.length === 1 ? "match" : "matches"}</span></header>
                <ul className={styles.matchList} aria-label={`Round ${round.roundNumber} matches`}>
                  {round.matches.map((match) => <li className={styles.matchRow} key={match.id}>
                    <span className={styles.teams}><span>{match.homeTeamName}</span><span className={styles.vs}>vs</span><span>{match.awayTeamName}</span></span>
                    <span className={`${styles.groupBadge} ${match.group === "Group B" ? styles.groupB : styles.groupA}`}><span className="sr-only">Group </span>{match.group === "Group B" ? "B" : "A"}</span>
                  </li>)}
                </ul>
                {round.byes.map((bye) => <p key={`${bye.group}-${bye.teamName}`} className={styles.byeLine}><strong>{bye.group === "Group B" ? "B" : "A"}</strong><span>{bye.teamName} has a bye</span></p>)}
              </section>)}
            </div>
          </section>}
        </div>
        <aside className={styles.rulesPanel} aria-label="Group match rules"><h2>Group match order</h2><p>Each team plays every other team in its group once. Round and sequence order do not restrict when matches are played.</p><LinkButton href="/organizer">Tournament setup</LinkButton></aside>
      </div>
    </div>
  </main>;
}
