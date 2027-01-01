import "./style.css";
import "./theme.js";
import { calmFrame, fitFrame, startHeroDemo } from "./app-embed.js";
const $ = (selector, root = document) => root.querySelector(selector);
function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function renderHeroGrid(svg) {
  const NS = "http://www.w3.org/2000/svg";
  const W = 150;
  const H = 75;
  const ox = 700;
  const oy = -300;
  const point = (i, j, z = 0) => [ox + (i - j) * (W / 2), oy + (i + j) * (H / 2) - z];
  const poly = (points, fill, extra = "") => `<polygon points="${points.map((p) => p.join(",")).join(" ")}" fill="${fill}" ${extra}/>`;
  const random = seededRandom(7);
  const palette = [
    ["#ffd9cc", 5], ["#ffe9e1", 4], ["#fff3ee", 3], ["#ffcdbb", 2], ["#ffbfa8", 2],
    ["#ffb299", 1.2], ["#ff9d7e", 1.2], ["#ffe0d3", 1], ["#ff8660", 0.6], ["#ff7448", 0.5],
    ["#ff6038", 0.5], ["#ffc7b3", 0.5],
  ];
  const total = palette.reduce((sum, [, weight]) => sum + weight, 0);
  const pick = () => {
    let r = random() * total;
    for (const [color, weight] of palette) { r -= weight; if (r <= 0) return color; }
    return palette[0][0];
  };

  let tiles = "";
  for (let j = 0; j < 26; j += 1) {
    let i = 0;
    while (i < 26) {
      const length = random() < 0.55 ? 2 : 1;
      const corners = [point(i, j), point(i + length, j), point(i + length, j + 1), point(i, j + 1)];
      const visible = corners.some(([x, y]) => x > -W && x < 1400 + W && y > -H && y < 640 + H);
      if (visible) tiles += poly(corners, pick(), 'class="iso-tile"');
      i += length;
    }
  }

  const slabs = [
    { i: 9, j: 10, a: 1, b: 3, z: 150, label: "DISCOVER", sub: "DEPENDENCY INVENTORY" },
    { i: 12, j: 7, a: 1, b: 3, z: 120, label: "ASSESS", sub: "RISK PRIORITIZATION" },
    { i: 13, j: 12, a: 1, b: 2, z: 230, label: "BELLU CODE", sub: "SECURITY-FIRST", hero: true },
    { i: 16, j: 9, a: 1, b: 3, z: 140, label: "DETECT", sub: "ALERT TRIAGE" },
  ].sort((p, q) => (p.i + p.j) - (q.i + q.j));

  const slabMarkup = slabs.map(({ i, j, a, b, z, label, sub, hero }) => {
    // Light top, brand red on one side, dark on the labelled side (white text reads well).
    const top = hero ? "#ff7448" : "#ffb299";
    const left = hero ? "#e0381a" : "#ff8660";
    const right = hero ? "#0a0a0a" : "#1d1f1c";
    const shadow = poly([point(i, j + b), point(i + a, j + b), point(i + a + 0.6, j + b + 0.6), point(i + 0.6, j + b + 0.6)], "rgb(160 40 20 / 18%)");
    const faceTop = poly([point(i, j, z), point(i + a, j, z), point(i + a, j + b, z), point(i, j + b, z)], top, 'stroke="#ffffff" stroke-opacity=".5"');
    const faceLeft = poly([point(i, j + b, z), point(i + a, j + b, z), point(i + a, j + b), point(i, j + b)], left);
    const faceRight = poly([point(i + a, j + b, z), point(i + a, j, z), point(i + a, j), point(i + a, j + b)], right);
    // Labels sit on the right face, which runs up and to the right.
    const [tx, ty] = point(i + a, j + b, z);
    const text = `<g transform="matrix(1,-0.5,0,1,${tx + 14},${ty + 30})" fill="#ffffff" font-family="IBM Plex Mono, monospace">
      <text font-size="15" letter-spacing="1.5">${label}</text>
      <text y="22" font-size="10" letter-spacing="1" opacity=".75">${sub}</text>
    </g>`;
    return `<g class="iso-slab">${shadow}${faceLeft}${faceRight}${faceTop}${text}</g>`;
  }).join("");

  svg.innerHTML = `<g stroke="#ffffff" stroke-width="1.5" stroke-linejoin="round">${tiles}</g>${slabMarkup}`;
}


const heroGrid = $("#hero-grid");
if (heroGrid) renderHeroGrid(heroGrid);
const HERO_LAYOUT_WIDTH = 1280;
const heroApp = $("#hero-app");
if (heroApp) {
  fitFrame(heroApp, HERO_LAYOUT_WIDTH);
  calmFrame($("iframe", heroApp), heroApp);
  startHeroDemo({
    container: heroApp,
    frame: $("iframe", heroApp),
    cursor: $("#demo-cursor"),
    hint: $("#demo-hint"),
    layoutWidth: HERO_LAYOUT_WIDTH,
  });
}
const toggle = $(".menu-toggle");
if (toggle) toggle.addEventListener("click", () => {
  const open = toggle.getAttribute("aria-expanded") !== "true";
  toggle.setAttribute("aria-expanded", String(open));
  $("#primary-links").classList.toggle("is-open", open);
});
// Demo only: animate the static background so it looks alive on screen recordings.
const style = document.createElement("style");
style.textContent = `
@keyframes demoTile { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
@keyframes demoSlab { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-14px); } }
.iso-tile { animation: demoTile 4s ease-in-out infinite; }
.iso-slab { animation: demoSlab 5s ease-in-out infinite; }
`;
document.head.append(style);
document.querySelectorAll(".iso-tile").forEach((tile, i) => { tile.style.animationDelay = `${-((i * 37) % 40) / 10}s`; });
document.querySelectorAll(".iso-slab").forEach((slab, i) => { slab.style.animationDelay = `${-i * 1.2}s`; });
// Demo only: hero fills the whole window (width and height), title spans the full width.
const fill = document.createElement("style");
fill.textContent = `
main { display: block; }
.hero.container { max-width: none; width: 100%; min-height: 100vh; padding: 0; display: flex; flex-direction: column; }
.hero h1 { max-width: none; width: 100%; padding: 28px 32px 0; font-size: clamp(28px, 4.3vw, 96px); text-wrap: balance; }
.hero-stage { flex: 1; margin-top: 24px; padding: 32px; display: flex; align-items: center; justify-content: center; }
.hero-stage .app-frame { margin: 0; width: min(100%, calc((100vh - 200px) * 16 / 9)); }
`;
document.head.append(fill);
// Demo only: title sits inside the background.
const inside = document.createElement("style");
inside.textContent = `
.hero-stage { flex-direction: column; gap: 28px; margin-top: 0; padding: 40px 32px 32px; }
.hero-stage h1 { position: relative; z-index: 2; padding: 0; text-align: center; font-size: clamp(28px, 4vw, 88px); }
.hero-stage .app-frame { flex: none; }
.hero-stage .app-frame { width: min(100%, calc((100vh - 230px) * 16 / 9)); }
`;
document.head.append(inside);
// Demo only: no title, so the preview gets the space.
const noTitle = document.createElement("style");
noTitle.textContent = `.hero-stage { padding: 32px; } .hero-stage .app-frame { width: min(100%, calc((100vh - 64px) * 16 / 9)); }`;
document.head.append(noTitle);
