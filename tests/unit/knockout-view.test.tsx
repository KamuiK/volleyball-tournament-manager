import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { refresh, requireOrganizer, loadPublic, saveGroup, saveKnockout, startFinal, saveForfeit, setThirdPlace, finalize } = vi.hoisted(() => ({
  refresh: vi.fn(), requireOrganizer: vi.fn(), loadPublic: vi.fn(), saveGroup: vi.fn(), saveKnockout: vi.fn(), startFinal: vi.fn(), saveForfeit: vi.fn(), setThirdPlace: vi.fn(), finalize: vi.fn()
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/src/auth/authorization", () => ({ requireOrganizer }));
vi.mock("@/app/login/actions", () => ({ signOutOrganizer: vi.fn() }));
vi.mock("@/src/tournament/public-data", () => ({ tryLoadPublicSnapshot: loadPublic }));
vi.mock("@/app/organizer/actions", () => ({ assignMatchToCourtAction: vi.fn(), moveMatchToCourtAction: vi.fn(), removeMatchAssignmentAction: vi.fn(), saveGroupResultAction: saveGroup, saveKnockoutResultAction: saveKnockout, startFinalStageAction: startFinal, saveForfeitAction: saveForfeit, setThirdPlaceAction: setThirdPlace, finalizeTournamentAction: finalize }));

import BracketPage, { dynamic as bracketDynamic } from "@/app/bracket/page";
import BracketLoading from "@/app/bracket/loading";
import { KnockoutView } from "@/app/organizer/matches/knockout";
import { buildBracket } from "@/src/tournament/bracket";
import { getPlacements } from "@/src/tournament/placements";

type Data = Parameters<typeof KnockoutView>[0]["data"];
const score = (...sets: [number, number][]) => sets.map(([homePoints, awayPoints]) => ({ homePoints, awayPoints }));
const semifinal = (number: number, homeTeamName: string, awayTeamName: string) => ({
  id: `sf-${number}`, label: `SF${number}`, name: `Semifinal ${number}`, open: true, homeTeamName, awayTeamName, resultType: "unplayed" as const, sets: null, assignment: null
});
const data = {
  tournament: { id: "tournament", name: "Summer Cup", currentStage: "semifinals", thirdPlaceEnabled: false },
  semifinals: [semifinal(1, "Alpine", "Bears"), semifinal(2, "Comets", "Drift")],
  final: null,
  thirdPlace: null,
  placements: getPlacements([], false),
  finalStatus: { blockers: ["Semifinal 1 has no result.", "Semifinal 2 has no result."], finalists: null },
  bracket: buildBracket([], false),
  courts: [{ id: "court-1", name: "Court 1", occupied: false, assignedMatch: null }]
} as unknown as Data;
const ready: Data = { ...data, finalStatus: { blockers: [], finalists: [{ teamId: "a", teamName: "Alpine" }, { teamId: "d", teamName: "Drift" }] } };
const button = (name: string) => screen.getByRole("button", { name });
const fill = (values: Record<string, string>) => Object.entries(values).forEach(([label, value]) => fireEvent.change(screen.getByLabelText(`${label} points`), { target: { value } }));

beforeEach(() => { vi.resetAllMocks(); });
afterEach(cleanup);

describe("organizer knockout tab", () => {
  it("points to the group stage before the semifinals exist", () => {
    render(<KnockoutView data={{ ...data, semifinals: [] }} />);
    expect(screen.getByRole("link", { name: "Go to group matches" })).toHaveAttribute("href", "/organizer/matches?stage=groups#semifinals");
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /final stage|finalize/i })).not.toBeInTheDocument();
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

describe("third place, forfeits, and placements", () => {
  const final = { ...semifinal(3, "Alpine", "Drift"), label: "Final", name: "Final" };
  const thirdPlace = { ...semifinal(4, "Bears", "Comets"), label: "3rd place", name: "Third-place match" };
  const team = (name: string) => ({ teamId: name.toLowerCase(), teamName: name });
  const rows = [1, 2, 3, 3].map((place, index) => ({ place: place as 1, joint: place === 3, team: team(["Alpine", "Drift", "Bears", "Comets"][index]!) }));
  const finalStage: Data = { ...data, tournament: { ...data.tournament, currentStage: "final_stage" }, semifinals: data.semifinals.map((match) => ({ ...match, open: false })), final };
  const enabled: Data = { ...finalStage, tournament: { ...finalStage.tournament, thirdPlaceEnabled: true }, thirdPlace };
  const decided: Data = { ...finalStage, placements: { rows, differences: [{ teamName: "Bears", difference: -4 }, { teamName: "Comets", difference: -4 }], blockers: [] } };

  it("turns the match on without confirmation and off again when nothing is lost", async () => {
    setThirdPlace.mockResolvedValue({ ok: true });
    const { rerender } = render(<KnockoutView data={finalStage} />);
    fireEvent.click(button("Turn on third-place match"));
    await waitFor(() => expect(setThirdPlace).toHaveBeenLastCalledWith(true, false));
    await waitFor(() => expect(button("Turn on third-place match")).toHaveFocus());
    rerender(<KnockoutView data={enabled} />);
    expect(screen.getByRole("list", { name: "Third-place match" })).toHaveTextContent("Bears");
    fireEvent.click(await screen.findByRole("button", { name: "Turn off third-place match" }));
    await waitFor(() => expect(setThirdPlace).toHaveBeenLastCalledWith(false, false));
  });

  it("confirms discarding a saved result or a court assignment, naming what is lost", async () => {
    setThirdPlace.mockResolvedValue({ ok: true });
    const { rerender } = render(<KnockoutView data={{ ...enabled, thirdPlace: { ...thirdPlace, resultType: "normal", sets: score([21, 10], [21, 12]) } }} />);
    fireEvent.click(button("Turn off third-place match"));
    expect(setThirdPlace).not.toHaveBeenCalled();
    expect(screen.getByText(/saved result of Bears vs Comets, 2–0 \(21–10, 21–12\), is discarded/)).toBeInTheDocument();
    fireEvent.click(button("Cancel"));
    expect(button("Turn off third-place match")).toHaveFocus();
    fireEvent.click(button("Turn off third-place match"));
    fireEvent.click(button("Confirm"));
    await waitFor(() => expect(setThirdPlace).toHaveBeenCalledExactlyOnceWith(false, true));
    rerender(<KnockoutView data={{ ...enabled, thirdPlace: { ...thirdPlace, assignment: { courtId: "court-1", courtName: "Court 1", active: true } } }} />);
    fireEvent.click(await screen.findByRole("button", { name: "Turn off third-place match" }));
    expect(screen.getByText(/removed from court “Court 1”/)).toBeInTheDocument();
    fireEvent.click(button("Confirm"));
    await waitFor(() => expect(setThirdPlace).toHaveBeenLastCalledWith(false, false));
  });

  it("records a forfeit separately from scores, only after a team is chosen and confirmed", async () => {
    saveForfeit.mockResolvedValue({ ok: true });
    render(<KnockoutView data={finalStage} />);
    fireEvent.click(button("Enter result for Alpine vs Drift"));
    fireEvent.click(button("Record a forfeit"));
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Alpine" })).toHaveFocus();
    fireEvent.click(button("Save forfeit"));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose the team that forfeits.");
    fireEvent.click(screen.getByRole("radio", { name: "Drift" }));
    fireEvent.click(button("Save forfeit"));
    expect(saveForfeit).not.toHaveBeenCalled();
    expect(screen.getByText(/Record a forfeit by Drift\? Alpine wins 2–0/)).toBeInTheDocument();
    fireEvent.click(button("Confirm"));
    await waitFor(() => expect(saveForfeit).toHaveBeenCalledExactlyOnceWith("sf-3", "away", false));
    await waitFor(() => expect(button("Enter result for Alpine vs Drift")).toHaveFocus());
  });

  it("corrects a forfeit with empty score fields and names it when replacing", () => {
    render(<KnockoutView data={{ ...finalStage, final: { ...final, resultType: "forfeit", sets: score([21, 0], [21, 0]) } }} />);
    fireEvent.click(button("Correct result for Alpine vs Drift"));
    expect(screen.getByLabelText("Alpine, set 1 points")).toHaveValue("");
    fill({ "Alpine, set 1": "21", "Drift, set 1": "10", "Alpine, set 2": "21", "Drift, set 2": "10" });
    fireEvent.click(button("Save result"));
    expect(screen.getByText(/Replace the saved forfeit of Alpine vs Drift, 2–0/)).toBeInTheDocument();
  });

  it("lists what blocks finalizing", () => {
    render(<KnockoutView data={{ ...finalStage, placements: { ...data.placements, blockers: ["The final has no result."] } }} />);
    expect(button("Finalize tournament")).toBeDisabled();
    expect(screen.getByText("The final has no result.")).toBeInTheDocument();
  });

  it("finalizes with the confirmed placements and explains a joint third place", async () => {
    finalize.mockResolvedValue({ ok: true });
    render(<KnockoutView data={decided} />);
    expect(within(screen.getByRole("list", { name: "Placements" })).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["1st placeAlpine", "2nd placeDrift", "Joint 3rd placeBears", "Joint 3rd placeComets"]);
    expect(screen.getByText(/Bears −4, Comets −4\. The difference is equal.*no fourth place/)).toBeInTheDocument();
    fireEvent.click(button("Finalize tournament"));
    expect(finalize).not.toHaveBeenCalled();
    expect(screen.getByText(/Alpine in 1st place, Drift in 2nd place, Bears in joint 3rd place, Comets in joint 3rd place\?.*cannot be reopened/)).toBeInTheDocument();
    fireEvent.click(button("Confirm"));
    await waitFor(() => expect(finalize).toHaveBeenCalledExactlyOnceWith([{ place: 1, teamId: "alpine" }, { place: 2, teamId: "drift" }, { place: 3, teamId: "bears" }, { place: 3, teamId: "comets" }]));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Placements" })).toHaveFocus());
  });

  it("offers no changes once finalized", () => {
    render(<KnockoutView data={{ ...decided, tournament: { ...decided.tournament, currentStage: "finalized" }, final: { ...final, open: false, resultType: "normal", sets: score([21, 10], [21, 10]) } }} />);
    expect(screen.getByText(/The tournament is finalized/)).toBeInTheDocument();
    expect(within(screen.getByRole("main")).getAllByRole("button")).toEqual([button("Sign out")]);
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
    loadPublic.mockResolvedValue({ checkedAt: new Date().toISOString(), tournament: { name: "Summer Cup", stage: "semifinals" }, data: { tournamentName: "Summer Cup", ...buildBracket([match], false), placements: { finalized: false, thirdPlaceEnabled: false, rows: [{ place: 1, joint: false, teamName: null }], differences: null } } });
    render(await BracketPage());
    expect(bracketDynamic).toBe("force-dynamic");
    expect(requireOrganizer).not.toHaveBeenCalled();
    const first = screen.getByRole("article", { name: "Semifinal 1" });
    expect(first).toHaveTextContent("Result: 1–2 (21–15, 15–21, 9–11)");
    expect(within(first).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["A1Alpine", "B2BearsWinner"]);
    expect(screen.getByRole("article", { name: "Semifinal 2" })).toHaveTextContent("No result yet");
    expect(within(screen.getByRole("article", { name: "Final" })).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Winner of semifinal 1Bears", "Winner of semifinal 2To be determined"]);
    expect(loadPublic).toHaveBeenCalledExactlyOnceWith("bracket");
    expect(screen.getAllByRole("button").map((item) => item.textContent)).toEqual(["Refresh"]);
  });

  it("has missing, loading, and error states", async () => {
    loadPublic.mockResolvedValueOnce({ checkedAt: new Date().toISOString(), tournament: null, data: null });
    const { rerender, unmount } = render(await BracketPage());
    expect(screen.getByText("There is no current tournament.")).toBeInTheDocument();
    rerender(<BracketLoading />);
    expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
    unmount();
    loadPublic.mockResolvedValue(null);
    render(await BracketPage());
    expect(screen.getByRole("alert")).toHaveTextContent("This page could not be loaded.");
  });
});
