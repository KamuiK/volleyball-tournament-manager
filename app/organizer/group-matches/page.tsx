import { requireOrganizer } from "@/src/auth/authorization";
import { loadGroupMatches } from "@/src/tournament/group-matches";
import { GroupMatchesView } from "./view";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function OrganizerGroupMatchesPage() {
  await requireOrganizer();
  const data = await loadGroupMatches();
  return <GroupMatchesView data={data} />;
}
