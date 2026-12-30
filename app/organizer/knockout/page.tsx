import { requireOrganizer } from "@/src/auth/authorization";
import { loadKnockout } from "@/src/tournament/knockout";
import { KnockoutView } from "./view";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function OrganizerKnockoutPage() {
  await requireOrganizer();
  return <KnockoutView data={await loadKnockout()} />;
}
