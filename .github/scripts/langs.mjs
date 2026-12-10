// Builds langs.svg: the share of code per language across the owner's
// public, non-fork repositories, from GitHub's own language statistics,
// plus a count of the lines of code in those repositories.
// Usage: GITHUB_TOKEN=... node .github/scripts/langs.mjs <username> [out.svg]
import { writeFileSync, readFileSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, extname } from "node:path";

const user = process.argv[2];
const out = process.argv[3] ?? "langs.svg";
const TOP = 6;
const IGNORE = new Set(["Batchfile"]);

const COLORS = {
  TypeScript: "#3178c6", JavaScript: "#f1e05a", CSS: "#663399", HTML: "#e34c26",
  "C++": "#f34b7d", C: "#555555", "C#": "#178600", Java: "#b07219",
  Python: "#3572A5", Rust: "#dea584", Ruby: "#701516", Shell: "#89e051",
  PLpgSQL: "#336790", SCSS: "#c6538c", Vue: "#41b883", Go: "#00ADD8",
};
const OTHER = "#8b949e";

const headers = { Accept: "application/vnd.github+json" };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function get(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

const repos = await get(`https://api.github.com/users/${user}/repos?per_page=100&type=owner`);
const totals = {};
for (const repo of repos) {
  if (repo.fork || repo.archived) continue;
  const langs = await get(repo.languages_url);
  for (const [lang, bytes] of Object.entries(langs)) {
    if (!IGNORE.has(lang)) totals[lang] = (totals[lang] ?? 0) + bytes;
  }
}

// Lines of code: non-blank lines in tracked source files. Dependencies,
// build output, lock files and minified files are left out.
const CODE = new Set([".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".css", ".scss", ".sass", ".less",
  ".html", ".vue", ".svelte", ".astro", ".c", ".h", ".cpp", ".hpp", ".cc", ".cs", ".java", ".py", ".rb", ".go", ".rs",
  ".sh", ".ps1", ".sql", ".move", ".kt", ".swift", ".php"]);
const SKIP = /(^|\/)(node_modules|dist|build|out|coverage|vendor|\.next|\.nuxt|\.vercel|bin|obj)\//;
const MINIFIED = /\.min\.(js|css)$/;

function countLines(cloneUrl) {
  const dir = mkdtempSync(join(tmpdir(), "loc-"));
  try {
    execFileSync("git", ["clone", "--depth", "1", "--quiet", cloneUrl, dir], { stdio: "ignore" });
    const files = execFileSync("git", ["-C", dir, "ls-files", "-z"], { encoding: "utf8", maxBuffer: 64 << 20 })
      .split("\0").filter((f) => f && CODE.has(extname(f).toLowerCase()) && !SKIP.test(f) && !MINIFIED.test(f));
    let lines = 0;
    for (const f of files) {
      const path = join(dir, f);
      if (statSync(path).size > 1 << 20) continue;
      const text = readFileSync(path, "utf8").split("\n");
      if (text.some((l) => l.length > 2000)) continue; // bundled or generated
      lines += text.filter((l) => l.trim()).length;
    }
    return lines;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

let loc = 0;
for (const repo of repos) {
  if (repo.fork || repo.archived) continue;
  loc += countLines(repo.clone_url);
}

const sum = Object.values(totals).reduce((a, b) => a + b, 0);
if (!sum) throw new Error("No language data found");
const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
const rows = sorted.slice(0, TOP).map(([name, b]) => ({ name, pct: (b / sum) * 100, color: COLORS[name] ?? OTHER }));
const rest = sorted.slice(TOP).reduce((a, [, b]) => a + b, 0);
if (rest) rows.push({ name: "Other", pct: (rest / sum) * 100, color: OTHER });

// Wide layout: sized for the full width of a GitHub profile README.
const W = 840, PAD = 20, BAR_Y = 48, BAR_H = 12, ROW_H = 26, COLS = 4;
const barW = W - PAD * 2;
let x = PAD;
const segments = rows.map((r) => {
  const w = (r.pct / 100) * barW;
  const seg = `<rect x="${x.toFixed(2)}" y="${BAR_Y}" width="${w.toFixed(2)}" height="${BAR_H}" fill="${r.color}"/>`;
  x += w;
  return seg;
}).join("");

const colW = barW / COLS;
const legend = rows.map((r, i) => {
  const lx = PAD + (i % COLS) * colW;
  const ly = BAR_Y + BAR_H + 28 + Math.floor(i / COLS) * ROW_H;
  const pct = r.pct < 0.1 ? "<0.1" : r.pct.toFixed(1);
  return `<circle cx="${lx + 5}" cy="${ly - 4}" r="5" fill="${r.color}"/>` +
    `<text x="${lx + 16}" y="${ly}" class="name">${r.name}</text>` +
    `<text x="${lx + colW - 12}" y="${ly}" class="pct" text-anchor="end">${pct}%</text>`;
}).join("");

const H = BAR_Y + BAR_H + 28 + Math.ceil(rows.length / COLS) * ROW_H;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Most used languages">
<style>
  text { font: 13px -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; fill: #1f2328; }
  .title { font-size: 15px; font-weight: 600; }
  .pct { fill: #59636e; font-variant-numeric: tabular-nums; }
  .loc { font-weight: 600; fill: #1f2328; }
  @media (prefers-color-scheme: dark) {
    text { fill: #f0f6fc; }
    .pct { fill: #9198a1; }
    .loc { fill: #f0f6fc; }
  }
</style>
<text x="${PAD}" y="30" class="title">Most used languages</text>
<text x="${W - PAD}" y="30" class="pct" text-anchor="end"><tspan class="loc">${loc.toLocaleString("en-US")}</tspan> lines of code</text>
<clipPath id="bar"><rect x="${PAD}" y="${BAR_Y}" width="${barW}" height="${BAR_H}" rx="5"/></clipPath>
<g clip-path="url(#bar)">${segments}</g>
${legend}
</svg>
`;

writeFileSync(out, svg);
console.log(`${loc} lines of code`);
console.log(rows.map((r) => `${r.name} ${r.pct.toFixed(1)}%`).join("\n"));
