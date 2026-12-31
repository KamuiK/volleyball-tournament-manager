import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MatchesView } from "@/app/matches/view";
import { GroupsView } from "@/app/groups/view";
import { checkInterval, checkTimeout } from "@/app/_public/use-public-data";

type Snapshot = NonNullable<Parameters<typeof MatchesView>[0]["initial"]>;
const start = new Date("2026-11-28T10:00:00Z");
const match = (homeTeamName: string, awayTeamName: string, group = "Group A", extra = {}) => ({ group, roundNumber: 1, homeTeamName, awayTeamName, sets: null, forfeit: false, courtName: null, ...extra });
const score = [{ homePoints: 21, awayPoints: 15 }, { homePoints: 15, awayPoints: 21 }];
const snapshot = (first = {}, stage = "groups"): Snapshot => ({
  checkedAt: new Date().toISOString(),
  tournament: { name: "Summer Cup", stage: stage as "groups" },
  data: { started: true, rounds: [{ roundNumber: 1, matches: [match("Alpine", "Bears", "Group A", first), match("Comets", "Drift", "Group B", { courtName: "Court 1" })], refereeing: [{ group: "Group A", teamName: "Eagles" }] }], knockout: [] }
});

const fetchMock = vi.fn();
const respond = (body: Snapshot) => fetchMock.mockImplementationOnce(async () => new Response(JSON.stringify(body)));
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
let visibility: DocumentVisibilityState;
const setVisibility = (state: DocumentVisibilityState) => act(async () => {
  visibility = state;
  document.dispatchEvent(new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(0);
});
const refresh = () => screen.getByRole("button", { name: "Refresh" });
const staleNotice = () => screen.queryByText(/latest check failed/);

beforeEach(() => {
  vi.useFakeTimers({ now: start });
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("automatic updates", () => {
  it("checks about every 5 minutes and updates in place, keeping the filter and the focus", async () => {
    render(<MatchesView initial={snapshot()} />);
    const filter = screen.getByRole("button", { name: "Group A" });
    fireEvent.click(filter);
    filter.focus();
    const list = screen.getByRole("list", { name: "Round 1 matches" });
    const before = document.querySelector("time")!.dateTime;
    await advance(checkInterval - 1);
    expect(fetchMock).not.toHaveBeenCalled();
    fetchMock.mockImplementationOnce(async () => new Response(JSON.stringify(snapshot({ sets: score }))));
    await advance(1);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/public/matches", expect.objectContaining({ cache: "no-store" }));
    expect(screen.getByRole("list", { name: "Round 1 matches" })).toBe(list);
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(list).toHaveTextContent("1–1 (21–15, 15–21)");
    expect(filter).toHaveFocus();
    expect(filter).toHaveAttribute("aria-pressed", "true");
    expect(document.querySelector("time")!.dateTime > before).toBe(true);
    respond(snapshot());
    await advance(checkInterval);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("suspends checks in the background and checks once on return", async () => {
    render(<MatchesView initial={snapshot()} />);
    await setVisibility("hidden");
    await advance(checkInterval * 3);
    expect(fetchMock).not.toHaveBeenCalled();
    respond(snapshot());
    await setVisibility("visible");
    expect(fetchMock).toHaveBeenCalledOnce();
    await advance(checkInterval - 1);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("keeps the last data and time with a notice after a failure, and recovers on the next check", async () => {
    render(<MatchesView initial={snapshot()} />);
    const time = document.querySelector("time")!.dateTime;
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    await advance(checkInterval);
    expect(staleNotice()).toBeInTheDocument();
    expect(screen.getByText("Alpine", { exact: false })).toBeInTheDocument();
    expect(document.querySelector("time")!.dateTime).toBe(time);
    fetchMock.mockImplementationOnce(async () => new Response("{}", { status: 503 }));
    await advance(checkInterval);
    expect(staleNotice()).toBeInTheDocument();
    respond(snapshot());
    await advance(checkInterval);
    expect(staleNotice()).not.toBeInTheDocument();
  });

  it("refreshes on demand without repeating a running check, and gives up on one that never answers", async () => {
    render(<MatchesView initial={snapshot()} />);
    fetchMock.mockImplementationOnce((_url, { signal }) => new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(new Error("aborted")))));
    const button = refresh();
    button.focus();
    fireEvent.click(button);
    expect(button).toHaveTextContent("Checking…");
    fireEvent.click(button);
    expect(fetchMock).toHaveBeenCalledOnce();
    await advance(checkTimeout);
    expect(staleNotice()).toBeInTheDocument();
    expect(refresh()).toHaveFocus();
  });

  it("replaces a check that was suspended in the background and ignores its late answer", async () => {
    render(<MatchesView initial={snapshot()} />);
    let answerLate: (response: Response) => void = () => {};
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => { answerLate = resolve; }));
    fireEvent.click(refresh());
    const late = JSON.stringify(snapshot());
    await setVisibility("hidden");
    respond(snapshot({ sets: score }));
    await setVisibility("visible");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await act(async () => { answerLate(new Response(late)); await vi.advanceTimersByTimeAsync(0); });
    expect(screen.getByRole("list", { name: "Round 1 matches" })).toHaveTextContent("1–1 (21–15, 15–21)");
  });

  it("checks only on demand once the tournament is finalized", async () => {
    render(<MatchesView initial={snapshot()} />);
    respond(snapshot({}, "finalized"));
    await advance(checkInterval);
    expect(screen.getByText(/automatic checks have stopped/)).toBeInTheDocument();
    await advance(checkInterval * 5);
    expect(fetchMock).toHaveBeenCalledOnce();
    await setVisibility("hidden");
    await setVisibility("visible");
    await act(async () => { window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true })); await vi.advanceTimersByTimeAsync(0); });
    expect(fetchMock).toHaveBeenCalledOnce();
    // After a reset, Refresh brings the new state and the automatic checks start again.
    respond(snapshot());
    await act(async () => { fireEvent.click(refresh()); await vi.advanceTimersByTimeAsync(0); });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    respond(snapshot());
    await advance(checkInterval);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("does not check when it opens with old finalized data", async () => {
    const old = snapshot({}, "finalized");
    vi.setSystemTime(start.getTime() + 60_000);
    render(<MatchesView initial={old} />);
    await advance(checkInterval);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("checks at once when it starts with old data, and adopts newer data from the server", async () => {
    const old = snapshot();
    vi.setSystemTime(start.getTime() + 60_000);
    respond(snapshot({ sets: score }));
    const { rerender } = render(<MatchesView initial={old} />);
    await advance(0);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(screen.getByRole("list", { name: "Round 1 matches" })).toHaveTextContent("1–1");
    rerender(<MatchesView initial={{ ...old }} />);
    expect(screen.getByRole("list", { name: "Round 1 matches" })).toHaveTextContent("1–1");
    vi.setSystemTime(start.getTime() + 120_000);
    rerender(<MatchesView initial={snapshot()} />);
    expect(screen.getByRole("list", { name: "Round 1 matches" })).not.toHaveTextContent("1–1");
  });

  it("checks when restored from the back/forward cache, and waits while first opened in the background", async () => {
    visibility = "hidden";
    render(<MatchesView initial={snapshot()} />);
    await advance(checkInterval * 2);
    expect(fetchMock).not.toHaveBeenCalled();
    fetchMock.mockImplementation(async () => new Response(JSON.stringify(snapshot())));
    const restored = Object.assign(new Event("pageshow"), { persisted: true });
    await act(async () => { window.dispatchEvent(new Event("pageshow")); window.dispatchEvent(restored); await vi.advanceTimersByTimeAsync(0); });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("moves the focus to the page heading only when an update removes the focused control", async () => {
    render(<MatchesView initial={snapshot()} />);
    const filter = screen.getByRole("button", { name: "Group A" });
    filter.focus();
    respond(snapshot());
    await advance(checkInterval);
    expect(filter).toHaveFocus();
    respond({ ...snapshot(), tournament: null, data: null });
    await advance(checkInterval);
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
  });

  it("keeps the frame usable when an answer cannot be shown, and recovers", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<MatchesView initial={snapshot()} />);
    respond({ ...snapshot(), data: { started: true } } as unknown as Snapshot);
    await advance(checkInterval);
    expect(screen.getByRole("alert")).toHaveTextContent("This page could not be shown.");
    respond(snapshot());
    await act(async () => { vi.advanceTimersByTime(1000); fireEvent.click(refresh()); await vi.advanceTimersByTimeAsync(0); });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Round 1 matches" })).toBeInTheDocument();
  });

  it("recovers from a failed first load", async () => {
    render(<MatchesView initial={null} />);
    expect(screen.getByRole("alert")).toHaveTextContent("This page could not be loaded.");
    respond(snapshot());
    await act(async () => { fireEvent.click(refresh()); await vi.advanceTimersByTimeAsync(0); });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Round 1 matches" })).toBeInTheDocument();
  });
});

describe("public matches and groups", () => {
  it("separates open, assigned, and refereeing entries and filters by group or knockout", () => {
    const base = snapshot();
    render(<MatchesView initial={{ ...base, data: { ...base.data!, knockout: [match("Alpine", "Drift", "Semifinal 1", { roundNumber: null, sets: [{ homePoints: 21, awayPoints: 0 }, { homePoints: 21, awayPoints: 0 }], forfeit: true })] } }} />);
    const rows = () => within(screen.getByRole("list", { name: "Round 1 matches" })).getAllByRole("listitem").map((row) => row.textContent);
    expect(rows()).toEqual(["Alpine vs BearsNo result yetGroup A", "Comets vs DriftAssigned to Court 1Group B"]);
    expect(screen.getByText("Group A: Eagles is refereeing")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Knockout matches" })).toHaveTextContent("Alpine vs Drift2–0 (21–0, 21–0) ForfeitSemifinal 1");
    fireEvent.click(screen.getByRole("button", { name: "Group B" }));
    expect(rows()).toHaveLength(1);
    expect(screen.queryByText(/is refereeing/)).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Knockout matches" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Knockout" }));
    expect(screen.queryByRole("heading", { name: "Round 1" })).not.toBeInTheDocument();
  });

  it("explains preparation, unknown semifinal teams, and a missing tournament", () => {
    const base = snapshot();
    const { unmount } = render(<MatchesView initial={{ ...base, data: { started: false, rounds: [], knockout: [] } }} />);
    expect(screen.getByText(/There are no matches yet/)).toBeInTheDocument();
    unmount();
    const planned = render(<MatchesView initial={{ ...base, data: { ...base.data!, started: false } }} />);
    expect(screen.getByText(/These are the planned matches/)).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Round 1 matches" })).toHaveTextContent("Alpine vs Bears");
    planned.unmount();
    const onlyGroupA = render(<MatchesView initial={{ ...base, data: { started: false, rounds: [{ roundNumber: 1, matches: [match("Alpine", "Bears")], refereeing: [] }], knockout: [] } }} />);
    fireEvent.click(screen.getByRole("button", { name: "Group B" }));
    expect(screen.getByText("There are no matches in this group yet.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Round 1" })).not.toBeInTheDocument();
    onlyGroupA.unmount();
    const second = render(<MatchesView initial={base} />);
    expect(screen.getByText("The semifinal teams are known once the semifinals start.")).toBeInTheDocument();
    second.unmount();
    render(<MatchesView initial={{ ...base, tournament: null, data: null }} />);
    expect(screen.getByText("There is no current tournament.")).toBeInTheDocument();
  });

  it("lists the teams of each group, with ranks only once there are results", () => {
    type Groups = NonNullable<Parameters<typeof GroupsView>[0]["initial"]>;
    const row = (teamName: string, played: number, tied = false) => ({ teamName, rank: 1, tied, byLot: false, played, wins: 0, draws: played, losses: 0, pointsFor: 0, pointsAgainst: 0, difference: 0, tablePoints: played });
    const groups = (played: number, tied = false, started = true): Groups => ({ ...snapshot(), data: { tournamentName: "Summer Cup", started, groups: [{ group: "Group A", provisional: true, rows: [row("Alpine", played, tied)], results: [] }, { group: "Group B", provisional: true, rows: [], results: [] }] } });
    const { unmount } = render(<GroupsView initial={groups(0)} />);
    expect(screen.getByRole("list", { name: "Group A teams" })).toHaveTextContent(/^Alpine$/);
    expect(screen.getByText("1 team")).toBeInTheDocument();
    unmount();
    const preparation = render(<GroupsView initial={groups(0, false, false)} />);
    expect(screen.getByText(/groups can still change/)).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Group A teams" })).toHaveTextContent(/^Alpine$/);
    expect(screen.getByText("No teams yet.")).toBeInTheDocument();
    preparation.unmount();
    render(<GroupsView initial={groups(1, true)} />);
    expect(screen.getByRole("list", { name: "Group A teams" })).toHaveTextContent("AlpineRank 1 (tied), 1 point");
    expect(screen.getByText("Provisional")).toBeInTheDocument();
  });
});
