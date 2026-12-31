import type { Metadata } from "next";
import { tryLoadPublicSnapshot } from "@/src/tournament/public-data";
import { UpcomingGamesView } from "./view";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata: Metadata = { title: "Upcoming games | Volleyball Tournament Manager" };

export default async function UpcomingGamesPage() {
  return <UpcomingGamesView initial={await tryLoadPublicSnapshot("upcoming")} />;
}
