"use client";

import { LivePage } from "@/app/_public/live-page";
import styles from "@/app/_public/public.module.css";
import type { PublicSnapshot } from "@/src/tournament/public-data";
import { UpcomingGamesList } from "./games-list";

export function UpcomingGamesView({ initial }: { initial: PublicSnapshot<"upcoming"> | null }) {
  return <LivePage section="upcoming" initial={initial}>{({ games }) => games.length === 0
    ? <p className={styles.empty}>No games are assigned to a court right now.</p>
    : <UpcomingGamesList games={games} />}</LivePage>;
}
