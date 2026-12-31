import { tryLoadPublicSnapshot } from "@/src/tournament/public-data";
import { isPublicSection } from "@/src/tournament/public-sections";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = { "Cache-Control": "no-store" };

/** Public, read-only data for the automatic updates of the public pages. */
export async function GET(_request: Request, { params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!isPublicSection(section)) return Response.json({ message: "Not found." }, { status: 404, headers });
  const snapshot = await tryLoadPublicSnapshot(section);
  return snapshot
    ? Response.json(snapshot, { headers })
    : Response.json({ message: "The data could not be loaded." }, { status: 503, headers });
}
