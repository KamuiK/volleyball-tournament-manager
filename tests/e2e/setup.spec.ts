import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

const names = Array.from({ length: 10 }, (_, index) => `WP04 Team ${index + 1}`);

async function expectNoHorizontalOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test("authenticated organizer completes tournament setup at mobile width", async ({ browser, page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto("/organizer");
  await expect(page).toHaveURL(/\/login\?callbackUrl=/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();

  const anonymousPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await anonymousPage.goto("/");
  await expect(anonymousPage.getByRole("heading", { level: 1, name: "Volleyball Tournament Manager" })).toBeVisible();
  await anonymousPage.goto("/organizer");
  await expect(anonymousPage).toHaveURL(/\/login\?callbackUrl=/);
  await anonymousPage.goto("/organizer/group-matches");
  await expect(anonymousPage).toHaveURL(/\/login\?callbackUrl=/);
  await anonymousPage.close();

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

  await page.getByRole("link", { name: "View group matches" }).click();
  await expect(page).toHaveURL(/\/organizer\/group-matches$/);
  await expect(page.getByRole("heading", { name: "Rounds" })).toBeVisible();
  const firstRound = page.getByRole("region", { name: "Round 1" });
  await expect(firstRound.getByText("4 matches")).toBeVisible();
  await expect(page.getByText(`${firstGroupATeam} has a bye`)).toBeVisible();
  await expect(page.getByText(`${firstGroupBTeam} has a bye`)).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
