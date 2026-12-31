// Read-only check of the public pages against NFR-03, under the conditions of D-37: a 390px phone with a 4x slower
// processor, 1.6 Mbit/s, and 150 ms latency, while 50 spectators refresh at the same time.
// Usage: npm run test:performance -- https://host.example
import { chromium } from "@playwright/test";

const viewers = 50;
const targetMs = 3000;
const runs = 3;
const sections = { "/": "home", "/groups": "groups", "/matches": "matches", "/upcoming": "upcoming", "/standings": "standings", "/bracket": "bracket" };

const input = process.argv[2];
if (!input || !URL.canParse(input)) {
  console.error("Usage: npm run test:performance -- https://host.example");
  process.exit(2);
}
const base = new URL(input).origin;
const quantile = (values, q) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * q) - 1];

async function refreshOnce(section) {
  const started = performance.now();
  let ok = false;
  try {
    const response = await fetch(`${base}/api/public/${section}`, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    await response.arrayBuffer();
    ok = response.ok;
  } catch { /* Counted as failed. */ }
  return { ok, ms: performance.now() - started };
}

const response = await fetch(`${base}/api/public/groups`, { cache: "no-store" }).catch(() => null);
const snapshot = response?.ok ? await response.json() : null;
if (!snapshot) {
  console.error(`No public data from ${base}. Check the address and the database connection.`);
  process.exit(2);
}
const teamCount = snapshot.data?.groups?.reduce((sum, group) => sum + group.rows.length, 0) ?? 0;
console.log(`Tournament data: ${teamCount} teams, stage ${snapshot.tournament?.stage ?? "none"}.`);
const representative = teamCount === 12;

const browser = await chromium.launch();
/** Time until the page shows its content instead of the loading state, on a new phone without cached files. */
async function openPage(path) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1_600_000 / 8, uploadThroughput: 750_000 / 8 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.addInitScript(() => {
      window.contentShown = new Promise((resolve, reject) => {
        const check = () => {
          if (performance.now() > 20_000) return void reject(new Error("No content within 20 seconds."));
          // The finished page marks its main region as not busy. Its content arrives later in the same response.
          const main = [...document.querySelectorAll("main:not([aria-busy='true'])")].find((element) => element.querySelector("h1") && element.getClientRects().length > 0);
          if (!main) return void requestAnimationFrame(check);
          // A failed load has the same frame with a message instead of data.
          if (main.textContent.includes("could not be loaded")) return void reject(new Error("The page showed its error message."));
          requestAnimationFrame(() => resolve(performance.now()));
        };
        check();
      });
    });
    await page.goto(`${base}${path}`, { waitUntil: "commit", timeout: 30_000 });
    return await page.evaluate(() => window.contentShown);
  } finally {
    await context.close();
  }
}

let failed = false;
try {
  for (const [path, section] of Object.entries(sections)) {
    const loads = [];
    const refreshes = [];
    // Pages are measured one after another: parallel browsers would slow each other down and distort the result.
    for (let run = 0; run < runs; run++) {
      let loading = true;
      const page = openPage(path).catch((error) => {
        console.error(`${path}: ${error.message.split("\n")[0]}`);
        return Infinity;
      }).finally(() => { loading = false; });
      // Wave after wave, so that the spectators are refreshing for the whole time the page loads.
      while (loading) refreshes.push(...await Promise.all(Array.from({ length: viewers }, () => refreshOnce(section))));
      loads.push(await page);
    }
    const median = quantile(loads, 0.5);
    const errors = refreshes.filter(({ ok }) => !ok).length;
    const passed = median <= targetMs && loads.every(Number.isFinite) && errors === 0;
    failed ||= !passed;
    console.log(`${passed ? "PASS" : "FAIL"} ${path.padEnd(10)} content ${Math.round(median)} ms (slowest ${Math.round(Math.max(...loads))}), ${viewers} refreshes at once: 95% within ${Math.round(quantile(refreshes.map(({ ms }) => ms), 0.95))} ms, ${errors} failed`);
  }
} finally {
  await browser.close();
}
if (!representative) {
  console.error("NOT REPRESENTATIVE: the target needs a tournament with 12 teams in groups.");
  failed = true;
}
process.exit(failed ? 1 : 0);
