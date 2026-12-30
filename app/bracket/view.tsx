"use client";

import { LivePage } from "@/app/_public/live-page";
import publicStyles from "@/app/_public/public.module.css";
import type { PublicSnapshot } from "@/src/tournament/public-data";
import { Bracket } from "./bracket";
import { Placements, PlacementsBadge } from "./placements";
import styles from "./bracket.module.css";

export function BracketView({ initial }: { initial: PublicSnapshot<"bracket"> | null }) {
  return <LivePage section="bracket" initial={initial}>{(data) => <div className={publicStyles.sections}>
    <Bracket semifinals={data.semifinals} final={data.final} thirdPlace={data.thirdPlace} headingLevel="h2" />
    <section aria-labelledby="placements-heading">
      <div className={styles.sectionHead}><h2 id="placements-heading">Placements</h2><PlacementsBadge {...data.placements} /></div>
      <Placements {...data.placements} />
    </section>
  </div>}</LivePage>;
}
