import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { saveResult, refresh } = vi.hoisted(() => ({ saveResult: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/app/organizer/actions", () => ({ assignMatchToCourtAction: vi.fn(), moveMatchToCourtAction: vi.fn(), removeMatchAssignmentAction: vi.fn(), saveGroupResultAction: saveResult }));

import { MatchRow } from "@/app/organizer/group-matches/match-row";

type Match = Parameters<typeof MatchRow>[0]["match"];
const match: Match = { id: "match-1", sequence: 1, group: "Group A", homeTeamName: "Alpine", awayTeamName: "Bears", resultType: "unplayed", sets: null, assignment: null };
const score = (...sets: [number, number][]) => sets.map(([homePoints, awayPoints]) => ({ homePoints, awayPoints }));
const completed: Match = { ...match, resultType: "normal", sets: score([21, 15], [21, 18]) };
const row = (item: Match, canAssign = true) => <MatchRow match={item} courts={[]} canAssign={canAssign} />;
const input = (team: string, set: number) => screen.getByLabelText<HTMLInputElement>(`${team}, set ${set} points`);
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
function fill(values: [string, string, string, string]) {
  [input("Alpine", 1), input("Bears", 1), input("Alpine", 2), input("Bears", 2)].forEach((field, index) => fireEvent.change(field, { target: { value: values[index] } }));
}

describe("group result entry", () => {
  beforeEach(() => { vi.resetAllMocks(); });
  afterEach(cleanup);

  it("saves a new result without confirmation, blocks repeats, and returns focus to the row", async () => {
    let resolve!: (value: { ok: true }) => void;
    saveResult.mockReturnValue(new Promise((done) => { resolve = done; }));
    const { rerender } = render(row(match));
    click("Enter result for Alpine vs Bears");
    expect(input("Alpine", 1)).toHaveFocus();
    fill(["21", "15", "20", "21"]);
    click("Save result");
    fireEvent.submit(screen.getByRole("form", { name: "Result for Alpine vs Bears" }));
    expect(saveResult).toHaveBeenCalledOnce();
    expect(saveResult).toHaveBeenCalledWith("match-1", score([21, 15], [20, 21]), false);
    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
    expect(input("Alpine", 1)).toHaveValue("21");

    await act(async () => { resolve({ ok: true }); });
    rerender(row({ ...completed, sets: score([21, 15], [20, 21]) }));
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
    expect(screen.getByText("Saved")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Correct result for Alpine vs Bears" })).toHaveFocus();
  });

  it("shows what a correction did to a recorded lot outcome after the form closes", async () => {
    saveResult.mockResolvedValue({ ok: true, notice: "The recorded lot outcome for Group A was deleted." });
    render(row(completed));
    click("Correct result for Alpine vs Bears");
    fill(["21", "15", "21", "19"]);
    click("Save result");
    click("Confirm");
    expect(await screen.findByText("The recorded lot outcome for Group A was deleted.")).toBeInTheDocument();
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });

  it("explains invalid and missing scores beside the set without calling the server", () => {
    render(row(match));
    click("Enter result for Alpine vs Bears");
    fill(["21", "15", "22", "20"]);
    click("Save result");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter whole numbers from 0 to 21");
    expect(input("Alpine", 1)).toBeValid();
    expect(input("Alpine", 2)).toBeInvalid();
    expect(input("Alpine", 2)).toHaveFocus();
    expect(input("Alpine", 2)).toHaveValue("22");
    fill(["21", "", "21", "1e"]);
    click("Save result");
    expect(screen.getAllByRole("alert")).toHaveLength(2);
    expect(saveResult).not.toHaveBeenCalled();
  });

  it("keeps the entered scores after a rejected and an unconfirmed save", async () => {
    saveResult.mockResolvedValueOnce({ ok: false, message: "Try again." }).mockRejectedValueOnce(new Error("network"));
    render(row(match));
    click("Enter result for Alpine vs Bears");
    fill(["21", "15", "21", "18"]);
    click("Save result");
    expect(await screen.findByRole("alert")).toHaveTextContent("The result was not saved. Try again.");
    expect(refresh).toHaveBeenCalledOnce();
    expect(input("Bears", 2)).toHaveValue("18");
    click("Save result");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Could not confirm that the result of Alpine vs Bears was saved."));
    expect(input("Bears", 2)).toHaveValue("18");
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  it("confirms a correction with the old and new result", async () => {
    saveResult.mockResolvedValue({ ok: true });
    render(row(completed));
    click("Correct result for Alpine vs Bears");
    expect(input("Bears", 1)).toHaveValue("15");
    fireEvent.change(input("Bears", 1), { target: { value: "16" } });
    click("Save result");
    expect(saveResult).not.toHaveBeenCalled();
    expect(screen.getByText(/2–0 \(21–15, 21–18\), with 2–0 \(21–16, 21–18\)\?/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    click("Confirm");
    await waitFor(() => expect(saveResult).toHaveBeenCalledWith("match-1", score([21, 16], [21, 18]), true));
  });

  it("drops the confirmation when a score changes, and cancel discards the edit", () => {
    render(row(completed));
    click("Correct result for Alpine vs Bears");
    click("Save result");
    expect(screen.getByRole("group", { name: /^Confirm/ })).toBeInTheDocument();
    fireEvent.change(input("Bears", 1), { target: { value: "3" } });
    expect(screen.queryByRole("group", { name: /^Confirm/ })).not.toBeInTheDocument();
    click("Cancel");
    expect(saveResult).not.toHaveBeenCalled();
    click("Correct result for Alpine vs Bears");
    expect(input("Bears", 1)).toHaveValue("15");
  });

  it("asks for confirmation once a refresh shows that a result already exists", async () => {
    saveResult.mockResolvedValueOnce({ ok: false, message: "This match already has a saved result." });
    const { rerender } = render(row(match));
    click("Enter result for Alpine vs Bears");
    fill(["21", "3", "21", "4"]);
    click("Save result");
    await screen.findByRole("alert");
    rerender(row(completed));
    expect(input("Bears", 1)).toHaveValue("3");
    click("Save result");
    expect(screen.getByText(/Replace the saved result/)).toBeInTheDocument();
    expect(saveResult).toHaveBeenCalledOnce();
  });

  it("keeps entered scores visible but not savable when the stage closes, and offers no entry afterwards", () => {
    const { rerender } = render(row(match));
    click("Enter result for Alpine vs Bears");
    fill(["21", "15", "21", "18"]);
    rerender(row(match, false));
    expect(screen.getByText(/The group stage is closed/)).toBeInTheDocument();
    expect(input("Bears", 2)).toHaveValue("18");
    expect(screen.getByRole("button", { name: "Save result" })).toBeDisabled();
    click("Cancel");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
