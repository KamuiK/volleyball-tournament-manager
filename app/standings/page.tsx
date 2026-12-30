import type { Metadata } from "next";
import { loadPublicStandings } from "@/src/tournament/group-results";
import { StandingsView } from "./view";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata: Metadata = { title: "Group standings and results | Volleyball Tournament Manager" };

export default async function StandingsPage() {
  return <StandingsView data={await loadPublicStandings()} />;
}
