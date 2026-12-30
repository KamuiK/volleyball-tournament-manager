import type { Metadata } from "next";
import { tryLoadPublicSnapshot } from "@/src/tournament/public-data";
import { BracketView } from "./view";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata: Metadata = { title: "Knockout bracket | Volleyball Tournament Manager" };

export default async function BracketPage() {
  return <BracketView initial={await tryLoadPublicSnapshot("bracket")} />;
}
