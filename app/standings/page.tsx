import type { Metadata } from "next";
import { tryLoadPublicSnapshot } from "@/src/tournament/public-data";
import { StandingsView } from "./view";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata: Metadata = { title: "Group standings and results | Volleyball Tournament Manager" };

export default async function StandingsPage() {
  return <StandingsView initial={await tryLoadPublicSnapshot("standings")} />;
}
