"use client";

import Link from "next/link";
import { LivePage } from "@/app/_public/live-page";
import { MatchList } from "@/app/_public/match-list";
import styles from "@/app/_public/public.module.css";
import { Placements, PlacementsBadge } from "@/app/bracket/placements";
import { UpcomingGamesList } from "@/app/upcoming/games-list";
import type { PublicSnapshot } from "@/src/tournament/public-data";

export function HomeView({ initial }: { initial: PublicSnapshot<"home"> | null }) {
  return <LivePage section="home" initial={initial}>{({ games, recentResults, placements }) => <div className={styles.sections}>
    {placements && <section aria-labelledby="placements-heading">
      <div className={styles.sectionHead}><h2 id="placements-heading">Placements</h2><PlacementsBadge {...placements} /></div>
      <Placements {...placements} />
    </section>}
    <section aria-labelledby="upcoming-heading">
      <div className={styles.sectionHead}><h2 id="upcoming-heading">Upcoming games</h2></div>
      {games.length === 0 ? <p className={styles.empty}>No games are assigned to a court right now.</p> : <UpcomingGamesList games={games} />}
    </section>
    <section aria-labelledby="recent-heading">
      <div className={styles.sectionHead}><h2 id="recent-heading">Latest results</h2></div>
      {recentResults.length === 0 ? <p className={styles.empty}>No results yet.</p> : <MatchList label="Latest results" matches={recentResults} showRound />}
      <Link className={styles.more} href="/matches">All matches and results</Link>
    </section>
  </div>}</LivePage>;
}
