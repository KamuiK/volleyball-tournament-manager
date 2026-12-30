import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { refresh, requireOrganizer, load, loadPublic, saveGroup, saveKnockout, startFinal } = vi.hoisted(() => ({
  refresh: vi.fn(), requireOrganizer: vi.fn(), load: vi.fn(), loadPublic: vi.fn(), saveGroup: vi.fn(), saveKnockout: vi.fn(), startFinal: vi.fn()
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/src/auth/authorization", () => ({ requireOrganizer }));
vi.mock("@/app/login/actions", () => ({ signOutOrganizer: vi.fn() }));
vi.mock("@/src/tournament/knockout", () => ({ loadKnockout: load, loadPublicBracket: loadPublic }));
vi.mock("@/app/organizer/actions", () => ({ assignMatchToCourtAction: vi.fn(), moveMatchToCourtAction: vi.fn(), removeMatchAssignmentAction: vi.fn(), saveGroupResultAction: saveGroup, saveKnockoutResultAction: saveKnockout, startFinalStageAction: startFinal }));

import BracketPage, { dynamic as bracketDynamic } from "@/app/bracket/page";
import BracketError from "@/app/bracket/error";
import BracketLoading from "@/app/bracket/loading";
import OrganizerKnockoutPage, { dynamic } from "@/app/organizer/knockout/page";
import OrganizerKnockoutLoading from "@/app/organizer/knockout/loading";
import { KnockoutView } from "@/app/organizer/knockout/view";
import { buildBracket } from "@/src/tournament/bracket";

type Data = NonNullable<Parameters<typeof KnockoutView>[0]["data"]>;
const score = (...sets: [number, number][]) => sets.map(([homePoints, awayPoints]) => ({ homePoints, awayPoints }));
const semifinal = (number: number, homeTeamName: string, awayTeamName: string) => ({
  id: `sf-${number}`, label: `SF${number}`, name: `Semifinal ${number}`, open: true, homeTeamName, awayTeamName, resultType: "unplayed" as const, sets: null, assignment: null
});
const data = {
  tournament: { id: "tournament", name: "Summer Cup", currentStage: "semifinals" },
  semifinals: [semifinal(1, "Alpine", "Bears"), semifinal(2, "Comets", "Drift")],
  final: null,
  finalStatus: { blockers: ["Semifinal 1 has no result.", "Semifinal 2 has no result."], finalists: null },
  bracket: buildBracket([]),
  courts: [{ id: "court-1", name: "Court 1", occupied: false, assignedMatch: null }]
} as unknown as Data;
const ready: Data = { ...data, finalStatus: { blockers: [], finalists: [{ teamId: "a", teamName: "Alpine" }, { teamId: "d", teamName: "Drift" }] } };
const button = (name: string) => screen.getByRole("button", { name });
const fill = (values: Record<string, string>) => Object.entries(values).forEach(([label, value]) => fireEvent.change(screen.getByLabelText(`${label} points`), { target: { value } }));

beforeEach(() => { vi.resetAllMocks(); });
afterEach(cleanup);

describe("organizer knockout page", () => {
  it("checks authorization before loading and explains a missing tournament", async () => {
    requireOrganizer.mockRejectedValueOnce(new Error("redirect:/login"));
    await expect(OrganizerKnockoutPage()).rejects.toThrow("redirect:/login");
    expect(load).not.toHaveBeenCalled();
    load.mockResolvedValue(null);
    render(await OrganizerKnockoutPage());
    expect(dynamic).toBe("force-dynamic");
    expect(screen.getByRole("heading", { name: "No current tournament" })).toBeInTheDocument();
  });

  it("has a loading state", () => {
    render(<OrganizerKnockoutLoading />);
    expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
  });

  it("points to the group stage before the semifinals exist", () => {
    render(<KnockoutView data={{ ...data, semifinals: [] }} />);
    expect(screen.getByRole("link", { name: "Go to group matches" })).toHaveAttribute("href", "/organizer/group-matches#semifinals");
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /final/i })).not.toBeInTheDocument();
    expect(screen.getAllByText("To be determined")).toHaveLength(6);
  });

  it("offers courts and results for open semifinals and lists what blocks the final", () => {
    render(<KnockoutView data={data} />);
    const rows = within(screen.getByRole("list", { name: "Semifinals" })).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("SF1");
    expect(screen.getAllByRole("combobox")).toHaveLength(2);
    expect(button("Start final stage")).toBeDisabled();
    expect(screen.getByText("Semifinal 1 has no result.")).toBeInTheDocument();
  });

  it("starts the final stage with the confirmed finalists only after confirmation", async () => {
    startFinal.mockResolvedValue({ ok: false, message: "The finalists changed." });
    render(<KnockoutView data={ready} />);
    fireEvent.click(button("Start final stage"));
    expect(startFinal).not.toHaveBeenCalled();
    expect(screen.getByText(/Alpine vs Drift in the final\? Both semifinal results are locked.*cannot be reopened/)).toBeInTheDocument();
    expect(button("Cancel")).toHaveFocus();
    fireEvent.click(button("Confirm"));
    await waitFor(() => expect(startFinal).toHaveBeenCalledExactlyOnceWith(["a", "d"]));
    expect(await screen.findByRole("alert")).toHaveTextContent("The finalists changed.");
    expect(refresh).toHaveBeenCalledOnce();
    startFinal.mockResolvedValue({ ok: true });
    fireEvent.click(button("Start final stage"));
    fireEvent.click(button("Confirm"));
    await waitFor(() => expect(screen.getByRole("heading", { level: 2, name: "Final" })).toHaveFocus());
  });

  it("locks the semifinals and opens the final in the final stage", () => {
    const final = { ...semifinal(3, "Alpine", "Drift"), label: "Final", name: "Final" };
    render(<KnockoutView data={{ ...ready, tournament: { ...data.tournament, currentStage: "final_stage" }, semifinals: data.semifinals.map((match) => ({ ...match, open: false, resultType: "normal" as const, sets: score([21, 10], [21, 10]) })), final }} />);
    expect(screen.getByText(/The semifinals are closed/)).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Semifinals" })).queryByRole("button")).not.toBeInTheDocument();
    expect(button("Enter result for Alpine vs Drift")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start final stage" })).not.toBeInTheDocument();
  });
});

describe("knockout result entry", () => {
  const open = () => { render(<KnockoutView data={data} />); fireEvent.click(button("Enter result for Alpine vs Bears")); };

  it("asks for the deciding set only at one set each and saves three sets", async () => {
    saveKnockout.mockResolvedValue({ ok: true });
    open();
    expect(screen.getByText(/Knockout match: two sets to 21/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Alpine, set 3 points")).not.toBeInTheDocument();
    fill({ "Alpine, set 1": "23", "Bears, set 1": "22", "Alpine, set 2": "19", "Bears, set 2": "21" });
    fireEvent.click(button("Save result"));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter whole numbers from 0 to 11");
    expect(screen.getByLabelText("Alpine, set 3 points")).toHaveFocus();
    fill({ "Alpine, set 3": "11", "Bears, set 3": "10" });
    fireEvent.click(button("Save result"));
    await waitFor(() => expect(saveKnockout).toHaveBeenCalledExactlyOnceWith("sf-1", score([23, 22], [19, 21], [11, 10]), false));
    expect(saveGroup).not.toHaveBeenCalled();
  });

  it("never sends a hidden deciding set and rejects a group-only set ending", async () => {
    saveKnockout.mockResolvedValue({ ok: true });
    open();
    fill({ "Alpine, set 1": "21", "Bears, set 1": "10", "Alpine, set 2": "10", "Bears, set 2": "21" });
    fill({ "Alpine, set 3": "11", "Bears, set 3": "3" });
    fill({ "Alpine, set 2": "21", "Bears, set 2": "20" });
    fireEvent.click(button("Save result"));
    expect(screen.getByRole("alert")).toHaveTextContent("two-point lead");
    fill({ "Bears, set 2": "19" });
    fireEvent.click(button("Save result"));
    await waitFor(() => expect(saveKnockout).toHaveBeenCalledExactlyOnceWith("sf-1", score([21, 10], [21, 19]), false));
  });
});

describe("public bracket page", () => {
  it("shows slots, results, and the winner without login or controls", async () => {
    const match = { stage: "semifinals" as const, resultType: "normal" as const, homeTeamId: "1", homeTeamName: "Alpine", awayTeamId: "2", awayTeamName: "Bears", winnerTeamId: "2", sets: score([21, 15], [15, 21], [9, 11]) };
    loadPublic.mockResolvedValue({ tournamentName: "Summer Cup", ...buildBracket([match]) });
    render(await BracketPage());
    expect(bracketDynamic).toBe("force-dynamic");
    expect(requireOrganizer).not.toHaveBeenCalled();
    const first = screen.getByRole("article", { name: "Semifinal 1" });
    expect(first).toHaveTextContent("Result: 1–2 (21–15, 15–21, 9–11)");
    expect(within(first).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["A1Alpine", "B2BearsWinner"]);
    expect(screen.getByRole("article", { name: "Semifinal 2" })).toHaveTextContent("No result yet");
    expect(within(screen.getByRole("article", { name: "Final" })).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Winner of semifinal 1Bears", "Winner of semifinal 2To be determined"]);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("has missing, loading, and error states", async () => {
    loadPublic.mockResolvedValue(null);
    const { rerender } = render(await BracketPage());
    expect(screen.getByText("There is no current tournament.")).toBeInTheDocument();
    rerender(<BracketLoading />);
    expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
    rerender(<BracketError />);
    expect(screen.getByRole("alert")).toHaveTextContent("The bracket could not be loaded.");
  });
});
