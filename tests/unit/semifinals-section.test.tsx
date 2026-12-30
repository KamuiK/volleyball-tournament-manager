import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { refresh, saveLots, start } = vi.hoisted(() => ({ refresh: vi.fn(), saveLots: vi.fn(), start: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/app/organizer/actions", () => ({ saveLotOutcomeAction: saveLots, startSemifinalsAction: start }));

import { SemifinalsSection } from "@/app/organizer/group-matches/semifinals";

const team = (id: string) => ({ teamId: id, teamName: `Team ${id}` });
const tie = (resolved: boolean, firstRank = 2) => ({ firstRank, resolved, teams: [team("B"), team("C")] });
const pairings = [
  { name: "Semifinal 1", home: { ...team("A"), slot: "A1" }, away: { ...team("W"), slot: "B2" } },
  { name: "Semifinal 2", home: { ...team("V"), slot: "B1" }, away: { ...team("B"), slot: "A2" } }
];
const standings = (value: ReturnType<typeof tie> | null) => [{ group: "Group A", provisional: false, rows: [], tie: value }, { group: "Group B", provisional: false, rows: [], tie: null }];
const blocked = { blockers: ["Group A: record the lot outcome for Team B and Team C."], pairings: null };
const ready = { blockers: [], pairings };
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const choose = (rank: number, id: string) => fireEvent.change(screen.getByLabelText(`Rank ${rank}`), { target: { value: id } });

describe("semifinals section", () => {
  beforeEach(() => { vi.resetAllMocks(); });
  afterEach(cleanup);

  it("explains blockers and an unresolved tie, and saves the drawn order", async () => {
    saveLots.mockResolvedValue({ ok: true });
    render(<SemifinalsSection standings={standings(tie(false))} semifinals={blocked} open />);
    expect(button("Start semifinals")).toBeDisabled();
    expect(screen.getByText(blocked.blockers[0]!)).toBeInTheDocument();
    const section = screen.getByRole("region", { name: "Group A: tie for ranks 2 to 3" });
    expect(section).toHaveTextContent("Team B and Team C are equal on table points, point difference, and points scored. Their direct match was a draw. The order decides who qualifies as second.");

    fireEvent.click(button("Save lot outcome"));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a different team for every rank.");
    choose(2, "C"); choose(3, "C");
    fireEvent.click(button("Save lot outcome"));
    expect(saveLots).not.toHaveBeenCalled();
    choose(3, "B");
    fireEvent.click(button("Save lot outcome"));
    await waitFor(() => expect(saveLots).toHaveBeenCalledExactlyOnceWith("Group A", ["C", "B"], false));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Semifinals" })).toHaveFocus());
  });

  it("keeps the chosen order after a rejected save", async () => {
    saveLots.mockResolvedValue({ ok: false, message: "The tie changed." });
    render(<SemifinalsSection standings={standings(tie(false))} semifinals={blocked} open />);
    choose(2, "C"); choose(3, "B");
    fireEvent.click(button("Save lot outcome"));
    expect(await screen.findByRole("alert")).toHaveTextContent("The tie changed.");
    expect(screen.getByLabelText("Rank 2")).toHaveValue("C");
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("keeps the rejection visible when the refreshed tie is different or gone", async () => {
    saveLots.mockResolvedValue({ ok: false, message: "The tie changed." });
    const { rerender } = render(<SemifinalsSection standings={standings(tie(false))} semifinals={blocked} open />);
    choose(2, "C"); choose(3, "B");
    fireEvent.click(button("Save lot outcome"));
    await screen.findByRole("alert");
    rerender(<SemifinalsSection standings={standings({ ...tie(false), teams: [team("B"), team("C"), team("D")] })} semifinals={blocked} open />);
    expect(screen.getByRole("alert")).toHaveTextContent("The tie changed.");
    rerender(<SemifinalsSection standings={standings(null)} semifinals={ready} open />);
    expect(screen.getByRole("alert")).toHaveTextContent("The tie changed.");
  });

  it("shows a recorded outcome and replaces it only after confirmation", async () => {
    saveLots.mockResolvedValue({ ok: true });
    render(<SemifinalsSection standings={standings(tie(true))} semifinals={ready} open />);
    expect(within(screen.getByRole("list", { name: "Order decided by drawing lots:" })).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Team B", "Team C"]);
    fireEvent.click(button("Change lot outcome for Group A"));
    choose(2, "C"); choose(3, "B");
    fireEvent.click(button("Save lot outcome"));
    expect(saveLots).not.toHaveBeenCalled();
    expect(screen.getByText(/Replace the recorded order for Group A, Team B, Team C, with Team C, Team B\?/)).toBeInTheDocument();
    fireEvent.click(button("Confirm"));
    await waitFor(() => expect(saveLots).toHaveBeenCalledExactlyOnceWith("Group A", ["C", "B"], true));
  });

  it("starts the semifinals with the confirmed qualifiers only after confirmation", async () => {
    start.mockResolvedValue({ ok: false, message: "The qualified teams changed." });
    render(<SemifinalsSection standings={standings(null)} semifinals={ready} open />);
    expect(screen.getByRole("list", { name: "Semifinal pairings" })).toHaveTextContent("Semifinal 1Team A A1vsTeam W B2");
    fireEvent.click(button("Start semifinals"));
    expect(start).not.toHaveBeenCalled();
    expect(screen.getByText(/Team A vs Team W and Team V vs Team B\? All group results.*cannot be reopened/)).toBeInTheDocument();
    expect(button("Cancel")).toHaveFocus();
    fireEvent.click(button("Confirm"));
    await waitFor(() => expect(start).toHaveBeenCalledExactlyOnceWith(["A", "W", "V", "B"]));
    expect(await screen.findByRole("alert")).toHaveTextContent("The qualified teams changed.");
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("is read-only once the group stage is locked", () => {
    render(<SemifinalsSection standings={standings(tie(true))} semifinals={ready} open={false} />);
    expect(screen.getByText(/The group stage is closed/)).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Semifinal pairings" })).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
