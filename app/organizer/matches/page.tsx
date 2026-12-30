import { redirect } from "next/navigation";
import { requireOrganizer } from "@/src/auth/authorization";
import { loadGroupMatches } from "@/src/tournament/group-matches";
import { loadKnockout } from "@/src/tournament/knockout";
import { GroupMatchesView } from "./groups";
import { KnockoutView } from "./knockout";
import { NoTournament } from "./shell";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function OrganizerMatchesPage({ searchParams }: { searchParams: Promise<{ stage?: string | string[] }> }) {
  await requireOrganizer();
  const { stage } = await searchParams;
  if (stage === "groups") {
    const data = await loadGroupMatches();
    return data ? <GroupMatchesView data={data} /> : <NoTournament />;
  }
  const data = await loadKnockout();
  if (!data) return <NoTournament />;
  if (stage === "knockout") return <KnockoutView data={data} />;
  // The URL always names the tab, so a refresh after a stage change never switches it.
  const { currentStage } = data.tournament;
  redirect(`/organizer/matches?stage=${currentStage === "setup" || currentStage === "groups" ? "groups" : "knockout"}`);
}
