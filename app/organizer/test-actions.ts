"use server";

import { revalidatePath } from "next/cache";
import { requireOrganizer } from "@/src/auth/authorization";
import type { ActionResult } from "@/src/tournament/setup";
import { fillOpenResults, fillSetup } from "@/src/tournament/test-data";

/** Works only where the test helpers are shown (see test-helpers.tsx), and refuses everywhere else. */
async function runHelper(helper: () => Promise<ActionResult>): Promise<ActionResult> {
  await requireOrganizer();
  if (!(process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_TEST_HELPERS === "true")) return { ok: false, message: "Test helpers are not available on this site." };
  try {
    const result = await helper();
    if (result.ok) revalidatePath("/", "layout");
    return result;
  } catch {
    return { ok: false, message: "The test data was not saved. Reload and try again." };
  }
}

export async function fillSetupAction(teamCount: 10 | 11 | 12): Promise<ActionResult> {
  return runHelper(async () => [10, 11, 12].includes(teamCount) ? fillSetup(teamCount) : { ok: false, message: "Choose 10, 11, or 12 teams." });
}

export async function fillOpenResultsAction(): Promise<ActionResult> {
  return runHelper(fillOpenResults);
}
