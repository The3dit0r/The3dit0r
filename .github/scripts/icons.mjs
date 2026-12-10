// Builds the icon rows in assets/icons-*.svg, styled like skillicons.dev.
// Icons skillicons has are copied from it; the rest are drawn as matching
// tiles from Simple Icons or Devicon logos.
// Edit ROWS and run: node .github/scripts/icons.mjs
import { mkdirSync, writeFileSync } from "node:fs";

const ROWS = {
  stack: ["ts", "react", "si:tanstack", "vite", "tailwind", "nodejs", "nestjs", "si:drizzle", "si:zod", "supabase", "postgres", "vercel"],
  other: ["cs", "java", "py", "cpp"],
  "octap-web": ["react", "ts", "si:tanstack", "vite", "tailwind", "dev:playwright"],
  "octap-core": ["nestjs", "ts", "postgres", "si:drizzle", "si:zod", "si:sui", "vitest", "docker"],
  tools: ["vscode", "git", "github", "gitlab", "npm", "vitest", "si:eslint", "si:prettier", "dev:playwright", "figma"],
};

// Displayed height in pixels; rows not listed are 48 like skillicons.
const HEIGHT = { "octap-web": 32, "octap-core": 32 };

// Brand colors that are too dark to read on the tile get a lighter shade
// the brand itself uses.
const COLOR = { eslint: "#8080F2" };

const TILE = 256, GAP = 44, BG = "#242938", RADIUS = 60, LOGO = 152;

async function text(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}

// Give every id inside one icon a unique prefix so gradients and clip paths
// from different icons can't collide once they share a file.
function scopeIds(svg, prefix) {
  return svg
    .replace(/\bid="([^"]+)"/g, `id="${prefix}-$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${prefix}-$1)`)
    .replace(/(xlink:)?href="#([^"]+)"/g, (_, x, id) => `${x ?? ""}href="#${prefix}-${id}"`);
}

const inner = (svg) => svg.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");

async function skillicon(id) {
  const wrap = await text(`https://skillicons.dev/icons?i=${id}`);
  // The response wraps the icon's own <svg> in <g transform="translate(0, 0)">.
  const start = wrap.indexOf("<g transform=");
  const end = wrap.lastIndexOf("</g>");
  if (start < 0 || end < start) throw new Error(`Unexpected skillicons response for ${id}`);
  const icon = wrap.slice(wrap.indexOf(">", start) + 1, end).trim();
  return inner(icon);
}

async function simpleIcon(slug) {
  const svg = await text(`https://cdn.simpleicons.org/${slug}`);
  const fill = COLOR[slug] ?? svg.match(/fill="([^"]+)"/)[1];
  const paths = inner(svg).replace(/<title>[\s\S]*?<\/title>/, "");
  const s = LOGO / 24, o = (TILE - LOGO) / 2;
  return `<rect width="${TILE}" height="${TILE}" rx="${RADIUS}" fill="${BG}"/>` +
    `<g transform="translate(${o} ${o}) scale(${s})" fill="${fill}">${paths}</g>`;
}

async function devicon(name) {
  const svg = await text(`https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/${name}/${name}-original.svg`);
  const box = Number(svg.match(/viewBox="0 0 (\d+)/)[1]);
  const size = LOGO + 16, s = size / box, o = (TILE - size) / 2;
  return `<rect width="${TILE}" height="${TILE}" rx="${RADIUS}" fill="${BG}"/>` +
    `<g transform="translate(${o} ${o}) scale(${s})">${inner(svg)}</g>`;
}

async function tile(ref) {
  if (ref.startsWith("si:")) return simpleIcon(ref.slice(3));
  if (ref.startsWith("dev:")) return devicon(ref.slice(4));
  return skillicon(ref);
}

mkdirSync("assets", { recursive: true });
for (const [name, refs] of Object.entries(ROWS)) {
  const tiles = await Promise.all(refs.map(tile));
  const w = refs.length * (TILE + GAP) - GAP;
  const body = tiles.map((t, i) =>
    `<svg x="${i * (TILE + GAP)}" y="0" width="${TILE}" height="${TILE}" viewBox="0 0 ${TILE} ${TILE}" fill="none">${scopeIds(t, `i${i}`)}</svg>`
  ).join("\n");
  const label = refs.map((r) => r.replace(/^\w+:/, "")).join(", ");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${(w * (HEIGHT[name] ?? 48)) / TILE}" height="${HEIGHT[name] ?? 48}" viewBox="0 0 ${w} ${TILE}" fill="none" role="img" aria-label="${label}">\n${body}\n</svg>\n`;
  writeFileSync(`assets/icons-${name}.svg`, svg);
  console.log(`assets/icons-${name}.svg: ${refs.length} icons`);
}
