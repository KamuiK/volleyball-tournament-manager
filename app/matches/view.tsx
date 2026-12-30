"use client";

import { useState } from "react";
import { LivePage } from "@/app/_public/live-page";
import { MatchList } from "@/app/_public/match-list";
import styles from "@/app/_public/public.module.css";
import { Button } from "@/app/organizer/setup-ui";
import type { PublicSnapshot } from "@/src/tournament/public-data";

const filters = ["All", "Group A", "Group B", "Knockout"] as const;

export function MatchesView({ initial }: { initial: PublicSnapshot<"matches"> | null }) {
  // Kept outside the updated content, so a check never resets it.
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  return <LivePage section="matches" initial={initial}>{({ started, rounds, knockout }) => {
    if (!started) return <p className={styles.empty}>The matches are shown once the group stage starts.</p>;
    const inFilter = ({ group }: { group: string }) => filter === "All" || group === filter;
    return <div className={styles.sections}>
      <div className={styles.filters} role="group" aria-label="Show matches of">
        {filters.map((name) => <Button key={name} type="button" aria-pressed={name === filter} onClick={() => setFilter(name)}>{name}</Button>)}
      </div>
      {filter !== "Knockout" && rounds.map((round) => {
        const matches = round.matches.filter(inFilter);
        return <section key={round.roundNumber} aria-labelledby={`round-${round.roundNumber}`}>
          <div className={styles.sectionHead}><h2 id={`round-${round.roundNumber}`}>Round {round.roundNumber}</h2><span className={styles.count}>{matches.length} {matches.length === 1 ? "match" : "matches"}</span></div>
          <MatchList label={`Round ${round.roundNumber} matches`} matches={matches} />
          {round.refereeing.filter(inFilter).map(({ group, teamName }) => <p key={group} className={styles.note}>{group}: {teamName} is refereeing</p>)}
        </section>;
      })}
      {(filter === "All" || filter === "Knockout") && <section aria-labelledby="knockout-heading">
        <div className={styles.sectionHead}><h2 id="knockout-heading">Knockout matches</h2></div>
        {knockout.length === 0
          ? <p className={styles.empty}>The semifinal teams are known once the semifinals start.</p>
          : <MatchList label="Knockout matches" matches={knockout} />}
      </section>}
    </div>;
  }}</LivePage>;
}
