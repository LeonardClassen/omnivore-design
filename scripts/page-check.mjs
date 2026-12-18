// Page check: the probe every Omnivore web result passes before anyone is shown it (artifact, cockpit page, HMI view).
// Rule: ~/.claude/CLAUDE.md "Web results are checked with Playwright, not only by eye" (operator 2026-12-18).
//
// Usage:
//   npm run page-check -- <file.html | URL> [--expect "<css selector>=<count>"]... [--json out.json]
//   node scripts/page-check.mjs page.html --expect "#kabel .omv-trow=39" --expect "#schrank .omv-trow=40"
// Exit 0 = every check green, 1 = a finding, 2 = the page could not be loaded.
//
// Checked in three views (1200 px light, 412 px dark, 360 px light):
//   overflow   the page never scrolls sideways (document scrollWidth <= viewport width)
//   expect     each --expect selector matches exactly that many elements: counts on the page equal the source
//   anchors    every in-page link (href="#id") has its target
//   min-font   no text under MIN_FONT_PX, except inside .omv-badge, .omv-eyebrow, .omv-thead (sized by this design system)
//   errors     no uncaught script error (pageerror)
//   axe        axe-core WCAG 2.0/2.1/2.2 A + AA (includes colour contrast); the same tags as scripts/a11y.mjs
// A screenshot is not taken here: look at the page once AFTER this is green, for the overall impression.
import { chromium } from "playwright";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";

const AXE = readFileSync(fileURLToPath(new URL("../node_modules/axe-core/axe.min.js", import.meta.url)), "utf8");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const MIN_FONT_PX = 13;
const DESIGN_SMALL = ".omv-badge, .omv-eyebrow, .omv-thead";
const VIEWS = [
  { name: "desktop light", width: 1200, scheme: "light" },
  { name: "phone dark", width: 412, scheme: "dark" },
  { name: "small light", width: 360, scheme: "light" },
];

const args = process.argv.slice(2);
const target = args.find((a, i) => !a.startsWith("--") && !["--expect", "--json"].includes(args[i - 1]));
if (!target) { console.error("usage: page-check <file.html | URL> [--expect 'selector=count']... [--json out.json]"); process.exit(2); }
const expects = args.flatMap((a, i) => (a === "--expect" ? [args[i + 1]] : [])).map((e) => {
  const at = e.lastIndexOf("=");
  return { selector: e.slice(0, at), count: Number(e.slice(at + 1)) };
});
const jsonOut = args[args.indexOf("--json") + 1] && args.includes("--json") ? args[args.indexOf("--json") + 1] : null;
const url = /^https?:|^file:/.test(target) ? target : (existsSync(target) ? pathToFileURL(resolve(target)).href : null);
if (!url) { console.error(`page-check: cannot find ${target}`); process.exit(2); }

const browser = await chromium.launch();
const findings = [];
const report = [];
try {
  for (const v of VIEWS) {
    const page = await browser.newPage({ viewport: { width: v.width, height: 900 }, colorScheme: v.scheme });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    try { await page.goto(url, { waitUntil: "load", timeout: 30000 }); }
    catch (e) { console.error(`page-check: ${v.name}: page did not load: ${e.message}`); process.exit(2); }
    await page.waitForTimeout(250);
    const r = await page.evaluate(({ expects, minFont, designSmall }) => {
      const textEls = [...document.querySelectorAll("body *")].filter((e) =>
        [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.getClientRects().length);
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        counts: expects.map((x) => ({ ...x, found: document.querySelectorAll(x.selector).length })),
        badAnchors: [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute("href"))
          .filter((h) => h.length > 1 && !document.getElementById(decodeURIComponent(h.slice(1)))),
        small: textEls.filter((e) => !e.closest(designSmall) && parseFloat(getComputedStyle(e).fontSize) < minFont)
          .map((e) => `${e.tagName.toLowerCase()} ${parseFloat(getComputedStyle(e).fontSize)}px "${e.textContent.trim().slice(0, 30)}"`),
      };
    }, { expects, minFont: MIN_FONT_PX, designSmall: DESIGN_SMALL });
    await page.addScriptTag({ content: AXE });
    const axe = await page.evaluate(async (tags) => {
      // eslint-disable-next-line no-undef
      const res = await axe.run(document, { runOnly: { type: "tag", values: tags } });
      return res.violations.map((x) => ({ id: x.id, n: x.nodes.length, sample: x.nodes[0]?.target?.join(" ") ?? "" }));
    }, TAGS);
    const add = (check, ok, detail) => { report.push({ view: v.name, check, ok, detail }); if (!ok) findings.push(`${v.name}: ${check}: ${detail}`); };
    add("overflow", r.overflow <= 0, `${r.overflow} px wider than the screen`);
    for (const c of r.counts) add("expect", c.found === c.count, `${c.selector}: ${c.found} found, ${c.count} expected`);
    add("anchors", !r.badAnchors.length, r.badAnchors.join(", ") || "all resolve");
    add("min-font", !r.small.length, r.small.slice(0, 5).join("; ") + (r.small.length > 5 ? ` (+${r.small.length - 5})` : ""));
    add("errors", !errors.length, errors.slice(0, 3).join("; "));
    add("axe", !axe.length, axe.map((x) => `${x.id} x${x.n} (${x.sample})`).join("; "));
    await page.close();
  }
} finally {
  await browser.close();
}

for (const v of VIEWS) {
  const rows = report.filter((x) => x.view === v.name);
  console.log(`${rows.every((x) => x.ok) ? "ok  " : "FAIL"} ${v.name}`);
  for (const x of rows.filter((x) => !x.ok)) console.log(`     ${x.check}: ${x.detail}`);
}
if (!expects.length) console.log("note: no --expect given; counts against the source are not checked");
console.log(findings.length ? `page-check: ${findings.length} finding(s)` : "page-check: green");
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ url, report, findings }, null, 1));
process.exit(findings.length ? 1 : 0);
