export type ResetKind = "results" | "groups" | "teams" | "everything";

/** The four resets of FR-11, smallest first. Shared by the page and the server. */
export const resetOptions: { kind: ResetKind; title: string; action: string; clears: string; keeps: string; done: string }[] = [
  {
    kind: "results",
    title: "Results",
    action: "Reset results",
    clears: "All matches, results, lot outcomes, and court assignments.",
    keeps: "Teams, groups, courts, and settings.",
    done: "Results were reset. Teams and groups are unchanged."
  },
  {
    kind: "groups",
    title: "Groups",
    action: "Reset groups",
    clears: "Every team’s group, and all matches, results, lot outcomes, and court assignments.",
    keeps: "Team names, courts, and settings.",
    done: "Groups were reset. Assign the teams to groups again."
  },
  {
    kind: "teams",
    title: "Teams",
    action: "Reset teams",
    clears: "All teams and their groups, and all matches, results, lot outcomes, and court assignments.",
    keeps: "Courts and settings.",
    done: "Teams were reset. Add the teams again."
  },
  {
    kind: "everything",
    title: "Everything",
    action: "Reset everything",
    clears: "The whole tournament, including teams, courts, matches, results, and settings.",
    keeps: "Nothing.",
    done: "Everything was reset. Create a new tournament to begin."
  }
];

export function isResetKind(value: unknown): value is ResetKind {
  return resetOptions.some((option) => option.kind === value);
}
