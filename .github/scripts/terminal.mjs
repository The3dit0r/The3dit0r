// Builds terminal.svg: a terminal window that types out the commands below,
// shows their output, holds, then starts over.
// Edit SESSION and run: node .github/scripts/terminal.mjs [out.svg]
import { writeFileSync } from "node:fs";

const SESSION = [
  { cmd: "whoami", out: ["Quân, CS student @ FPT University HCM"] },
  { cmd: "cat now.txt", out: ["Building OctaP: loyalty points on Sui"] },
  { cmd: "cat plans.txt", out: ["→ Ship OctaP v1.0", "→ Go deeper on AI agents and MCP", "→ Land a solutions engineering internship"] },
  { cmd: "ls projects/", out: ["octap-web  octap-core  gdg-landing  learn-ez"] },
];

const out = process.argv[2] ?? "terminal.svg";

// Timing, in seconds.
const START = 0.6;      // before the first keystroke
const KEY = 0.07;       // per typed character
const ENTER = 0.35;     // after the last character, before output appears
const NEXT = 0.7;       // after output, before the next prompt
const HOLD = 4;         // full session stays on screen before restarting

// Layout, in pixels.
const W = 840, BAR = 36, PAD_X = 24, PAD_Y = 22, LINE = 26, FONT = 15;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const f = (n) => n.toFixed(2);

// Each visible piece gets the moment it appears within one loop.
let t = START;
let row = 0;
const lines = []; // { row, parts: [{ text, cls, at }] }

for (const step of SESSION) {
  const prompt = { text: "$ ", cls: "p", at: t };
  const chars = [...step.cmd].map((ch, i) => ({ text: ch, cls: "c", at: t + (i + 1) * KEY }));
  lines.push({ row: row++, parts: [prompt, ...chars] });
  t += step.cmd.length * KEY + ENTER;
  for (const o of step.out) lines.push({ row: row++, parts: [{ text: o, cls: "o", at: t }] });
  t += NEXT;
}
// Final idle prompt with a blinking cursor.
const idleAt = t;
lines.push({ row: row++, parts: [{ text: "$ ", cls: "p", at: idleAt }] });
const LOOP = idleAt + HOLD;

const H = BAR + PAD_Y * 2 + row * LINE - (LINE - FONT) + 4;

// SMIL: a master clock restarts every LOOP seconds. Each piece is hidden when
// the clock starts and shown at its own offset; the later <set> wins.
const show = (at) =>
  `<set attributeName="opacity" to="0" begin="clock.begin"/>` +
  `<set attributeName="opacity" to="1" begin="clock.begin+${f(at)}s"/>`;

const body = lines.map(({ row, parts }) => {
  const y = BAR + PAD_Y + FONT + row * LINE;
  const spans = parts.map((p) => {
    // Typed characters are single <tspan>s so they keep the font's real spacing
    // while hidden; output lines appear whole.
    return `<tspan class="${p.cls}" opacity="0">${esc(p.text)}${show(p.at)}</tspan>`;
  }).join("");
  return `<text x="${PAD_X}" y="${y}">${spans}</text>`;
}).join("\n");

const idleY = BAR + PAD_Y + FONT + (row - 1) * LINE;
const cursor =
  `<text x="${PAD_X}" y="${idleY}"><tspan class="p" opacity="0">$ </tspan>` +
  `<tspan class="k" opacity="0">█` +
  `<set attributeName="opacity" to="0" begin="clock.begin"/>` +
  `<animate attributeName="opacity" values="1;1;0;0" keyTimes="0;0.5;0.5;1" dur="1s" begin="clock.begin+${f(idleAt)}s" repeatCount="indefinite"/>` +
  `</tspan></text>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Terminal: whoami, cat now.txt, cat plans.txt, ls projects">
<style>
  text { font: ${FONT}px ui-monospace, "Cascadia Code", "SF Mono", Menlo, Consolas, "Liberation Mono", monospace; white-space: pre; fill: #e6edf3; }
  .p { fill: #7ee787; font-weight: 600; }
  .c { fill: #e6edf3; }
  .o { fill: #9ba7b4; }
  .k { fill: #e6edf3; }
  .t { font-family: -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; font-size: 12px; fill: #8b949e; white-space: normal; }
</style>
<rect width="${W}" height="${H}" rx="14" fill="#0d1117"><animate id="clock" attributeName="rx" values="14;14" dur="${f(LOOP)}s" begin="0s;clock.end"/></rect>
<rect width="${W}" height="${H}" rx="14" fill="none" stroke="#30363d"/>
<path d="M1 ${BAR} H${W - 1}" stroke="#30363d"/>
<circle cx="22" cy="${BAR / 2}" r="6" fill="#ff5f57"/>
<circle cx="42" cy="${BAR / 2}" r="6" fill="#febc2e"/>
<circle cx="62" cy="${BAR / 2}" r="6" fill="#28c840"/>
<text x="${W / 2}" y="${BAR / 2 + 4}" text-anchor="middle" class="t">the3dit0r@github: ~</text>
${body}
${cursor}
</svg>
`;

writeFileSync(out, svg);
console.log(`${out}: ${W}x${H}, loop ${f(LOOP)}s`);
