import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { requireOrganizer, loadGroups, loadKnockout, redirect } = vi.hoisted(() => ({
  requireOrganizer: vi.fn(), loadGroups: vi.fn(), loadKnockout: vi.fn(), redirect: vi.fn()
}));
vi.mock("next/navigation", () => ({ redirect, useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/src/auth/authorization", () => ({ requireOrganizer }));
vi.mock("@/src/tournament/group-matches", () => ({ loadGroupMatches: loadGroups }));
vi.mock("@/src/tournament/knockout", () => ({ loadKnockout }));
vi.mock("@/app/login/actions", () => ({ signOutOrganizer: vi.fn() }));
vi.mock("@/app/organizer/actions", () => ({}));

import OrganizerMatchesPage, { dynamic } from "@/app/organizer/matches/page";
import OrganizerMatchesLoading from "@/app/organizer/matches/loading";
import nextConfig from "@/next.config";
import { buildBracket } from "@/src/tournament/bracket";
import { getPlacements } from "@/src/tournament/placements";

const tournament = (currentStage: string) => ({ id: "tournament", name: "Summer Cup", currentStage });
const knockout = (currentStage: string) => ({ tournament: tournament(currentStage), semifinals: [], final: null, thirdPlace: null, placements: getPlacements([], false), finalStatus: { blockers: [], finalists: null }, bracket: buildBracket([], false), courts: [] });
const open = (stage?: string | string[]) => OrganizerMatchesPage({ searchParams: Promise.resolve({ stage }) });
const tab = (name: string) => within(screen.getByRole("navigation", { name: "Match stages" })).getByRole("link", { name });

describe("organizer matches page", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    redirect.mockImplementation((url: string) => { throw new Error(`redirect:${url}`); });
  });
  afterEach(cleanup);

  it("checks organizer authorization before loading anything", async () => {
    requireOrganizer.mockRejectedValue(new Error("redirect:/login"));
    for (const stage of [undefined, "groups", "knockout"]) await expect(open(stage)).rejects.toThrow("redirect:/login");
    expect(dynamic).toBe("force-dynamic");
    expect(loadGroups).not.toHaveBeenCalled();
    expect(loadKnockout).not.toHaveBeenCalled();
  });

  it.each([
    ["setup", "groups"], ["groups", "groups"], ["semifinals", "knockout"], ["final_stage", "knockout"], ["finalized", "knockout"]
  ])("opens the tab for stage %s when none is named", async (currentStage, expected) => {
    loadKnockout.mockResolvedValue(knockout(currentStage));
    for (const stage of [undefined, "other", ["groups", "knockout"]]) {
      await expect(open(stage)).rejects.toThrow(`redirect:/organizer/matches?stage=${expected}`);
    }
  });

  it("keeps the named tab in every stage and loads only its data", async () => {
    loadGroups.mockResolvedValue({ tournament: tournament("semifinals"), rounds: [], standings: [], semifinals: { blockers: [], pairings: null }, courts: [] });
    render(await open("groups"));
    expect(loadKnockout).not.toHaveBeenCalled();
    expect(tab("Groups")).toHaveAttribute("aria-current", "page");
    expect(tab("Knockout")).not.toHaveAttribute("aria-current");
    expect(tab("Knockout")).toHaveAttribute("href", "/organizer/matches?stage=knockout");
    cleanup();
    loadGroups.mockClear();
    loadKnockout.mockResolvedValue(knockout("groups"));
    render(await open("knockout"));
    expect(loadGroups).not.toHaveBeenCalled();
    expect(tab("Knockout")).toHaveAttribute("aria-current", "page");
    expect(tab("Groups")).toHaveAttribute("href", "/organizer/matches?stage=groups");
    expect(screen.getByRole("region", { name: "Courts" })).toBeInTheDocument();
  });

  it("explains a missing tournament on every address", async () => {
    loadGroups.mockResolvedValue(null);
    loadKnockout.mockResolvedValue(null);
    for (const stage of [undefined, "groups", "knockout"]) {
      render(await open(stage));
      expect(screen.getByRole("heading", { name: "No current tournament" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Go to tournament setup" })).toHaveAttribute("href", "/organizer");
      cleanup();
    }
  });

  it("shows a loading state while saved matches are retrieved", () => {
    render(<OrganizerMatchesLoading />);
    expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Loading saved matches…")).toBeInTheDocument();
  });

  it("redirects the former page addresses to their tabs", async () => {
    expect(await nextConfig.redirects!()).toEqual([
      { source: "/organizer/group-matches", destination: "/organizer/matches?stage=groups", permanent: false },
      { source: "/organizer/knockout", destination: "/organizer/matches?stage=knockout", permanent: false }
    ]);
  });
});
