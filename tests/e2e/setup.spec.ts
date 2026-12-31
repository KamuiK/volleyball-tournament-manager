import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

const names = Array.from({ length: 10 }, (_, index) => `WP04 Team ${index + 1}`);

async function expectNoHorizontalOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test("authenticated organizer completes tournament setup at mobile width", async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto("/organizer");
  await expect(page).toHaveURL(/\/login\?callbackUrl=/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  const sessionFile = test.info().config.metadata["wp04SessionFile"];
  if (typeof sessionFile !== "string") throw new Error("The test-only organizer session file is unavailable.");
  const sessionToken = (await readFile(sessionFile, "utf8")).trim();
  await page.context().addCookies([{
    name: "authjs.session-token",
    value: sessionToken,
    url: "http://127.0.0.1:3217",
    httpOnly: true,
    secure: false,
    sameSite: "Lax"
  }]);
  await page.goto("/organizer");
  await expect(page.getByRole("heading", { name: "Teams" })).toBeVisible();
  await expect(page.getByText("Add at least 10 teams before starting the group stage.")).toBeVisible();
  await expect(page.getByText("No teams to assign yet")).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const newTeamName = page.getByLabel("New team name");
  for (const name of names) {
    await newTeamName.fill(name);
    await page.getByRole("button", { name: "Add team", exact: true }).click();
    await expect(newTeamName).toHaveValue("");
  }
  await expect(page.locator(".team-row")).toHaveCount(10);
  const setupListNames = await page.locator(".team-row input[name='name']").evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value));
  await expect(page.getByText(`Assign ${setupListNames[0]}, ${setupListNames[1]}, ${setupListNames[2]}, and 7 more teams to Group A or Group B.`)).toBeVisible();

  const firstTeamInput = page.getByLabel("Team name").nth(0);
  const originalFirstTeamName = await firstTeamInput.inputValue();
  const renamedTeam = `${originalFirstTeamName} Edited`;
  await firstTeamInput.fill(renamedTeam);
  await firstTeamInput.press("Enter");
  await expect(page.locator(".team-row").nth(0).locator(".team-row__state")).toContainText("Saved");
  names[names.indexOf(originalFirstTeamName)] = renamedTeam;

  const newCourtName = page.getByLabel("New court name");
  await newCourtName.fill("Court E2E");
  await page.getByRole("button", { name: "Add court", exact: true }).click();
  await expect(newCourtName).toHaveValue("");
  await expect(page.locator(".court-row")).toHaveCount(1);

  const editedCourtName = "Court E2E Edited";
  const courtInput = page.getByLabel("Court name").nth(0);
  await courtInput.fill(editedCourtName);
  await courtInput.press("Enter");
  await expect(page.locator(".court-row").nth(0).locator(".court-row__state")).toContainText("Saved");

  for (const [index, name] of names.entries()) {
    const group = page.getByLabel(`Group for ${name}`);
    await group.selectOption(index < 5 ? "Group A" : "Group B");
    await expect(group).toBeEnabled();
  }
  const firstTeamInGroup = async (group: string) => page.locator(".team-row").evaluateAll((rows, groupLabel) => {
    const row = rows.find((item) => item.querySelector("select")?.value === groupLabel);
    return row?.querySelector<HTMLInputElement>("input[name='name']")?.value;
  }, group);
  const firstGroupATeam = await firstTeamInGroup("Group A");
  const firstGroupBTeam = await firstTeamInGroup("Group B");

  await expect(page.getByRole("heading", { name: "Ready to start" })).toBeVisible();
  await expect(page.getByText("All 10 teams assigned")).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole("button", { name: "Start group stage" }).click();
  await expect(page.getByText("Start the group stage now? Team names and group assignments will be locked.")).toBeVisible();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Group stage started" })).toBeVisible();
  await expect(page.getByLabel("Team name").first()).toBeDisabled();
  for (const name of names) await expect(page.getByLabel(`Group for ${name}`)).toBeDisabled();

  const courtAfterStart = page.getByLabel("Court name").nth(0);
  await expect(courtAfterStart).toBeEnabled();
  await courtAfterStart.fill("Court E2E After Start");
  await courtAfterStart.press("Enter");
  await expect(page.locator(".court-row").nth(0).locator(".court-row__state")).toContainText("Saved");
  await expectNoHorizontalOverflow(page);

  await page.getByRole("link", { name: "View matches" }).click();
  await expect(page).toHaveURL(/\/organizer\/matches\?stage=groups$/);
  await expect(page.getByRole("heading", { name: "Rounds" })).toBeVisible();
  const firstRound = page.getByRole("region", { name: "Round 1" });
  await expect(firstRound.getByText("4 matches")).toBeVisible();
  await expect(page.getByText(`${firstGroupATeam} is refereeing`)).toBeVisible();
  await expect(page.getByText(`${firstGroupBTeam} is refereeing`)).toBeVisible();
  await expectNoHorizontalOverflow(page);

  // WP-06: assign, publish, and remove.
  const courtName = "Court E2E After Start";
  const courtsPanel = page.getByRole("region", { name: "Courts", exact: true });
  const firstMatch = firstRound.getByRole("listitem").first();
  const firstMatchCourt = firstMatch.getByRole("combobox");
  await expect(courtsPanel.getByText("1 of 1 free")).toBeVisible();
  await firstMatchCourt.selectOption({ label: courtName });
  await expect(firstMatch.getByText("Saved")).toBeVisible();
  await expect(firstMatchCourt.locator("option:checked")).toHaveText(courtName);
  await expect(courtsPanel.getByText("Occupied", { exact: true })).toBeVisible();
  await expect(firstRound.getByRole("listitem").nth(1).getByRole("combobox")).toBeDisabled();

  const spectator = await page.context().browser()!.newContext({ viewport: { width: 320, height: 640 } });
  const publicPage = await spectator.newPage();
  await publicPage.goto("http://127.0.0.1:3217/upcoming");
  const publicGames = publicPage.getByRole("list", { name: "Upcoming games" }).getByRole("listitem");
  await expect(publicGames).toHaveCount(1);
  await expect(publicGames.first()).toContainText(courtName);
  await expectNoHorizontalOverflow(publicPage);

  await page.setViewportSize({ width: 320, height: 640 });
  await firstMatch.getByRole("button", { name: /^Remove/ }).click();
  await expectNoHorizontalOverflow(page);
  await firstMatch.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(courtsPanel.getByText("1 of 1 free")).toBeVisible();
  await expect(firstMatchCourt.locator("option:checked")).toHaveText("Unassigned");
  await publicPage.reload();
  await expect(publicPage.getByText("No games are assigned to a court right now.")).toBeVisible();

  // WP-07: enter, publish, and correct a result; saving frees the court.
  await firstMatchCourt.selectOption({ label: courtName });
  await expect(courtsPanel.getByText("Occupied", { exact: true })).toBeVisible();
  await firstMatch.getByRole("button", { name: /^Enter result/ }).click();
  const scores = firstMatch.getByRole("textbox");
  for (const [index, value] of ["21", "15", "21", "22"].entries()) await scores.nth(index).fill(value);
  await firstMatch.getByRole("button", { name: "Save result" }).click();
  await expect(firstMatch.getByText("Enter whole numbers from 0 to 21 for both teams.")).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await scores.nth(3).fill("20");
  await firstMatch.getByRole("button", { name: "Save result" }).click();
  await expect(firstMatch).toContainText("2–0 21–15, 21–20");
  await expect(firstMatch).toContainText(courtName);
  await expect(courtsPanel.getByText("1 of 1 free")).toBeVisible();
  await expect(page.getByRole("region", { name: "Group A", exact: true }).getByText("Provisional")).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await publicPage.goto("http://127.0.0.1:3217/standings");
  const publicResults = publicPage.getByRole("list", { name: "Group A results" }).getByRole("listitem");
  await expect(publicResults).toHaveCount(1);
  await expect(publicResults.first()).toContainText("2–0 (21–15, 21–20)");
  await expectNoHorizontalOverflow(publicPage);

  await firstMatch.getByRole("button", { name: /^Correct result/ }).click();
  await scores.nth(2).fill("20");
  await scores.nth(3).fill("21");
  await firstMatch.getByRole("button", { name: "Save result" }).click();
  await firstMatch.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(firstMatch).toContainText("1–1 draw 21–15, 20–21");
  await publicPage.reload();
  await expect(publicResults.first()).toContainText("1–1 (21–15, 20–21)");

  // WP-08: draws leave three Group A teams tied for rank 2; in Group B the team listed first always wins.
  const semifinals = page.getByRole("region", { name: "Semifinals", exact: true });
  await expect(semifinals.getByRole("button", { name: "Start semifinals" })).toBeDisabled();
  await expect(semifinals.getByText("Group A: 9 of 10 matches have no result.")).toBeVisible();
  const openResults = page.getByRole("button", { name: /^Enter result/ });
  for (let remaining = 19; remaining > 0; remaining--) {
    await expect(openResults).toHaveCount(remaining);
    const label = await openResults.first().getAttribute("aria-label");
    const [home, away] = label!.replace("Enter result for ", "").split(" vs ").map((name) => names.indexOf(name)) as [number, number];
    await openResults.first().click();
    const form = page.getByRole("form", { name: /^Result for/ });
    const values = home < 5 ? ["21", "20", "20", "21"] : home < away ? ["21", "10", "21", "10"] : ["10", "21", "10", "21"];
    for (const [index, value] of values.entries()) await form.getByRole("textbox").nth(index).fill(value);
    await form.getByRole("button", { name: "Save result" }).click();
    await expect(form).toHaveCount(0);
  }
  const tie = semifinals.getByRole("region", { name: "Group A: tie for ranks 2 to 4" });
  await expect(tie.getByText("Lots needed")).toBeVisible();
  await expect(semifinals.getByRole("button", { name: "Start semifinals" })).toBeDisabled();
  await expectNoHorizontalOverflow(page);
  const tiedNames = (await tie.getByLabel("Rank 2").locator("option:not([disabled])").allTextContents());
  expect(tiedNames).toHaveLength(3);
  const drawnOrder = [...tiedNames].reverse();
  for (const [index, name] of drawnOrder.entries()) await tie.getByLabel(`Rank ${index + 2}`).selectOption({ label: name });
  await tie.getByRole("button", { name: "Save lot outcome" }).click();
  await expect(tie.getByText("Lots recorded")).toBeVisible();
  await expect(tie.getByRole("listitem")).toHaveText(drawnOrder);
  await expect(semifinals.getByRole("list", { name: "Semifinal pairings" })).toContainText(`${names[5]} B1vs${drawnOrder[0]} A2`);
  await publicPage.reload();
  await expect(publicPage.getByRole("region", { name: "Group A", exact: true }).getByText("* Order decided by drawing lots.")).toBeVisible();
  await expectNoHorizontalOverflow(publicPage);

  await semifinals.getByRole("button", { name: "Start semifinals" }).click();
  await expectNoHorizontalOverflow(page);
  await semifinals.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(semifinals.getByText(/The group stage is closed/)).toBeVisible();
  await expect(semifinals.getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^(Enter|Correct) result/ })).toHaveCount(0);
  await expectNoHorizontalOverflow(page);

  // WP-09: assign and score the semifinals, start the final stage, and publish the bracket.
  await semifinals.getByRole("link", { name: "Go to knockout matches" }).click();
  await expect(page).toHaveURL(/\/organizer\/matches\?stage=knockout$/);
  const semifinalRows = page.getByRole("list", { name: "Semifinals", exact: true }).getByRole("listitem");
  await expect(semifinalRows).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Start final stage" })).toBeDisabled();
  await semifinalRows.first().getByRole("combobox").selectOption({ label: courtName });
  await expect(semifinalRows.first().getByText("Saved")).toBeVisible();
  await publicPage.goto("http://127.0.0.1:3217/upcoming");
  await expect(publicGames).toHaveCount(1);
  await expect(publicGames.first()).toContainText("Semifinal");

  async function enterKnockoutResult(row: ReturnType<typeof semifinalRows.first>, values: string[]) {
    await row.getByRole("button", { name: /^Enter result/ }).click();
    for (const [index, value] of values.entries()) await row.getByRole("textbox").nth(index).fill(value);
    await expectNoHorizontalOverflow(page);
    await row.getByRole("button", { name: "Save result" }).click();
    await expect(row.getByRole("form")).toHaveCount(0);
  }
  await enterKnockoutResult(semifinalRows.first(), ["23", "22", "19", "21", "11", "10"]);
  await expect(semifinalRows.first()).toContainText("2–1 23–22, 19–21, 11–10");
  await expect(page.getByRole("region", { name: "Courts", exact: true }).getByText("1 of 1 free")).toBeVisible();
  await enterKnockoutResult(semifinalRows.nth(1), ["10", "21", "20", "22"]);
  await page.getByRole("button", { name: "Start final stage" }).click();
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  const finalRow = page.getByRole("list", { name: "Final", exact: true }).getByRole("listitem");
  await expect(finalRow).toHaveCount(1);
  await expect(semifinalRows.getByRole("button")).toHaveCount(0);
  await enterKnockoutResult(finalRow, ["21", "19", "21", "3"]);

  await publicPage.goto("http://127.0.0.1:3217/bracket");
  const publicFinal = publicPage.getByRole("article", { name: "Final", exact: true });
  await expect(publicFinal).toContainText("2–0 (21–19, 21–3)");
  await expect(publicFinal.getByText("Winner", { exact: true })).toBeVisible();
  await expect(publicPage.getByRole("button")).toHaveText(["Refresh"]);
  await expectNoHorizontalOverflow(publicPage);

  // WP-10: enable and forfeit the third-place match, correct the forfeit, discard the match, and finalize.
  await page.getByRole("button", { name: "Turn on third-place match" }).click();
  const thirdPlaceRow = page.getByRole("list", { name: "Third-place match", exact: true }).getByRole("listitem");
  await expect(thirdPlaceRow).toHaveCount(1);
  await expect(page.getByText("The third-place match has no result.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Finalize tournament" })).toBeDisabled();
  await thirdPlaceRow.getByRole("button", { name: /^Enter result/ }).click();
  await thirdPlaceRow.getByRole("button", { name: "Record a forfeit" }).click();
  await thirdPlaceRow.getByRole("radio").first().check();
  await thirdPlaceRow.getByRole("button", { name: "Save forfeit" }).click();
  await expectNoHorizontalOverflow(page);
  await thirdPlaceRow.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(thirdPlaceRow.getByText("Forfeit", { exact: true })).toBeVisible();
  await expect(thirdPlaceRow).toContainText("0–2 0–21, 0–21");
  await publicPage.reload();
  await expect(publicPage.getByRole("article", { name: "Third-place match" })).toContainText("Forfeit");
  await expect(publicPage.getByText("Provisional", { exact: true })).toBeVisible();
  await expect(publicPage.getByRole("list", { name: "Placements" }).getByText("To be determined")).toHaveCount(0);
  await expectNoHorizontalOverflow(publicPage);
  await page.getByRole("button", { name: "Turn off third-place match" }).click();
  await expect(page.getByText(/The saved forfeit of .* is discarded/)).toBeVisible();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(thirdPlaceRow).toHaveCount(0);
  await page.getByRole("button", { name: "Finalize tournament" }).click();
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(page.getByText(/The tournament is finalized/)).toBeVisible();
  await expect(finalRow.getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /third-place match/ })).toHaveCount(0);
  await publicPage.reload();
  await expect(publicPage.getByRole("list", { name: "Placements" }).getByRole("listitem")).toHaveCount(4);
  await expect(publicPage.getByText("Provisional", { exact: true })).toHaveCount(0);
  await expectNoHorizontalOverflow(publicPage);

  // WP-11: every public page works without login and shows the finalized tournament.
  await expect(publicPage.getByText(/automatic checks have stopped/)).toBeVisible();
  await publicPage.getByRole("link", { name: "Home", exact: true }).click();
  await expect(publicPage.getByRole("list", { name: "Latest results" }).getByRole("listitem")).toHaveCount(5);
  await expect(publicPage.getByRole("list", { name: "Placements" }).getByRole("listitem")).toHaveCount(4);
  await expectNoHorizontalOverflow(publicPage);
  await publicPage.getByRole("link", { name: "Groups", exact: true }).click();
  await expect(publicPage.getByRole("list", { name: "Group A teams" }).getByRole("listitem")).toHaveCount(5);
  await expectNoHorizontalOverflow(publicPage);
  await publicPage.getByRole("link", { name: "Matches", exact: true }).click();
  await expect(publicPage.getByRole("list", { name: "Round 1 matches" }).getByRole("listitem")).toHaveCount(4);
  await expect(publicPage.getByRole("list", { name: "Knockout matches" }).getByRole("listitem")).toHaveCount(3);
  await publicPage.getByRole("button", { name: "Refresh" }).click();
  await expect(publicPage.getByRole("button", { name: "Refresh" })).toBeVisible();
  await expect(publicPage.getByText(/latest check failed/)).toHaveCount(0);
  await expectNoHorizontalOverflow(publicPage);

  // WP-12: all four resets, smallest first. The last one deletes the test-owned tournament itself.
  const dialog = page.getByRole("dialog");
  async function reset(action: string) {
    await page.goto("/organizer/reset");
    await page.getByRole("button", { name: action, exact: true }).click();
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
    await expectNoHorizontalOverflow(page);
    await dialog.getByRole("button", { name: action, exact: true }).click();
    await expect(dialog).toBeHidden();
  }
  await page.goto("/organizer");
  await page.getByRole("link", { name: "Reset options" }).click();
  await page.getByRole("button", { name: "Reset results", exact: true }).click();
  await expect(dialog).toContainText("This deletes 23 matches and 23 saved results.");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Finalized", { exact: true })).toBeVisible();

  await reset("Reset results");
  await expect(page.getByText("Results were reset. Teams and groups are unchanged.")).toBeVisible();
  await page.getByRole("link", { name: "Tournament setup" }).click();
  await expect(page.getByRole("heading", { name: "Ready to start" })).toBeVisible();
  await expect(page.locator(".court-row")).toHaveCount(1);
  await publicPage.getByRole("button", { name: "Refresh" }).click();
  await expect(publicPage.getByText("Preparation", { exact: true })).toBeVisible();
  await expect(publicPage.getByRole("list", { name: "Knockout matches" })).toHaveCount(0);

  await reset("Reset groups");
  await page.goto("/organizer");
  await expect(page.getByText("10 teams unassigned")).toBeVisible();
  await reset("Reset teams");
  await page.goto("/organizer");
  await expect(page.locator(".team-row")).toHaveCount(0);
  await expect(page.locator(".court-row")).toHaveCount(1);
  await reset("Reset everything");
  await expect(page.getByRole("heading", { name: "No current tournament" })).toBeVisible();
  await publicPage.goto("http://127.0.0.1:3217/");
  await expect(publicPage.getByRole("heading", { level: 1 })).toBeVisible();
  await expectNoHorizontalOverflow(publicPage);
  await spectator.close();
});
