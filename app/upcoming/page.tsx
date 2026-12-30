import type { Metadata } from "next";
import { loadUpcomingGames } from "@/src/tournament/upcoming-games";
import { UpcomingGamesView } from "./view";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata: Metadata = { title: "Upcoming games | Volleyball Tournament Manager" };

export default async function UpcomingGamesPage() {
  return <UpcomingGamesView data={await loadUpcomingGames()} />;
}
