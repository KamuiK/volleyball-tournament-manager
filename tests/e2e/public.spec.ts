import { expect, test, type Page } from "@playwright/test";

// The browser gets made-up answers from the public endpoint, so no database is needed. The first server render has
// no usable data here, which also covers the recovery from a failed or empty first load.
const teams = ["Alpine Smashers", "Beach Bandits", "Court Jesters", "Diggers United", "Extremely Long Volleyball Team Name eV", "Falcons"];
const row = (teamName: string, index: number) => ({ teamName, rank: index + 1, tied: false, byLot: false, played: 5, wins: 5 - index, draws: 0, losses: index, pointsFor: 210, pointsAgainst: 150, difference: 60, tablePoints: 2 * (5 - index) });
const sets = [{ homePoints: 21, awayPoints: 15 }, { homePoints: 15, awayPoints: 21 }];
const match = (home: number, away: number, group: string, roundNumber: number | null, extra = {}) => ({ group, roundNumber, homeTeamName: teams[home], awayTeamName: teams[away], sets: null, forfeit: false, courtName: null, ...extra });
const rounds = [1, 2, 3, 4, 5].map((roundNumber) => ({
  roundNumber,
  matches: [match(0, 1, "Group A", roundNumber, { sets }), match(2, 3, "Group B", roundNumber, { courtName: "Center Court" }), match(4, 5, "Group A", roundNumber)],
  refereeing: [{ group: "Group B", teamName: teams[5] }]
}));
const game = { homeTeamName: teams[2], awayTeamName: teams[4], group: "Group B", roundNumber: 1, courtName: "Center Court" };
const side = (slot: string, teamName: string | null) => ({ slot, teamName });
const bracketMatch = (name: string) => ({ name, home: side("A1", teams[0]!), away: side("B2", teams[4]!), winner: "home", sets, forfeit: false });
const placements = { finalized: true, thirdPlaceEnabled: true, rows: [0, 1, 2, 4].map((team, index) => ({ place: index + 1, joint: false, teamName: teams[team] })), differences: null };
const groups = ["Group A", "Group B"].map((group) => ({ group, provisional: true, rows: teams.map(row), results: [{ group, roundNumber: 1, homeTeamName: teams[0], awayTeamName: teams[4], forfeit: true, sets }] }));
const data: Record<string, object> = {
  home: { games: [game], recentResults: [match(0, 4, "Group A", 5, { sets })], placements },
  groups: { tournamentName: "Summer Cup", started: true, groups },
  matches: { started: true, rounds, knockout: [match(0, 4, "Semifinal 1", null, { sets })] },
  upcoming: { tournamentName: "Summer Cup", games: [game] },
  standings: { tournamentName: "Summer Cup", started: true, groups },
  bracket: { tournamentName: "Summer Cup", semifinals: [bracketMatch("Semifinal 1"), bracketMatch("Semifinal 2")], final: bracketMatch("Final"), thirdPlace: null, placements }
};
const paths = { home: "/", groups: "/groups", matches: "/matches", upcoming: "/upcoming", standings: "/standings", bracket: "/bracket" };

async function mockEndpoint(page: Page) {
  const state = { requests: 0, offline: false };
  await page.route("**/api/public/*", async (route) => {
    state.requests++;
    if (state.offline) return route.abort();
    const section = new URL(route.request().url()).pathname.split("/").pop()!;
    await route.fulfill({ json: { checkedAt: new Date().toISOString(), tournament: { name: "Summer Cup", stage: "groups" }, data: data[section] } });
  });
  return state;
}

/** Clicks again if the first click came before the page was interactive. */
async function refresh(page: Page) {
  await expect(async () => {
    await page.getByRole("button", { name: "Refresh" }).click();
    await expect(page.getByText("Summer Cup")).toBeVisible({ timeout: 1000 });
  }).toPass();
}

/** The page frame hides overflow, so content that is too wide shows up in the frame and not in the document. */
const fits = (page: Page) => page.evaluate(() => [document.documentElement, ...document.querySelectorAll(".setup-shell, .setup-shell > *")].every((element) => element.scrollWidth <= element.clientWidth));

for (const width of [320, 1280]) {
  test(`every public page fits at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await mockEndpoint(page);
    for (const [section, path] of Object.entries(paths)) {
      await page.goto(path);
      await refresh(page);
      await expect(page.getByText(teams[4]!).first()).toBeVisible();
      await expect(page.getByRole("navigation").locator("[aria-current]")).toHaveAttribute("href", path);
      expect(await fits(page), section).toBe(true);
    }
  });
}

test("updates keep the scroll position and filter, and a failed check keeps the data", async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 320, height: 640 });
  const endpoint = await mockEndpoint(page);
  await page.goto("/matches");
  await refresh(page);
  await page.getByRole("button", { name: "Group A", exact: true }).click();
  await page.evaluate(() => window.scrollTo(0, 400));
  const scrolled = await page.evaluate(() => window.scrollY);
  expect(scrolled).toBeGreaterThan(300);

  const before = endpoint.requests;
  await page.clock.runFor(5 * 60_000 + 1000);
  await expect.poll(() => endpoint.requests).toBeGreaterThan(before);
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
  await expect(page.getByRole("button", { name: "Group A", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("list", { name: "Round 1 matches" }).getByRole("listitem")).toHaveCount(2);

  endpoint.offline = true;
  await page.clock.runFor(5 * 60_000 + 1000);
  await expect(page.getByText(/latest check failed/)).toBeVisible();
  await expect(page.getByRole("list", { name: "Round 1 matches" }).getByRole("listitem")).toHaveCount(2);
  endpoint.offline = false;
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByText(/latest check failed/)).toHaveCount(0);
});
