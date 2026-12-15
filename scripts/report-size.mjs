import { existsSync, readFileSync } from "node:fs";
import { brotliCompressSync, gzipSync } from "node:zlib";

// Metro reads the ES module. It ships unminified (the app's bundler minifies), so the budget is
// a few kB over the measured size, tight enough to catch an accidentally bundled peer. Raise it
// deliberately, in the same commit as the code that needs it.
const BUDGETS = { "build/index.mjs": 15_000 };
const OUTPUTS = [
  ...Object.keys(BUDGETS),
  "build/index.cjs",
  "build/index.d.ts",
];

const missing = OUTPUTS.filter((file) => !existsSync(file));
if (missing.length > 0) {
  console.error(
    `report-size: missing ${missing.join(", ")}; run "npm run build" first`
  );
  process.exit(1);
}

const kb = (bytes) => `${(bytes / 1000).toFixed(2)} kB`;
let over = false;
console.log("| File | Raw | Gzip | Brotli | Gzip budget |");
console.log("| --- | --- | --- | --- | --- |");
for (const file of OUTPUTS) {
  const content = readFileSync(file);
  const gzip = gzipSync(content, { level: 9 }).length;
  const budget = BUDGETS[file];
  console.log(
    `| \`${file}\` | ${kb(content.length)} | ${kb(gzip)} | ${kb(brotliCompressSync(content).length)} | ${budget === undefined ? "" : kb(budget)} |`
  );
  if (budget !== undefined && gzip > budget) {
    console.error(`${file}: ${kb(gzip)} gzip is over its ${kb(budget)} budget`);
    over = true;
  }
}
process.exit(over ? 1 : 0);
