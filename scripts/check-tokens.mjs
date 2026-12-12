// Tokens-only gate: a kit stylesheet may take colours only from tokens.css.
// Fails on a colour literal (hex, rgb()/hsl()/oklch(), white/black) outside comments.
// Usage: npm run check:tokens            (checks diagram.css)
//        node scripts/check-tokens.mjs a.css b.css
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const files = process.argv.slice(2).length ? process.argv.slice(2) : [fileURLToPath(new URL("../diagram.css", import.meta.url))];
const LITERAL = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\(|:\s*(?:white|black)\b|\s(?:white|black)\s*;/g;

let hits = 0;
for (const f of files) {
  // Blank out comments but keep line breaks so reported line numbers stay right.
  const src = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  src.split("\n").forEach((line, i) => {
    for (const m of line.matchAll(LITERAL)) {
      hits++;
      console.log(`FAIL ${f}:${i + 1}  colour literal "${m[0].trim()}" - use a token from tokens.css`);
    }
  });
}
console.log(hits ? `${hits} colour literal(s)` : `ok   ${files.length} file(s) use tokens only`);
process.exit(hits ? 1 : 0);
