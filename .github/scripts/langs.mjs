// Builds langs.svg: the share of code per language across the owner's
// public, non-fork repositories, from GitHub's own language statistics.
// Usage: GITHUB_TOKEN=... node .github/scripts/langs.mjs <username> [out.svg]
import { writeFileSync } from "node:fs";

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
  @media (prefers-color-scheme: dark) {
    text { fill: #f0f6fc; }
    .pct { fill: #9198a1; }
  }
</style>
<text x="${PAD}" y="30" class="title">Most used languages</text>
<clipPath id="bar"><rect x="${PAD}" y="${BAR_Y}" width="${barW}" height="${BAR_H}" rx="5"/></clipPath>
<g clip-path="url(#bar)">${segments}</g>
${legend}
</svg>
`;

writeFileSync(out, svg);
console.log(rows.map((r) => `${r.name} ${r.pct.toFixed(1)}%`).join("\n"));
