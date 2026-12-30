import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { assign, move, remove, refresh } = vi.hoisted(() => ({ assign: vi.fn(), move: vi.fn(), remove: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/app/organizer/actions", () => ({ assignMatchToCourtAction: assign, moveMatchToCourtAction: move, removeMatchAssignmentAction: remove, saveGroupResultAction: vi.fn() }));

import { MatchRow } from "@/app/organizer/matches/match-row";

type Props = Parameters<typeof MatchRow>[0];
const match: Props["match"] = {
  id: "match-1", group: "Group A", homeTeamName: "Alpine", awayTeamName: "Bears", resultType: "unplayed", sets: null, assignment: null
};
const onCourt1: Props["match"] = { ...match, assignment: { courtId: "court-1", courtName: "Court 1", active: true } };
const court = (number: number, occupied = false) => ({ id: `court-${number}`, name: `Court ${number}`, occupied });
const select = () => screen.getByLabelText<HTMLSelectElement>("Court for Alpine vs Bears");
const removeButton = () => screen.queryByRole("button", { name: "Remove Alpine vs Bears from court Court 1" });

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

describe("organizer match row", () => {
  beforeEach(() => { vi.resetAllMocks(); });
  afterEach(cleanup);

  it("assigns on selection, shows saving then saved, and ignores repeat changes while saving", async () => {
    const save = deferred<{ ok: true }>();
    assign.mockReturnValue(save.promise);
    const { rerender } = render(<MatchRow match={match} courts={[court(1), court(2)]} canAssign />);
    expect(select()).toHaveValue("");
    expect(removeButton()).not.toBeInTheDocument();

    fireEvent.change(select(), { target: { value: "court-1" } });
    expect(await screen.findByText("Saving…")).toBeInTheDocument();
    expect(select()).toHaveValue("court-1");
    expect(within(select()).getByRole("option", { name: "Court 2" })).toBeDisabled();
    fireEvent.change(select(), { target: { value: "court-2" } });
    expect(assign).toHaveBeenCalledOnce();
    expect(assign).toHaveBeenCalledWith("match-1", "court-1");
    expect(move).not.toHaveBeenCalled();

    await act(async () => { save.resolve({ ok: true }); });
    rerender(<MatchRow match={onCourt1} courts={[court(1, true), court(2)]} canAssign />);
    expect(screen.getByText("Saved")).toBeInTheDocument();
    expect(select()).toHaveValue("court-1");
    expect(removeButton()).toBeInTheDocument();
  });

  it("moves an assigned match without confirmation and offers only free courts", async () => {
    move.mockResolvedValue({ ok: true });
    render(<MatchRow match={onCourt1} courts={[court(1, true), court(2, true), court(3)]} canAssign />);
    expect(within(select()).getByRole("option", { name: "Court 1" })).toBeEnabled();
    expect(within(select()).getByRole("option", { name: "Court 2 (occupied)" })).toBeDisabled();
    expect(within(select()).queryByRole("option", { name: "Unassigned" })).not.toBeInTheDocument();

    fireEvent.change(select(), { target: { value: "court-3" } });
    await waitFor(() => expect(move).toHaveBeenCalledWith("match-1", "court-3"));
    expect(assign).not.toHaveBeenCalled();
    expect(screen.queryByRole("group", { name: /^Confirm/ })).not.toBeInTheDocument();
    expect(await screen.findByText("Saved")).toBeInTheDocument();
  });

  it("reverts the select, shows the conflict, and refreshes when the server rejects a change", async () => {
    const message = "Team Alpine is already assigned to court “Court 2” for match Alpine vs Comets.";
    assign.mockResolvedValue({ ok: false, message });
    render(<MatchRow match={match} courts={[court(1)]} canAssign />);
    fireEvent.change(select(), { target: { value: "court-1" } });
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    await waitFor(() => expect(select()).toHaveValue(""));
    expect(screen.getByText("Failed")).toBeInTheDocument();
    expect(select()).toBeInvalid();
    expect(select()).toHaveAccessibleDescription(message);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("clears a failure once court assignments change", async () => {
    assign.mockResolvedValue({ ok: false, message: "Conflict" });
    const { rerender } = render(<MatchRow match={match} courts={[court(1), court(2, true)]} canAssign />);
    fireEvent.change(select(), { target: { value: "court-1" } });
    expect(await screen.findByRole("alert")).toHaveTextContent("Conflict");
    await waitFor(() => expect(select()).toHaveValue(""));
    rerender(<MatchRow match={{ ...match }} courts={[court(1), court(2, true)]} canAssign />);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    rerender(<MatchRow match={match} courts={[court(1), court(2)]} canAssign />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(select()).toBeValid();
  });

  it("keeps the rejection message when the refreshed match is read-only", async () => {
    assign.mockResolvedValue({ ok: false, message: "Match is already completed." });
    const { rerender } = render(<MatchRow match={match} courts={[court(1)]} canAssign />);
    fireEvent.change(select(), { target: { value: "court-1" } });
    await screen.findByRole("alert");
    rerender(<MatchRow match={{ ...match, resultType: "normal" }} courts={[court(1)]} canAssign />);
    expect(screen.getByRole("alert")).toHaveTextContent("Match is already completed.");
  });

  it("reverts and names the match and court when the request itself fails", async () => {
    move.mockRejectedValue(new Error("network"));
    render(<MatchRow match={onCourt1} courts={[court(1, true), court(2)]} canAssign />);
    fireEvent.change(select(), { target: { value: "court-2" } });
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not confirm that match Alpine vs Bears was saved on court “Court 2”");
    await waitFor(() => expect(select()).toHaveValue("court-1"));
    expect(refresh).not.toHaveBeenCalled();
  });

  it("removes only after inline confirmation and keeps focus in the row", async () => {
    remove.mockResolvedValue({ ok: true });
    render(<MatchRow match={onCourt1} courts={[court(1, true)]} canAssign />);
    fireEvent.click(removeButton()!);
    expect(screen.getByText(/Remove match Alpine vs Bears from court “Court 1”\?/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    expect(remove).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(remove).not.toHaveBeenCalled();
    expect(select()).toHaveFocus();

    fireEvent.click(removeButton()!);
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("match-1"));
    expect(select()).toHaveFocus();
    expect(await screen.findByText("Saved")).toBeInTheDocument();
  });

  it("disables an unassigned match when no court is free", () => {
    render(<MatchRow match={match} courts={[court(1, true)]} canAssign />);
    expect(select()).toBeDisabled();
    expect(select()).toHaveDisplayValue("No free court");
  });

  it("shows completed and forfeit matches with their court and no assignment controls", () => {
    const released = { courtId: "court-1", courtName: "Court 1", active: false };
    const { rerender } = render(<MatchRow match={{ ...match, resultType: "normal", sets: [{ homePoints: 21, awayPoints: 15 }, { homePoints: 20, awayPoints: 21 }], assignment: released }} courts={[court(1)]} canAssign />);
    expect(screen.getByText("Completed")).toBeInTheDocument();
    expect(screen.getByRole("listitem")).toHaveTextContent("Result: 1–1 draw 21–15, 20–21");
    expect(screen.getByText("Court 1")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.getAllByRole("button")).toEqual([screen.getByRole("button", { name: "Correct result for Alpine vs Bears" })]);
    rerender(<MatchRow match={{ ...match, resultType: "forfeit", sets: [{ homePoints: 21, awayPoints: 0 }, { homePoints: 21, awayPoints: 0 }] }} courts={[court(1)]} canAssign />);
    expect(screen.getByText("Forfeit")).toBeInTheDocument();
    expect(screen.getByRole("listitem")).toHaveTextContent("Result: 2–0 21–0, 21–0");
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.getAllByRole("button")).toEqual([screen.getByRole("button", { name: "Correct result for Alpine vs Bears" })]);
  });

  it("has no controls outside the group stage", () => {
    render(<MatchRow match={onCourt1} courts={[court(1, true)]} canAssign={false} />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
