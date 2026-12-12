import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/login/actions", () => ({ signOutOrganizer: vi.fn() }));

import { GroupMatchesView } from "@/app/organizer/group-matches/view";
import type { loadGroupMatches } from "@/src/tournament/group-matches";

type Data = NonNullable<Awaited<ReturnType<typeof loadGroupMatches>>>;
const data = {
  tournament: { id: "tournament-1", name: "Current Tournament", currentStage: "groups" },
  rounds: [{
    roundNumber: 1,
    matches: [
      { id: "match-1", sequence: 1, group: "Group A", homeTeamName: "Alpine", awayTeamName: "Bears" },
      { id: "match-2", sequence: 2, group: "Group B", homeTeamName: "Comets", awayTeamName: "Drift" }
    ],
    byes: [{ group: "Group A", teamName: "Eagles" }, { group: "Group B", teamName: "Falcons" }]
  }]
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
    expect(within(round).getByText("Eagles has a bye")).toBeInTheDocument();
    expect(within(round).getByText("Falcons has a bye")).toBeInTheDocument();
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

  it("shows a no-current-tournament state", () => {
    render(<GroupMatchesView data={null} />);
    expect(screen.getByRole("heading", { name: "No current tournament" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to tournament setup" })).toHaveAttribute("href", "/organizer");
    expect(screen.getByRole("link", { name: "Go to tournament setup" })).toHaveClass("button", "button--secondary", "button-link");
  });
});
