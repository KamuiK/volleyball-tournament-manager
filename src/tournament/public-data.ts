import "server-only";
import { eq } from "drizzle-orm";
import { readSnapshot, type Database } from "@/src/db";
import { tournaments, type Tournament } from "@/src/db/schema";
import { loadPublicStandings } from "@/src/tournament/group-results";
import { loadPublicBracket } from "@/src/tournament/knockout";
import { loadPublicMatches, loadRecentResults } from "@/src/tournament/public-matches";
import type { PublicSection } from "@/src/tournament/public-sections";
import { loadUpcomingGames } from "@/src/tournament/upcoming-games";

type CurrentTournament = Pick<Tournament, "id" | "name" | "currentStage">;

async function loadHome(tx: Database, tournament: CurrentTournament) {
  return {
    games: (await loadUpcomingGames(tx))?.games ?? [],
    recentResults: await loadRecentResults(tx, tournament.id),
    placements: tournament.currentStage === "finalized" ? (await loadPublicBracket(tx))?.placements ?? null : null
  };
}

const loaders = {
  home: loadHome,
  groups: loadPublicStandings,
  matches: loadPublicMatches,
  upcoming: loadUpcomingGames,
  standings: loadPublicStandings,
  bracket: loadPublicBracket
} satisfies Record<PublicSection, (tx: Database, tournament: CurrentTournament) => Promise<unknown>>;

/** Public data: sent to every visitor as JSON. Never add internal IDs here. */
export type PublicSnapshot<S extends PublicSection> = {
  checkedAt: string;
  tournament: { name: string; stage: Tournament["currentStage"] } | null;
  data: Awaited<ReturnType<(typeof loaders)[S]>> | null;
};

/** One section of the current tournament, read from a single database snapshot so a save is never half visible (NFR-04). */
export async function loadPublicSnapshot<S extends PublicSection>(section: S): Promise<PublicSnapshot<S>> {
  return readSnapshot(async (tx) => {
    const checkedAt = new Date().toISOString();
    const [tournament] = await tx.select({ id: tournaments.id, name: tournaments.name, currentStage: tournaments.currentStage })
      .from(tournaments).where(eq(tournaments.isCurrent, true)).limit(1);
    if (!tournament) return { checkedAt, tournament: null, data: null };
    return {
      checkedAt,
      tournament: { name: tournament.name, stage: tournament.currentStage },
      data: await loaders[section](tx, tournament) as PublicSnapshot<S>["data"]
    };
  });
}

/** Null when loading failed, so that the caller can explain it and check again later. */
export async function tryLoadPublicSnapshot<S extends PublicSection>(section: S): Promise<PublicSnapshot<S> | null> {
  try {
    return await loadPublicSnapshot(section);
  } catch (error) {
    console.error(`Public ${section} data could not be loaded.`, error);
    return null;
  }
}
