/** The public pages in navigation order. Shared by the pages, the navigation, and the public data endpoint. */
export const publicSections = {
  home: { label: "Home", href: "/", title: "Volleyball Tournament Manager", description: "Follow the current tournament: games, results, standings, and the knockout bracket." },
  groups: { label: "Groups", href: "/groups", title: "Groups", description: "The teams of each group. The top two of each group reach the semifinals." },
  matches: { label: "Matches", href: "/matches", title: "Matches and results", description: "All matches by round. The round order is guidance only, so matches may be played in any order." },
  upcoming: { label: "Upcoming", href: "/upcoming", title: "Upcoming games", description: "Games assigned to a court and not yet completed." },
  standings: { label: "Standings", href: "/standings", title: "Group standings and results", description: "Standings are provisional until every group match is completed." },
  bracket: { label: "Bracket", href: "/bracket", title: "Knockout bracket", description: "The top two teams of each group play the semifinals. The winners play the final." }
} as const;

export type PublicSection = keyof typeof publicSections;

export function isPublicSection(value: string): value is PublicSection {
  return Object.hasOwn(publicSections, value);
}
