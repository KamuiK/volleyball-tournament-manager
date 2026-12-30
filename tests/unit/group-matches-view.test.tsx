import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/login/actions", () => ({ signOutOrganizer: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/organizer/actions", () => ({ assignMatchToCourtAction: vi.fn(), moveMatchToCourtAction: vi.fn(), removeMatchAssignmentAction: vi.fn(), saveGroupResultAction: vi.fn(), saveLotOutcomeAction: vi.fn(), startSemifinalsAction: vi.fn() }));

import { GroupMatchesView } from "@/app/organizer/group-matches/view";
import type { loadGroupMatches } from "@/src/tournament/group-matches";

type Data = NonNullable<Awaited<ReturnType<typeof loadGroupMatches>>>;
const data = {
  tournament: { id: "tournament-1", name: "Current Tournament", currentStage: "groups" },
  rounds: [{
    roundNumber: 1,
    matches: [
      { id: "match-1", sequence: 1, group: "Group A", homeTeamName: "Alpine", awayTeamName: "Bears", resultType: "unplayed", sets: null, assignment: { courtId: "court-1", courtName: "Court 1", active: true } },
      { id: "match-2", sequence: 2, group: "Group B", homeTeamName: "Comets", awayTeamName: "Drift", resultType: "unplayed", sets: null, assignment: null }
    ],
    byes: [{ group: "Group A", teamName: "Eagles" }, { group: "Group B", teamName: "Falcons" }]
  }],
  standings: [
    { group: "Group A", provisional: true, rows: [
      { teamId: "t1", teamName: "Alpine", rank: 1, tied: false, byLot: false, played: 1, wins: 1, draws: 0, losses: 0, pointsFor: 42, pointsAgainst: 30, difference: 12, tablePoints: 2 },
      { teamId: "t2", teamName: "Bears", rank: 2, tied: false, byLot: false, played: 1, wins: 0, draws: 0, losses: 1, pointsFor: 30, pointsAgainst: 42, difference: -12, tablePoints: 0 }
    ], tie: null },
    { group: "Group B", provisional: true, rows: [], tie: null }
  ],
  semifinals: { blockers: ["Group A: 1 of 1 matches has no result."], pairings: null },
  courts: [
    { id: "court-1", name: "Court 1", occupied: true, assignedMatch: { id: "match-1", homeTeamName: "Alpine", awayTeamName: "Bears", group: "Group A", roundNumber: 1 } },
    { id: "court-2", name: "Court 2", occupied: false, assignedMatch: null }
  ]
} as unknown as Data;

describe("organizer group matches view", () => {
  afterEach(cleanup);

  it("shows round counts, visible group letters, teams, and derived bye lines", () => {
    render(<GroupMatchesView data={data} />);
    const round = screen.getByRole("region", { name: "Round 1" });
    expect(within(round).getByText("2 matches")).toBeInTheDocument();
    expect(within(round).getByText("Alpine")).toBeInTheDocument();
    expect(within(round).getByText("Bears")).toBeInTheDocument();
    expect(within(round).getByText("A", { selector: "span:not(.sr-only)" })).toHaveTextContent("Group A");
    expect(within(round).getByText("B", { selector: "span:not(.sr-only)" })).toHaveTextContent("Group B");
    expect(within(round).getByText("Eagles is refereeing")).toBeInTheDocument();
    expect(within(round).getByText("Falcons is refereeing")).toBeInTheDocument();
  });

  it("shows not-started and empty states without inventing match rows", () => {
    const notStarted = { ...data, tournament: { ...data.tournament, currentStage: "setup" as const } } as Data;
    const empty = { ...data, rounds: [] };
    const { rerender } = render(<GroupMatchesView data={notStarted} />);
    expect(screen.getByRole("heading", { name: "Group stage not started" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Round 1 matches" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to tournament setup" })).toHaveAttribute("href", "/organizer");
    expect(screen.getByRole("link", { name: "Tournament setup" })).toHaveAttribute("href", "/organizer");
    expect(screen.getByRole("link", { name: "Go to tournament setup" })).toHaveClass("button", "button--secondary", "button-link");
    expect(screen.getByRole("link", { name: "Tournament setup" })).toHaveClass("button", "button--secondary", "button-link");
    rerender(<GroupMatchesView data={empty} />);
    expect(screen.getByRole("heading", { name: "No group matches available" })).toBeInTheDocument();
  });

  it("shows court availability with the assigned match", () => {
    const { rerender } = render(<GroupMatchesView data={data} />);
    const panel = screen.getByRole("region", { name: "Courts" });
    expect(within(panel).getByText("1 of 2 free")).toBeInTheDocument();
    const [first, second] = within(panel).getAllByRole("listitem");
    expect(first).toHaveTextContent("Court 1OccupiedAlpine vs BearsGroup A, Round 1");
    expect(second).toHaveTextContent("Court 2Free");
    rerender(<GroupMatchesView data={{ ...data, courts: data.courts.slice(0, 1) }} />);
    expect(screen.getByText("All courts are occupied. Save a result or remove an assignment to free a court.")).toBeInTheDocument();
  });

  it("offers assignment controls only during the group stage", () => {
    const { rerender } = render(<GroupMatchesView data={data} />);
    expect(screen.getAllByRole("combobox")).toHaveLength(2);
    rerender(<GroupMatchesView data={{ ...data, tournament: { ...data.tournament, currentStage: "semifinals" } }} />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /result|Start semifinals/i })).not.toBeInTheDocument();
    expect(screen.getByText(/The group stage is closed/)).toBeInTheDocument();
    expect(screen.queryByText("Group stage")).not.toBeInTheDocument();
  });

  it("shows a standings table per group", () => {
    render(<GroupMatchesView data={data} />);
    const groupA = screen.getByRole("region", { name: "Group A" });
    expect(within(groupA).getByText("Provisional")).toBeInTheDocument();
    expect(within(groupA).getByRole("columnheader", { name: "Point difference" })).toBeInTheDocument();
    expect(within(groupA).getByRole("row", { name: /Alpine/ })).toHaveTextContent("1Alpine211004230+12");
    expect(within(groupA).getByRole("row", { name: /Bears/ })).toHaveTextContent("2Bears010013042−12");
    expect(within(screen.getByRole("region", { name: "Group B" })).getByText(/No results yet/)).toBeInTheDocument();
  });

  it("says when all matches are completed", () => {
    const rounds = data.rounds.map((round) => ({ ...round, matches: round.matches.map((match) => ({ ...match, resultType: "normal" as const })) }));
    render(<GroupMatchesView data={{ ...data, rounds }} />);
    expect(screen.getByText("All group matches are completed.")).toBeInTheDocument();
  });

  it("shows a no-current-tournament state", () => {
    render(<GroupMatchesView data={null} />);
    expect(screen.getByRole("heading", { name: "No current tournament" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to tournament setup" })).toHaveAttribute("href", "/organizer");
    expect(screen.getByRole("link", { name: "Go to tournament setup" })).toHaveClass("button", "button--secondary", "button-link");
  });
});
