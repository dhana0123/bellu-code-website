import "./style.css";
import "./feature-demo.css";
import "./theme.js";
import { calmFrame, createRouteSwitcher } from "./app-embed.js";
import { codeStages, secureStages } from "./features-data.js";
const $ = (selector, root = document) => root.querySelector(selector);
const LAYOUT_WIDTH = 1280;
const SLIDE_MS = 6000;
// One dark brand shade per feature, cycling green, blue, purple, pink and gold (the "Dark" shades of the brand palette).
const BG_COLORS = ["#038E44", "#034EA4", "#6E1AA2", "#A9119D", "#CB830F"];
// Every built feature in one line: the Secure layer first, then the Code layer.
const slides = [["Secure", secureStages], ["Code", codeStages]].flatMap(([layer, stages]) =>
  Object.values(stages).flatMap((stage) => stage.features.map((feature) => ({ ...feature, layer, stage: stage.label }))),
);
// Isometric tile grid like the hero page: white-lined rhombus tiles, tinted white so the pastel shows through.
function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function renderGrid(svg) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const W = 150;
  const H = 75;
  const ox = width / 2;
  const oy = -H * 2;
  const span = Math.ceil((width / W + height / H) / 2) + 6;
  const point = (i, j) => [ox + (i - j) * (W / 2), oy + (i + j) * (H / 2)];
  const random = seededRandom(7);
  // Dark page: tiles are a little lighter or darker than the background so the white text stays readable.
  const fills = ["rgb(255 255 255 / 0.04)", "rgb(255 255 255 / 0.08)", "rgb(255 255 255 / 0.12)", "rgb(0 0 0 / 0.08)", "rgb(0 0 0 / 0.14)", "rgb(0 0 0 / 0.2)"];
  let tiles = "";
  for (let j = -span; j < span; j += 1) {
    let i = -span;
    while (i < span) {
      const length = random() < 0.55 ? 2 : 1;
      const corners = [point(i, j), point(i + length, j), point(i + length, j + 1), point(i, j + 1)];
      const visible = corners.some(([x, y]) => x > -W && x < width + W && y > -H && y < height + H);
      if (visible) {
        const fill = fills[Math.floor(random() * fills.length)];
        tiles += `<polygon class="iso-tile" points="${corners.map((p) => p.join(",")).join(" ")}" fill="${fill}" style="animation-delay:${-(random() * 5).toFixed(2)}s"/>`;
      }
      i += length;
    }
  }
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
  svg.innerHTML = `<g stroke="rgb(255 255 255 / 0.3)" stroke-width="1.5" stroke-linejoin="round">${tiles}</g>`;
}
const grid = $("#fd-grid");
if (grid) {
  renderGrid(grid);
  let resizeTimer;
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => renderGrid(grid), 150);
  });
}
const root = $(".fd");
const info = $(".fd-text");
const screen = $("#fd-screen");
const app = $("#fd-app");
const progress = $("#fd-progress");
// The app fills the whole window: it is laid out 1280 px wide and as tall as the window needs, then scaled.
function fit() {
  const scale = screen.clientWidth / LAYOUT_WIDTH;
  if (!scale || !screen.clientHeight) return;
  screen.style.setProperty("--app-scale", String(scale));
  app.style.width = `${LAYOUT_WIDTH}px`;
  app.style.height = `${Math.ceil(screen.clientHeight / scale)}px`;
}
fit();
if ("ResizeObserver" in window) new ResizeObserver(fit).observe(screen);
else window.addEventListener("resize", fit);
calmFrame(app, screen);
const showPage = createRouteSwitcher(app);
root.style.setProperty("--fd-duration", `${SLIDE_MS}ms`);
let current = -1;
let timer;
let paused = false;
let swap;
function schedule() {
  window.clearTimeout(timer);
  if (paused || document.hidden) return;
  timer = window.setTimeout(() => go((current + 1) % slides.length), SLIDE_MS);
}
function restartProgress() {
  // Reset the bar to zero, then let it fill over one slide.
  progress.classList.remove("is-running");
  void progress.offsetWidth;
  if (!paused) progress.classList.add("is-running");
}
function go(index, { animate = true } = {}) {
  const slide = slides[index];
  if (!slide) return;
  current = index;
  restartProgress();
  root.style.setProperty("--fd-bg", BG_COLORS[index % BG_COLORS.length]);
  const render = () => {
    $("#fd-stage").textContent = `${slide.layer} · ${slide.stage}`.toUpperCase();
    $("#fd-title").textContent = slide.title;
    $("#fd-desc").textContent = slide.description;
    showPage(slide.page, slide.dock ?? slide.click, slide.app);
    info.classList.remove("is-changing");
  };
  window.clearTimeout(swap);
  if (animate) {
    info.classList.add("is-changing");
    swap = window.setTimeout(render, 200);
  } else render();
  window.history.replaceState(null, "", `#${slide.id}`);
  schedule();
}
function setPaused(value) {
  paused = value;
  if (paused) {
    window.clearTimeout(timer);
    progress.classList.remove("is-running");
  } else go(current, { animate: false });
}
document.addEventListener("visibilitychange", schedule);
document.addEventListener("keydown", (event) => {
  if (event.key === "ArrowRight") go((current + 1) % slides.length);
  else if (event.key === "ArrowLeft") go((current - 1 + slides.length) % slides.length);
  else if (event.key === " " && event.target === document.body) { event.preventDefault(); setPaused(!paused); }
});
// Open on the feature named in the link (#feature-id), otherwise the first one.
const start = slides.findIndex((slide) => `#${slide.id}` === window.location.hash);
go(Math.max(0, start), { animate: false });
