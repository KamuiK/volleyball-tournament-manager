import { tryLoadPublicSnapshot } from "@/src/tournament/public-data";
import { HomeView } from "./view";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function HomePage() {
  return <HomeView initial={await tryLoadPublicSnapshot("home")} />;
}
