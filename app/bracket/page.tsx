import type { Metadata } from "next";
import { loadPublicBracket } from "@/src/tournament/knockout";
import { BracketView } from "./view";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata: Metadata = { title: "Knockout bracket | Volleyball Tournament Manager" };

export default async function BracketPage() {
  return <BracketView data={await loadPublicBracket()} />;
}
