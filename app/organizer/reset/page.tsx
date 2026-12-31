import { requireOrganizer } from "@/src/auth/authorization";
import { loadResetSummary } from "@/src/tournament/resets";
import { ResetView } from "./view";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function OrganizerResetPage() {
  await requireOrganizer();
  // One component for every state: it still shows the outcome after a reset removed the tournament.
  return <ResetView summary={await loadResetSummary()} />;
}
