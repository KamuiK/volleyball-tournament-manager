import type { Metadata } from "next";
import { tryLoadPublicSnapshot } from "@/src/tournament/public-data";
import { GroupsView } from "./view";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata: Metadata = { title: "Groups | Volleyball Tournament Manager" };

export default async function GroupsPage() {
  return <GroupsView initial={await tryLoadPublicSnapshot("groups")} />;
}
