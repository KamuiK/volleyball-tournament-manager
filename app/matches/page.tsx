import type { Metadata } from "next";
import { tryLoadPublicSnapshot } from "@/src/tournament/public-data";
import { MatchesView } from "./view";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata: Metadata = { title: "Matches and results | Volleyball Tournament Manager" };

export default async function MatchesPage() {
  return <MatchesView initial={await tryLoadPublicSnapshot("matches")} />;
}
