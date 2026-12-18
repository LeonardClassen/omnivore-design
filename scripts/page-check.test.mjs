// Self-test of scripts/page-check.mjs: the good fixture stays green, the bad fixture trips every check.
// Usage: npm run page-check:test   (exit 1 when the probe misses a planted defect or flags a clean page)
import { spawnSync } from "node:child_process";
import { readFileSync, mkdtempSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { tmpdir } from "node:os";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), "page-check-"));
const run = (fixture, expect) => {
  const json = join(tmp, `${fixture}.json`);
  const r = spawnSync(process.execPath, [here("./page-check.mjs"), here(`./page-check-fixtures/${fixture}.html`), "--expect", expect, "--json", json], { encoding: "utf8" });
  return { code: r.status, out: JSON.parse(readFileSync(json, "utf8")) };
};
const fails = [];
const check = (ok, msg) => { console.log(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) fails.push(msg); };

const good = run("good", ".row=3");
check(good.code === 0, `good page is green (exit ${good.code}; findings: ${good.out.findings.join(" | ") || "none"})`);

const bad = run("bad", ".row=3");
check(bad.code === 1, `bad page exits 1 (exit ${bad.code})`);
for (const c of ["overflow", "expect", "anchors", "min-font", "errors", "axe"]) {
  check(bad.out.report.some((x) => x.check === c && !x.ok), `bad page trips '${c}'`);
}
check(bad.out.report.some((x) => x.check === "axe" && /color-contrast/.test(x.detail)), "axe reports the faint text (color-contrast)");
console.log(fails.length ? `page-check self-test: ${fails.length} failed` : "page-check self-test: green");
process.exit(fails.length ? 1 : 0);
