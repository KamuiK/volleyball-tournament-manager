import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/src/auth/authorization", () => ({ requireOrganizer: vi.fn() }));
vi.mock("@/src/tournament/test-data", () => ({ fillOpenResults: vi.fn(), fillSetup: vi.fn() }));

import { fillOpenResultsAction, fillSetupAction } from "@/app/organizer/test-actions";
import { TestHelpers } from "@/app/organizer/test-helpers";
import { requireOrganizer } from "@/src/auth/authorization";
import { validateGroupScore } from "@/src/tournament/group-scoring";
import { validateKnockoutScore } from "@/src/tournament/knockout-scoring";
import { fillOpenResults, fillSetup } from "@/src/tournament/test-data";
import { getRandomScore } from "@/src/tournament/test-scores";

beforeEach(() => { vi.resetAllMocks(); });
afterEach(() => { vi.unstubAllEnvs(); });

it("creates only valid random scores", () => {
  for (let run = 0; run < 2000; run++) {
    expect(validateGroupScore(getRandomScore(false)).ok).toBe(true);
    expect(validateKnockoutScore(getRandomScore(true)).ok).toBe(true);
  }
});

describe("test helper actions", () => {
  it("write nothing on a normal production build, even for an organizer", async () => {
    expect(TestHelpers).toBeNull();
    for (const [environment, setting] of [["production", ""], ["production", "false"], ["test", ""]]) {
      vi.stubEnv("NODE_ENV", environment);
      vi.stubEnv("NEXT_PUBLIC_TEST_HELPERS", setting);
      expect(await fillSetupAction(12)).toMatchObject({ ok: false });
      expect(await fillOpenResultsAction()).toMatchObject({ ok: false });
    }
    expect(fillSetup).not.toHaveBeenCalled();
    expect(fillOpenResults).not.toHaveBeenCalled();
  });

  it("work on a test site, but only for an organizer", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_TEST_HELPERS", "true");
    vi.mocked(requireOrganizer).mockRejectedValueOnce(new Error("redirect:/login"));
    await expect(fillSetupAction(12)).rejects.toThrow("redirect:/login");
    expect(fillSetup).not.toHaveBeenCalled();
    vi.mocked(fillSetup).mockResolvedValue({ ok: true });
    expect(await fillSetupAction(12)).toEqual({ ok: true });
  });

  it("require an organizer and a supported team count in development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.mocked(requireOrganizer).mockRejectedValueOnce(new Error("redirect:/login"));
    await expect(fillOpenResultsAction()).rejects.toThrow("redirect:/login");
    expect(await fillSetupAction(13 as never)).toMatchObject({ ok: false });
    expect(fillSetup).not.toHaveBeenCalled();
    vi.mocked(fillSetup).mockResolvedValue({ ok: true });
    vi.mocked(fillOpenResults).mockRejectedValue(new Error("connection lost"));
    expect(await fillSetupAction(11)).toEqual({ ok: true });
    expect(fillSetup).toHaveBeenCalledWith(11);
    expect(await fillOpenResultsAction()).toMatchObject({ ok: false });
  });
});
