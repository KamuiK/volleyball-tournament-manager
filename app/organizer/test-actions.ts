"use server";

import { revalidatePath } from "next/cache";
import { requireOrganizer } from "@/src/auth/authorization";
import type { ActionResult } from "@/src/tournament/setup";
import { fillOpenResults, fillSetup } from "@/src/tournament/test-data";

/** Works only under `next dev`. Production builds do not include the buttons, and this refuses in any case. */
async function runHelper(helper: () => Promise<ActionResult>): Promise<ActionResult> {
  await requireOrganizer();
  if (process.env.NODE_ENV !== "development") return { ok: false, message: "Test helpers are available only in development." };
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
