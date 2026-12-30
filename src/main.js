import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { splitBlurText } from "./blur-text.js";
import "./style.css";
import "./theme.js";
import "./header.js";
import { renderPricing } from "./pricing.js";
import { POSTS, artSvg } from "./posts.js";
import { calmFrame, createRouteSwitcher, fitFrame, forwardWheel, startHeroDemo } from "./app-embed.js";
renderPricing(document.querySelector("#price-grid"));

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// Soft, eased scrolling. Each wheel step glides over 1s on an ease-out
// curve (fast start, long slow finish). It runs even when the OS reports
// reduced motion, because it only follows the user's own scrolling.
// Inner scroll areas opt out with data-lenis-prevent.
const lenis = new Lenis({
  autoRaf: true,
  duration: 1,
  easing: (t) => 1 - (1 - t) ** 3, // easeOutCubic
  wheelMultiplier: 1,
  respectReducedMotion: false,
  // Sticky header (nav) height plus a little space.
  anchors: { offset: -72 },
});

// Hero: pastel isometric floor with labelled slabs (static; animation can be
// added later on the .iso-tile and .iso-slab groups).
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

// Sources: a pale isometric cube field with a line running through it. Each
// connector is a coloured box on the line with its real logo on the front
// face. Logos are read from the screen-reader list (#source-list) so the
// markup lives in one place.
function renderSourcesScene(svg, list) {
  const W = 1200;
  const H = 440;
  const point = (x, y) => `${x.toFixed(1)},${y.toFixed(1)}`;
  const poly = (pts, fill, extra = "") => `<polygon points="${pts.map(([x, y]) => point(x, y)).join(" ")}" fill="${fill}" ${extra}/>`;
  // (x, y) is the front corner of the top face; the body hangs below it.
  const cubeFaces = (x, y, s) => {
    const h = s * 0.866;
    return {
      top: [[x, y - s], [x + h, y - s / 2], [x, y], [x - h, y - s / 2]],
      left: [[x - h, y - s / 2], [x, y], [x, y + s], [x - h, y + s / 2]],
      right: [[x, y], [x + h, y - s / 2], [x + h, y + s / 2], [x, y + s]],
    };
  };

  // Background field: scattered cubes one or two high, drawn back to front.
  const random = seededRandom(11);
  const S = 92;
  const cells = [];
  for (let gx = -8; gx <= 16; gx += 1) {
    for (let gy = -8; gy <= 16; gy += 1) {
      const x = 600 + (gx - gy) * S * 0.866;
      const y = 40 + (gx + gy) * S * 0.5;
      if (x < -S || x > W + S || y < -S || y > H + S * 1.6) continue;
      const r = random();
      if (r > 0.42) continue;
      cells.push({ x, y, height: r < 0.12 ? 2 : 1, depth: gx + gy });
    }
  }
  cells.sort((a, b) => a.depth - b.depth || a.x - b.x);
  let field = "";
  cells.forEach(({ x, y, height }) => {
    for (let z = 0; z < height; z += 1) {
      const f = cubeFaces(x, y - z * S, S);
      // Background cubes: deeper grey-green left faces, a softer echo of the dark sides.
      field += poly(f.left, "#b4bcae") + poly(f.right, "#dde3d8") + poly(f.top, "#edf1ea");
    }
  });

  // Boxes sit up and down across the scene and are wired as a network. Every
  // link runs only along the two isometric directions (30 degrees down-right
  // and up-right, the same angles as the cube edges), so it bends once like a
  // track on the grid instead of cutting straight across.
  const nodes = [
    { x: 110, y: 160 }, { x: 255, y: 320 }, { x: 395, y: 135 }, { x: 540, y: 290 },
    { x: 680, y: 120 }, { x: 820, y: 300 }, { x: 960, y: 150 }, { x: 1095, y: 310 },
  ];
  // Neighbours along the row, plus fixed cross links one box further away.
  const links = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [0, 2], [1, 3], [3, 5], [4, 6], [5, 7]];
  const T = Math.tan(Math.PI / 6); // isometric slope, about 0.577
  // Split the gap into a down-right run (+x, +T·x) and an up-right run (+x, -T·x).
  const isoPath = ([x1, y1], [x2, y2]) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const down = (dx + dy / T) / 2; // horizontal length of the down-right run
    const corner = [x1 + down, y1 + down * T];
    return `M${point(x1, y1)} L${point(...corner)} L${point(x2, y2)}`;
  };
  // Lead-ins from the scene edges, each one a single isometric run.
  const edgeRun = ({ x, y }, dir, length) => [x + dir[0] * length, y + dir[1] * length * T];
  const edgeLinks = [
    [edgeRun(nodes[0], [-1, -1], 200), nodes[0]], [edgeRun(nodes[1], [-1, 1], 300), nodes[1]],
    [edgeRun(nodes[4], [-1, -1], 260), nodes[4]], [edgeRun(nodes[6], [1, -1], 300), nodes[6]],
    [edgeRun(nodes[7], [1, 1], 200), nodes[7]], [edgeRun(nodes[3], [1, 1], 300), nodes[3]],
  ];
  const linkPaths = links.map(([a, b]) => isoPath([nodes[a].x, nodes[a].y], [nodes[b].x, nodes[b].y]));
  const allPaths = [
    ...linkPaths,
    ...edgeLinks.map(([[x1, y1], { x, y }]) => `M${point(x1, y1)} L${point(x, y)}`),
  ];
  const lineMarkup = allPaths.map((d, i) => `<path class="sources-link" style="--i:${i}" d="${d}" pathLength="1"/>`).join("");

  // [top, left] per box: brand colour on top, dark grey-green side (same shades
  // as the closing dominoes). The right face stays white so every logo reads.
  const colors = [
    ["#f29a2e", "#3a3d37"], ["#3d86e8", "#1d1f1c"], ["#e58fd0", "#3a3d37"], ["#5a72e6", "#1d1f1c"],
    ["#9b6be8", "#3a3d37"], ["#f2754a", "#1d1f1c"], ["#3f7fe8", "#3a3d37"], ["#2fb563", "#1d1f1c"],
  ];
  const s = 50;
  const h = s * 0.866;
  const logoSize = Math.round(s * 0.57); // logo scales with the box
  const items = $$("li", list);
  const nodeMarkup = items.map((item, i) => {
    const { x, y } = nodes[i % nodes.length];
    const name = $("h3", item)?.textContent.trim() ?? "";
    const logo = $("svg", item);
    const viewBox = logo?.getAttribute("viewBox") ?? "0 0 256 256";
    // Gradient ids must stay unique, so the scene copy gets its own.
    const art = (logo?.innerHTML ?? "").replaceAll('id="src-', 'id="scene-src-').replaceAll("url(#src-", "url(#scene-src-");
    const [top, left] = colors[i % colors.length];
    const f = cubeFaces(x, y, s);
    const labelWidth = name.length * 7.4 + 18;
    // The logo is mapped onto the right face: it runs up 1 unit per ~1.73 across.
    return `<g class="source-node" style="--i:${i}"><title>${name}</title><g class="source-node-body">
      ${poly([[x - h + 6, y + s / 2 + 10], [x + 6, y + s + 10], [x + h + 6, y + s / 2 + 10], [x + 6, y + 10]], "rgb(40 60 30 / 12%)")}
      ${poly(f.left, left)}${poly(f.right, "#ffffff")}${poly(f.top, top)}
      <g transform="matrix(1 -0.57735 0 1 ${x.toFixed(1)} ${y.toFixed(1)})"><svg x="${((h - logoSize) / 2).toFixed(1)}" y="${((s - logoSize) / 2).toFixed(1)}" width="${logoSize}" height="${logoSize}" viewBox="${viewBox}" aria-hidden="true">${art}</svg></g>
      <g class="source-label"><rect x="${(x - labelWidth / 2).toFixed(1)}" y="${(y + s + 14).toFixed(1)}" width="${labelWidth.toFixed(1)}" height="22" fill="#ffffff"/><text x="${x.toFixed(1)}" y="${(y + s + 29).toFixed(1)}" text-anchor="middle">${name.toUpperCase()}</text></g>
    </g></g>`;
  }).join("");

  // The cubes and green streaks run even when the OS reports reduced motion
  // (Windows "Animation effects" off), same as the scroll and dominoes.
  // Small isometric cubes travel along the links like data packets. Each one
  // is centred on (0, 0) and moved by animateMotion without rotating, so it
  // stays square to the grid. Every other cube runs in reverse.
  // [top, side]: colour on top, dark side, white right face, matching the boxes.
  const packetColors = [
    ["#f29a2e", "#1d1f1c"], ["#3d86e8", "#3a3d37"], ["#2fb563", "#1d1f1c"], ["#7c4fd6", "#3a3d37"],
  ];
  const packet = ([top, side], size) => {
    const f = cubeFaces(0, size / 2, size);
    return poly(f.left, side) + poly(f.right, "#ffffff") + poly(f.top, top);
  };
  const pulse = linkPaths.map((path, i) => {
    const dur = (4 + (i % 5) * 0.9).toFixed(1);
    const begin = (-(i * 1.3) % 6).toFixed(1); // negative start so cubes are spread out from the first frame
    const points = i % 2 ? "1;0" : "0;1";
    return `<g class="source-packet">${packet(packetColors[i % packetColors.length], 9)}<animateMotion dur="${dur}s" begin="${begin}s" repeatCount="indefinite" keyPoints="${points}" keyTimes="0;1" calcMode="linear" path="${path}"/></g>`;
  }).join("");

  // Three stacked SVGs with the same viewBox, each on its own compositor layer:
  //   1. static background (cube field, dots, lines): painted once, never again
  //   2. moving parts (green streaks, packet cubes): small and cheap to repaint
  //   3. connector boxes on top, so packets pass under them
  // Before this, every animation frame repainted the whole scene, including
  // thousands of pattern dots, which made scrolling past it stutter.
  const NS = "http://www.w3.org/2000/svg";
  const canvas = document.createElement("div");
  canvas.className = "sources-canvas";
  svg.replaceWith(canvas);
  const fx = document.createElementNS(NS, "svg");
  const top = document.createElementNS(NS, "svg");
  [svg, fx, top].forEach((layer) => {
    layer.setAttribute("viewBox", `0 0 ${W} ${H}`);
    layer.setAttribute("preserveAspectRatio", "xMidYMid slice");
    canvas.append(layer);
  });
  fx.setAttribute("class", "sources-scene-fx");
  top.setAttribute("class", "sources-scene-top");
  fx.setAttribute("aria-hidden", "true");
  top.setAttribute("aria-hidden", "true");

  const title = $("title", svg)?.outerHTML ?? "";
  svg.innerHTML = `${title}
    <defs><pattern id="sources-dots" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.2" r="0.8" fill="#c7d0c1"/></pattern></defs>
    <rect width="${W}" height="${H}" fill="#f3f5f0"/><rect width="${W}" height="${H}" fill="url(#sources-dots)"/>
    <g stroke="#f8faf6" stroke-width="1.5" stroke-linejoin="round">${field}</g>
    <g fill="none" stroke="#0a0a0a" stroke-width="1.1" stroke-opacity="0.75">${lineMarkup}</g>`;
  fx.innerHTML = `<g class="sources-tracers" fill="none" stroke="#0a0a0a" stroke-width="2.6" stroke-linecap="square"></g>${pulse}`;
  top.innerHTML = nodeMarkup;

  const tracers = startSourceTracers($(".sources-tracers", fx), allPaths);

  // Only animate while the scene is on screen and the tab is visible.
  let onScreen = true;
  const sync = () => {
    if (onScreen && !document.hidden) { fx.unpauseAnimations?.(); tracers?.play(); } else { fx.pauseAnimations?.(); tracers?.pause(); }
  };
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; sync(); }, { rootMargin: "120px 0px" }).observe(canvas);
  }
  document.addEventListener("visibilitychange", sync);
}

// Black streaks that keep running along the links. Each streak picks a
// random link, a random direction and a random speed, runs once, then picks
// again, so the pattern never repeats. Each streak is one dash followed by a
// gap longer than the path, slid from one end to the other with the Web
// Animations API.
// Returns { pause, play } so the scene can stop them while off screen.
function startSourceTracers(layer, paths, count = 4) {
  if (!layer || !paths.length || !("animate" in Element.prototype)) return null;
  const NS = "http://www.w3.org/2000/svg";
  const pick = () => paths[Math.floor(Math.random() * paths.length)];
  const current = new Set();
  let paused = false;
  for (let i = 0; i < count; i += 1) {
    const tracer = document.createElementNS(NS, "path");
    layer.append(tracer);
    const run = () => {
      tracer.setAttribute("d", pick());
      // Measure in real pixels so the dash maths works in every browser.
      const total = tracer.getTotalLength() || 1;
      const length = total * (0.12 + Math.random() * 0.14);
      tracer.style.strokeDasharray = `${length} ${total * 2}`;
      const forward = Math.random() < 0.5;
      // Offset `length` hides the dash before the start; -total slides it past the end.
      const frames = forward
        ? [{ strokeDashoffset: length }, { strokeDashoffset: -total }]
        : [{ strokeDashoffset: -total }, { strokeDashoffset: length }];
      const animation = tracer.animate(frames, {
        duration: 1300 + Math.random() * 1700,
        delay: Math.random() * 900,
        easing: "cubic-bezier(0.45, 0, 0.25, 1)",
        fill: "both",
      });
      if (paused) animation.pause();
      current.add(animation);
      animation.onfinish = () => { current.delete(animation); run(); };
    };
    run();
  }
  return {
    pause() { paused = true; current.forEach((a) => a.pause()); },
    play() { paused = false; current.forEach((a) => a.play()); },
  };
}

// Download cards: each card has a small patterned square next to its title
// and an art panel with a background pattern plus one large isometric block.
// The block's front face carries a big icon for that download (monitor,
// terminal prompt, phone, code braces); its side face has a window grid.
// Everything is drawn once with no animation.
const downloadThemes = {
  // top/front/side are the cube's three faces: a bright saturated top, a
  // slightly deeper side with the window grid, and a near-black front for the icon.
  desktop: { bg: "#bdf5cc", soft: "#8ee8a8", top: "#4ade80", front: "#111111", side: "#22c55e", ink: "#16a34a", icon: [1, 1, 1, 1, 0, 1, 1, 1, 1] },
  terminal: { bg: "#d3e4ff", soft: "#a9c9fb", top: "#8fb8f8", front: "#111111", side: "#3d86e8", ink: "#2563eb", icon: [1, 0, 1, 0, 1, 0, 1, 0, 1] },
  mobile: { bg: "#fbd3f2", soft: "#f4a9e2", top: "#f9b3ea", front: "#111111", side: "#ec7fd2", ink: "#c026a3", icon: [0, 1, 0, 1, 1, 1, 0, 1, 0] },
  sdk: { bg: "#ddcbff", soft: "#c2a6fb", top: "#b48cf5", front: "#111111", side: "#9b6be8", ink: "#7c4fd6", icon: [1, 1, 0, 1, 0, 1, 0, 1, 1] },
};
// Dark theme: the same scenes on the app's deep tile colours, with dimmer faces and softer windows.
// `paper` replaces white (windows, pattern lines); `lines` scales the pattern opacity.
const downloadThemesDark = {
  desktop: { bg: "#123020", soft: "#1b4a2f", top: "#34b46a", front: "#0a0a0a", side: "#1f8a4c", paper: "#bfe9cc", lines: 0.35 },
  terminal: { bg: "#152848", soft: "#203d6b", top: "#5f93e6", front: "#0a0a0a", side: "#2f68c2", paper: "#c6dbff", lines: 0.35 },
  mobile: { bg: "#3a1630", soft: "#5a2549", top: "#d77dc4", front: "#0a0a0a", side: "#b04f9c", paper: "#f6cdeb", lines: 0.35 },
  sdk: { bg: "#271a48", soft: "#3b2a6b", top: "#9a76e6", front: "#0a0a0a", side: "#7650c9", paper: "#dccdff", lines: 0.35 },
};

// Small 3 x 3 patterned square beside each card title.
function renderDownloadIcon(svg, kind) {
  const theme = downloadThemes[kind];
  if (!theme) return;
  svg.setAttribute("viewBox", "0 0 18 18");
  const cells = theme.icon.map((on, n) => {
    const x = 3 + (n % 3) * 4;
    const y = 3 + Math.floor(n / 3) * 4;
    return `<rect x="${x}" y="${y}" width="4" height="4" fill="${on ? "#ffffff" : theme.ink}"/>`;
  }).join("");
  svg.innerHTML = `<rect width="18" height="18" fill="${theme.ink}"/><rect x="2" y="2" width="14" height="14" fill="${theme.side}"/>${cells}`;
}

function renderDownloadArt(svg, kind) {
  const dark = document.body.classList.contains("dark-theme");
  const base = downloadThemes[kind];
  if (!base) return;
  const theme = { paper: "#ffffff", lines: 1, ...base, ...(dark ? downloadThemesDark[kind] : {}) };
  // The card's button takes the scene colour in the dark theme (see .download-cta in style.css).
  svg.closest(".download-card")?.style.setProperty("--dl-accent", theme.top);
  const W = 300;
  const H = 200;
  const T = Math.tan(Math.PI / 6);
  const pt = ([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`;
  const poly = (pts, fill, extra = "") => `<polygon points="${pts.map(pt).join(" ")}" fill="${fill}" ${extra}/>`;

  // Background pattern, one style per card.
  let pattern = "";
  if (kind === "desktop") {
    // Faint outlines of small isometric cubes.
    const ghost = (x, y, s) => {
      const h = s * 0.866;
      return `<path d="M${pt([x, y - s])} L${pt([x + h, y - s / 2])} L${pt([x + h, y + s / 2])} L${pt([x, y + s])} L${pt([x - h, y + s / 2])} L${pt([x - h, y - s / 2])} Z M${pt([x - h, y - s / 2])} L${pt([x, y])} L${pt([x + h, y - s / 2])} M${pt([x, y])} L${pt([x, y + s])}"/>`;
    };
    pattern = `<g fill="${theme.soft}" stroke="${theme.paper}" stroke-opacity="${0.8 * theme.lines}" stroke-width="1">${[[40, 50, 26], [255, 40, 22], [30, 150, 20], [275, 140, 18], [210, 20, 14]].map(([x, y, s]) => ghost(x, y, s)).join("")}</g>`;
  } else if (kind === "terminal") {
    // Rising diagonal streaks of dots.
    for (let c = -200; c < H + W; c += 26) {
      pattern += `<path d="M0 ${c.toFixed(1)} L${W} ${(c - T * W).toFixed(1)}"/>`;
    }
    pattern = `<g fill="none" stroke="${theme.paper}" stroke-opacity="${0.85 * theme.lines}" stroke-width="1.4" stroke-dasharray="1 7" stroke-linecap="round">${pattern}</g>`;
  } else if (kind === "mobile") {
    // Even dot grid.
    pattern = `<defs><pattern id="dl-dots-mobile" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="${theme.side}" fill-opacity="${0.55 * (theme.lines < 1 ? 0.7 : 1)}"/></pattern></defs><rect width="${W}" height="${H}" fill="url(#dl-dots-mobile)"/>`;
  } else {
    // Thin white isometric grid.
    for (let c = -W; c < H + W; c += 22) {
      pattern += `<path d="M0 ${c.toFixed(1)} L${W} ${(c + T * W).toFixed(1)}M0 ${c.toFixed(1)} L${W} ${(c - T * W).toFixed(1)}"/>`;
    }
    pattern = `<g stroke="${theme.paper}" stroke-opacity="${0.6 * theme.lines}" stroke-width="1">${pattern}</g>`;
  }

  // The block. (x, y) is the front corner of the top face; the body hangs below.
  const S = 118;
  const h = S * 0.866;
  const x = 160;
  const y = 122;
  const top = [[x, y - S], [x + h, y - S / 2], [x, y], [x - h, y - S / 2]];
  const left = [[x - h, y - S / 2], [x, y], [x, y + S], [x - h, y + S / 2]];
  const right = [[x, y], [x + h, y - S / 2], [x + h, y + S / 2], [x, y + S]];
  const shadow = poly([[x - h + 14, y + S / 2 + 4], [x + 14, y + S + 4], [x + h + 14, y + S / 2 + 4], [x + 14, y + 4]], "rgb(0 0 0 / 10%)");

  // Window grid on the right face (white cells, a few dark).
  const onRight = (a, b) => [x + h * a, y - (S / 2) * a + S * b];
  const darkCells = new Set([1, 6, 9, 11]);
  let windows = "";
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      const a0 = (i + 0.14) / 4;
      const a1 = (i + 0.86) / 4;
      const b0 = (j + 0.14) / 4;
      const b1 = (j + 0.86) / 4;
      const fill = darkCells.has(i * 3 + j) ? theme.front : theme.paper;
      windows += poly([onRight(a0, b0), onRight(a1, b0), onRight(a1, b1), onRight(a0, b1)], fill);
    }
  }

  // Big icon on the dark front-left face. Face-local units: x across (0..h),
  // y down, sheared to follow the face.
  const icons = {
    desktop: '<rect x="4" y="5" width="16" height="11"/><path d="M9 20h6M12 16v4"/>',
    terminal: '<path d="M5 8l4 4-4 4M12 16h7"/>',
    mobile: '<rect x="8" y="3" width="8" height="17"/><path d="M11 17h2"/>',
    sdk: '<path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/>',
  };
  const iconSize = 52;
  const icon = `<g transform="matrix(1 ${T.toFixed(5)} 0 1 ${(x - h).toFixed(1)} ${(y - S / 2).toFixed(1)})">
      <g transform="translate(${((h - iconSize) / 2).toFixed(1)} 16) scale(${(iconSize / 24).toFixed(3)})" fill="none" stroke="${theme.top}" stroke-width="1.8" stroke-linecap="square">${icons[kind]}</g>
    </g>`;

  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
  svg.innerHTML = `<rect width="${W}" height="${H}" fill="${theme.bg}"/>${pattern}${shadow}
    ${poly(left, theme.front)}${icon}${poly(right, theme.side)}${windows}${poly(top, theme.top, `stroke="${theme.side}" stroke-width="1.5"`)}`;
}

$$("[data-icon]").forEach((svg) => renderDownloadIcon(svg, svg.dataset.icon));
const renderAllDownloadArt = () => $$("[data-art]").forEach((svg) => renderDownloadArt(svg, svg.dataset.art));
renderAllDownloadArt();
// Redraw the card art when the theme changes (theme.js toggles body.dark-theme).
new MutationObserver(renderAllDownloadArt).observe(document.body, { attributes: true, attributeFilter: ["class"] });

const sourcesScene = $("#sources-scene");
const sourceList = $("#source-list");
// The integrations section is hidden while it is in progress; its scene (and animation) is only drawn when shown.
if (sourcesScene && sourceList && !sourcesScene.closest("[hidden]")) renderSourcesScene(sourcesScene, sourceList);

// The hero and the product explorer embed the real app (public/app) with static data.
// Each frame is laid out at a fixed desktop size and scaled to its container.
const HERO_LAYOUT_WIDTH = 1280;
const EXPLORER_LAYOUT_WIDTH = 1024;
const heroApp = $("#hero-app");
// Phones and tablets: the frame is scaled down to a few hundred pixels, so the automatic tour is hard to follow
// and costs a lot of CPU. They get the app at rest (still usable by tapping) without the demo cursor.
const LITE = window.matchMedia("(max-width: 760px), (pointer: coarse)").matches;
if (heroApp) {
  fitFrame(heroApp, HERO_LAYOUT_WIDTH);
  calmFrame($("iframe", heroApp), heroApp);
  if (LITE) {
    heroApp.classList.add("is-lite");
  } else {
    startHeroDemo({
      container: heroApp,
      frame: $("iframe", heroApp),
      cursor: $("#demo-cursor"),
      hint: $("#demo-hint"),
      layoutWidth: HERO_LAYOUT_WIDTH,
    });
  }
}
const explorerApp = $("#explorer-app");
const explorerScreen = $(".security-screen-live");
if (explorerScreen) fitFrame(explorerScreen, EXPLORER_LAYOUT_WIDTH);
if (explorerApp) calmFrame(explorerApp, explorerScreen ?? explorerApp);
const showFeaturePage = explorerApp ? createRouteSwitcher(explorerApp) : () => {};
forwardWheel(lenis);

$(".menu-toggle").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const open = button.getAttribute("aria-expanded") !== "true";
  button.setAttribute("aria-expanded", String(open));
  button.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  $("#primary-links").classList.toggle("is-open", open);
});

$$(".nav-links a").forEach((link) => {
  link.addEventListener("click", () => {
    $("#primary-links").classList.remove("is-open");
    $(".menu-toggle").setAttribute("aria-expanded", "false");
    $(".menu-toggle").setAttribute("aria-label", "Open menu");
  });
});

// Features of the product explorer. `built: false` marks a feature the app does not have yet: it stays out of
// the list until it ships. Set SHOW_UNBUILT_FEATURES to true to preview the full list.
const SHOW_UNBUILT_FEATURES = false;
// `page` is the app route shown in the card (public/app, static data); its `item` query opens the right dock on
// that finding or package. `dock` names an element to click once the page shows (the Logs or Changes tab).
const allSecurityStages = {
  discover: {
    label: "Discover",
    features: [
      { id: "dependency-inventory", page: "security/bom?item=" + encodeURIComponent("pkg:cargo/adler2@2.0.1") + "", built: true, title: "Dependency inventory", description: "Every package in your project with its version, ecosystem and license, from the SBOM bellu-scan builds." },
      { id: "code-analysis", page: "security/findings?type=code_vulnerability&item=066fb2f903a93e7465ab13a83d179f8d", built: true, title: "Code analysis", description: "Data-flow analysis finds injection, path traversal and request forgery in your own code." },
      { id: "secret-discovery", page: "security/findings?type=secret&item=000606ef8c63fb32f4c31a4230209a8f", built: true, title: "Secret discovery", description: "API keys, tokens and passwords found in files and git history, with the values redacted." },
    ],
  },
  assess: {
    label: "Assess",
    features: [
      { id: "risk-prioritization", page: "security/findings?severity=critical&item=0d49de86d3fb4e152b312bb9ce8a8184", built: true, title: "Risk prioritization", description: "Filter findings by severity to see what to review first." },
      { id: "exposure-context", page: "security/bom?tab=cloudbom", built: false, title: "Exposure context", description: "Organize sample findings by source and inspect their current review status." },
      { id: "impact-review", page: "security/findings?type=vulnerability&item=02e25609eb629d6aa4d3d3fd76bb1e8e", built: true, title: "Impact review", description: "Known CVEs in your dependencies, with the affected package and the version that fixes it." },
    ],
  },
  prevent: {
    label: "Prevent",
    features: [
      { id: "secure-workflows", page: "security/scanners", built: false, title: "Secure workflows", description: "Review sample checks alongside their source and priority before changes move forward." },
      { id: "policy-checks", page: "security/findings?type=misconfiguration&item=001be1a5d67ba10deedc8fdd74f7de94", built: true, title: "Policy checks", description: "Infrastructure-as-code checks flag misconfigurations in Terraform, Kubernetes, Docker and cloud templates." },
      { id: "change-review", page: "security/scanners", built: false, title: "Change review", description: "Search the sample queue and select a row to inspect its summary." },
    ],
  },
  detect: {
    label: "Detect",
    features: [
      { id: "continuous-monitoring", page: "security/scanners", dock: { selector: 'button[aria-label="Logs of bellu-ai-cyber"]' }, built: true, title: "Continuous monitoring", description: "Scanners run on each project, with auto-scan and live progress for every engine." },
      { id: "alert-triage", page: "security/findings?severity=high", built: false, title: "Alert triage", description: "Group sample alerts by priority, source, or status to make review easier." },
      { id: "anomaly-review", page: "security/findings", built: false, title: "Anomaly review", description: "Select a finding to highlight it, or search for a particular source or issue." },
    ],
  },
  manage: {
    label: "Manage",
    features: [
      { id: "findings-overview", page: "security/findings?item=0d49de86d3fb4e152b312bb9ce8a8184", built: true, title: "Findings overview", description: "All findings of all projects in one list, grouped by status, with severity, location and age." },
      { id: "team-ownership", page: "security/findings?status=open", built: false, title: "Team ownership", description: "Organize sample work by finding source and review state." },
      { id: "security-posture", page: "security/bom?tab=aibom", built: false, title: "Security posture", description: "Use the sample queue to review priority distribution and open items." },
    ],
  },
  fix: {
    label: "Fix",
    features: [
      { id: "guided-remediation", page: "session/ses_01MA9EFNPFZGV2DHQFZGDP59Z1", dock: { selector: "button", text: "Changes" }, built: true, title: "Guided remediation", description: "Fix a finding from the list: Bellu Code opens a session that upgrades the package, then builds and tests the change." },
      { id: "patch-validation", page: "security/scanners", built: false, title: "Patch validation", description: "Group findings by status to distinguish open work from resolved sample items." },
      { id: "regression-checks", page: "security/scanners", built: false, title: "Regression checks", description: "Search and review sample checks, then select a row to focus its details." },
    ],
  },
};
const secureStages = Object.fromEntries(
  Object.entries(allSecurityStages)
    .map(([id, stage]) => [id, { ...stage, features: stage.features.filter((f) => f.built || SHOW_UNBUILT_FEATURES) }])
    .filter(([, stage]) => stage.features.length > 0),
);


// Code layer: what the coding agent does, shown on the real app pages. `app` is what the frame needs when it starts
// (`nav` "1" shows the side navigation; `flags` are static-api.js options). The app fills the card like the
// Secure layer does.
const SESSION_PAGE = "session/ses_01MA9EFNPFZGV2DHQFZGDP59Z1";
const codeStages = {
  models: {
    label: "Models and devices",
    features: [
      { id: "any-model", page: SESSION_PAGE, click: { selector: "[data-model-chip]" }, title: "Any model", description: "200+ LLM providers through Models.dev, including local models." },
      { id: "any-device", page: SESSION_PAGE, app: { nav: "1" }, title: "Any device", description: "A desktop app for Windows, macOS and Linux, with the same sessions, skills and tools." },
      { id: "multi-session", page: SESSION_PAGE, app: { nav: "1", flags: "multi=1" }, title: "Multi-session", description: "Start multiple agents in parallel on the same project." },
    ],
  },
  extend: {
    label: "Extend",
    features: [
      { id: "plugins", page: "customize?tab=plugins", title: "Plugins", description: "Write plugins to hook into events and extend Bellu Code with your own logic." },
      { id: "mcp-servers", page: "customize?tab=mcp", title: "MCP servers", description: "Connect local and remote MCP servers to give agents new tools." },
      { id: "custom-agents", page: "customize?tab=subagents", title: "Custom agents", description: "Create specialized agents with their own prompts, models and tools." },
      { id: "agent-skills", page: "customize?tab=skills", title: "Agent skills", description: "Teach agents reusable workflows with SKILL.md files." },
      { id: "custom-commands", page: "customize?tab=commands", title: "Custom commands", description: "Turn repetitive tasks into slash commands you can run anytime." },
    ],
  },
  control: {
    label: "Control",
    features: [
      { id: "permissions", page: SESSION_PAGE, app: { flags: "ask=1" }, title: "Permissions", description: "Choose which actions run automatically and which need your approval." },
      { id: "undo-and-redo", page: SESSION_PAGE, title: "Undo and redo", description: "Roll back recent changes to your files and conversation with /undo." },
    ],
  },
};
const layers = { code: codeStages, secure: secureStages };
const LAYER_ORDER = ["secure", "code"];
let activeLayer = "secure";
let securityStages = secureStages;
const SVG_NS = "http://www.w3.org/2000/svg";
const explorerScene = $("#explorer-scene");

// Isometric cube stack for the product explorer. Layout is derived from the
// stage and feature so each tab shows a different arrangement.
// [top, left, right] faces: mint, blue, near-black, white. Without outlines the
// left face is the darkest, the right face mid, the top lightest.
// Left faces use the same dark grey-greens as the dominoes and integration boxes.
const sceneShades = [
  ["#d8f4de", "#1d1f1c", "#4ade80"],
  ["#c4dafd", "#1d1f1c", "#8fb8f8"],
  ["#4a4a4a", "#0a0a0a", "#262626"],
  ["#ffffff", "#3a3d37", "#eef1ec"],
];
function renderExplorerScene(stage, featureId) {
  if (!explorerScene) return;
  const stageIndex = Object.keys(securityStages).indexOf(stage);
  const featureIndex = securityStages[stage].features.findIndex((feature) => feature.id === featureId);
  const seed = stageIndex * 3 + featureIndex;
  explorerScene.setAttribute("viewBox", "0 0 600 640");
  explorerScene.replaceChildren();
  const size = 58;
  // No outlines: the three face shades define the edges.
  const cube = (gx, gy, gz, shade) => {
    const x = 300 + (gx - gy) * size * 0.866;
    const y = 380 + (gx + gy) * size * 0.5 - gz * size;
    const [top, left, right] = sceneShades[shade];
    const h = size * 0.866;
    return `
      <polygon points="${x},${y - size} ${x + h},${y - size / 2} ${x},${y} ${x - h},${y - size / 2}" fill="${top}"/>
      <polygon points="${x - h},${y - size / 2} ${x},${y} ${x},${y + size} ${x - h},${y + size / 2}" fill="${left}"/>
      <polygon points="${x},${y} ${x + h},${y - size / 2} ${x + h},${y + size / 2} ${x},${y + size}" fill="${right}"/>`;
  };
  const cells = [];
  for (let gx = -2; gx <= 2; gx += 1) {
    for (let gy = -2; gy <= 2; gy += 1) {
      const n = Math.abs(Math.sin((gx + 3) * 12.9898 + (gy + 3) * 78.233 + seed * 3.17)) * 43758.5453 % 1;
      if (n < 0.35) continue;
      const height = 1 + Math.floor(n * (gx + gy < 0 ? 4 : 2));
      const shade = (gx === 0 && gy === 0) || n > 0.93 ? 1 : n > 0.82 ? 2 : n > 0.6 ? 0 : 3;
      cells.push({ gx, gy, height, shade });
    }
  }
  // Painter's order: back to front, bottom to top.
  cells.sort((a, b) => (a.gx + a.gy) - (b.gx + b.gy) || a.gx - b.gx);
  // Each column is one group so the whole stack lifts together on hover.
  cells.forEach(({ gx, gy, height, shade }) => {
    const column = document.createElementNS(SVG_NS, "g");
    column.setAttribute("class", "cube-col");
    let markup = "";
    for (let gz = 0; gz < height; gz += 1) markup += cube(gx, gy, gz, gz === height - 1 ? shade : 3);
    column.innerHTML = markup;
    explorerScene.append(column);
  });
}

const explorerCard = $(".explorer-card");
const explorerContent = $(".explorer-detail-content");
const featureList = $(".explorer-list");
const featureRotationDuration = 5000;
let explorerIsVisible = false;
let activeStage = "discover";
let activeFeatureId = secureStages.discover.features[0].id;
let explorerTransition;
let featureRotationTimer;

function clearFeatureRotation() {
  window.clearTimeout(featureRotationTimer);
  featureRotationTimer = undefined;
}

function scheduleFeatureRotation() {
  clearFeatureRotation();
  const keyboardFocus = explorerCard.querySelector(":focus-visible");
  if (!explorerIsVisible || document.hidden || keyboardFocus) {
    featureList.classList.add("is-paused");
    return;
  }

  if (featureList.classList.contains("is-paused")) {
    featureList.classList.add("progress-restarting");
    const activeFeature = $(".feature-choice.active", featureList);
    if (activeFeature) void activeFeature.offsetWidth;
    featureList.classList.remove("is-paused", "progress-restarting");
  }
  featureList.classList.remove("is-paused");
  featureRotationTimer = window.setTimeout(() => {
    const stages = Object.entries(securityStages);
    const stageIndex = stages.findIndex(([stageId]) => stageId === activeStage);
    const [stageId, stage] = stages[stageIndex];
    const featureIndex = stage.features.findIndex((feature) => feature.id === activeFeatureId);
    const nextFeature = stage.features[featureIndex + 1];

    if (nextFeature) {
      updateExplorer(stageId, nextFeature.id, { replaceUrl: true });
      return;
    }

    if (stageIndex === stages.length - 1) {
      // The last feature of a layer: go on to the other layer (Secure, then Code, then Secure again).
      setLayer(LAYER_ORDER[(LAYER_ORDER.indexOf(activeLayer) + 1) % LAYER_ORDER.length], { replaceUrl: true });
      return;
    }
    const [nextStageId, nextStage] = stages[stageIndex + 1];
    updateExplorer(nextStageId, nextStage.features[0].id, { replaceUrl: true });
  }, featureRotationDuration);
}

function currentFeature() {
  return securityStages[activeStage].features.find((feature) => feature.id === activeFeatureId);
}

function renderFeatureNavigation() {
  featureList.replaceChildren();
  Object.entries(securityStages).forEach(([stageId, stage]) => {
    const group = document.createElement("section");
    group.className = "feature-group";
    group.dataset.stageGroup = stageId;

    const heading = document.createElement("button");
    heading.type = "button";
    heading.className = "stage-heading";
    heading.dataset.stage = stageId;
    heading.textContent = stage.label;
    group.append(heading);

    const submenu = document.createElement("div");
    submenu.className = "feature-submenu";
    stage.features.forEach((feature) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "feature-choice";
      button.dataset.stage = stageId;
      button.dataset.feature = feature.id;
      button.textContent = feature.title;
      submenu.append(button);
    });
    group.append(submenu);
    featureList.append(group);
  });
}

function updateFeatureNavigation() {
  $$(".feature-group", featureList).forEach((group) => {
    const stageActive = group.dataset.stageGroup === activeStage;
    group.classList.toggle("is-active", stageActive);
    const heading = $(".stage-heading", group);
    heading.setAttribute("aria-current", stageActive ? "step" : "false");
    $$(".feature-choice", group).forEach((button) => {
      const active = stageActive && button.dataset.feature === activeFeatureId;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  });
}

/** Code layer: the app is as tall as the card (in app pixels), so the page shows whole and nothing is cut off. */
function fitCodeFrame() {
  if (!explorerScreen || !explorerApp) return;
  const width = explorerScreen.clientWidth;
  const height = explorerScreen.clientHeight;
  if (activeLayer !== "code" || !width || !height) {
    explorerApp.style.removeProperty("height");
    return;
  }
  explorerApp.style.height = `${Math.round((height * EXPLORER_LAYOUT_WIDTH) / width)}px`;
}
if (explorerScreen && "ResizeObserver" in window) new ResizeObserver(fitCodeFrame).observe(explorerScreen);
/** Switches between the Code layer and the Secure layer and shows the first feature of the new one. */
function setLayer(layer, { updateUrl = true, replaceUrl = false } = {}) {
  if (!layers[layer] || layer === activeLayer) return;
  activeLayer = layer;
  securityStages = layers[layer];
  $$(".layer-tab").forEach((tab) => tab.setAttribute("aria-selected", String(tab.dataset.layer === layer)));
  renderFeatureNavigation();
  const [stageId, stage] = Object.entries(securityStages)[0];
  updateExplorer(stageId, stage.features[0].id, { updateUrl, replaceUrl });
}
function updateExplorer(stage, featureId, { updateUrl = true, animate = true, replaceUrl = false } = {}) {
  const features = securityStages[stage]?.features;
  const featureExists = features?.some((feature) => feature.id === featureId);
  if (!featureExists) return;

  activeStage = stage;
  activeFeatureId = featureId;
  updateFeatureNavigation();

  const feature = currentFeature();
  const render = () => {
    $("#explorer-stage-label").textContent = securityStages[stage].label.toUpperCase();
    $("#explorer-title").textContent = feature.title;
    $("#explorer-description").textContent = feature.description;
    $("#screen-section-name").textContent = feature.title;
    $(".security-screen-frame").dataset.stage = stage;
    $(".security-screen-frame").dataset.layer = activeLayer;
    fitCodeFrame();
    showFeaturePage(feature.page, feature.dock ?? feature.click, feature.app);
  };

  if (animate) {
    window.clearTimeout(explorerTransition);
    explorerContent.classList.add("is-changing");
    explorerScene?.classList.add("is-swapping");
    explorerTransition = window.setTimeout(() => {
      render();
      renderExplorerScene(stage, featureId);
      explorerContent.classList.remove("is-changing");
      explorerScene?.classList.remove("is-swapping");
    }, 200);
  } else {
    render();
    renderExplorerScene(stage, featureId);
    explorerContent.classList.remove("is-changing");
  }

  if (updateUrl) {
    const hash = `#security/${stage}/${featureId}`;
    if (window.location.hash !== hash) {
      if (replaceUrl && /^#security\/[a-z-]+\/[a-z-]+$/.test(window.location.hash)) {
        window.history.replaceState(null, "", hash);
      } else if (!replaceUrl) {
        window.history.pushState(null, "", hash);
      }
    }
  }
  scheduleFeatureRotation();
}

featureList.addEventListener("click", (event) => {
  const stageButton = event.target.closest(".stage-heading");
  if (stageButton) {
    const stage = stageButton.dataset.stage;
    updateExplorer(stage, securityStages[stage].features[0].id);
    return;
  }
  const featureButton = event.target.closest("[data-feature]");
  if (featureButton) updateExplorer(featureButton.dataset.stage, featureButton.dataset.feature);
});

featureList.addEventListener("keydown", (event) => {
  if (!["ArrowDown", "ArrowUp"].includes(event.key) || !event.target.matches(".feature-choice")) return;
  const items = $$(".feature-choice", featureList);
  const currentIndex = items.indexOf(document.activeElement);
  if (currentIndex < 0) return;
  event.preventDefault();
  const offset = event.key === "ArrowDown" ? 1 : -1;
  const next = items[(currentIndex + offset + items.length) % items.length];
  updateExplorer(next.dataset.stage, next.dataset.feature);
  window.requestAnimationFrame(() => featureList.querySelector(`[data-feature="${next.dataset.feature}"]`)?.focus());
});

explorerCard.addEventListener("focusin", scheduleFeatureRotation);
explorerCard.addEventListener("focusout", () => window.setTimeout(scheduleFeatureRotation, 0));
document.addEventListener("visibilitychange", scheduleFeatureRotation);
if ("IntersectionObserver" in window) {
  const explorerVisibility = new IntersectionObserver(([entry]) => {
    explorerIsVisible = entry.isIntersecting;
    scheduleFeatureRotation();
  }, { threshold: 0.1 });
  explorerVisibility.observe(explorerCard);
} else {
  explorerIsVisible = true;
}

$(".share-feature").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  const url = `${window.location.origin}${window.location.pathname}#security/${activeStage}/${activeFeatureId}`;
  try {
    await navigator.clipboard.writeText(url);
    button.textContent = "✓";
    button.setAttribute("aria-label", "Feature link copied");
  } catch (error) {
    console.error("Could not copy the feature link.", error);
    button.textContent = "!";
    button.setAttribute("aria-label", "Could not copy feature link");
  }
  window.setTimeout(() => {
    button.textContent = "↗";
    button.setAttribute("aria-label", "Copy link to this feature");
  }, 1800);
});

/** Shows the feature named in the URL hash; returns false when the hash names no listed feature. */
function restoreExplorerFromHash() {
  const match = window.location.hash.match(/^#security\/([a-z-]+)\/([a-z-]+)$/);
  const layer = match && Object.keys(layers).find((id) => layers[id][match[1]]?.features.some((feature) => feature.id === match[2]));
  if (!layer) return false;
  if (layer !== activeLayer) {
    activeLayer = layer;
    securityStages = layers[layer];
    $$(".layer-tab").forEach((tab) => tab.setAttribute("aria-selected", String(tab.dataset.layer === layer)));
    renderFeatureNavigation();
  }
  updateExplorer(match[1], match[2], { updateUrl: false, animate: false });
  return true;
}
renderFeatureNavigation();
$$(".layer-tab").forEach((tab) => tab.addEventListener("click", () => setLayer(tab.dataset.layer)));
window.addEventListener("popstate", restoreExplorerFromHash);
// A hash for a hidden or unknown feature falls back to the first feature.
if (!restoreExplorerFromHash()) {
  updateExplorer(activeStage, activeFeatureId, { updateUrl: false, animate: false });
}

window.addEventListener("scroll", () => {
  $(".site-header").classList.toggle("is-scrolled", window.scrollY > 8);
}, { passive: true });

$("#year").textContent = String(new Date().getFullYear());

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Section fade-up and staggered children.
if ("IntersectionObserver" in window && !reduceMotion) {
  document.documentElement.classList.add("js");
  splitBlurText();
  $$("[data-stagger]").forEach((group) => {
    [...group.children].forEach((child, index) => { child.style.transitionDelay = `${index * 50}ms`; });
  });
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  $$("[data-reveal], [data-stagger]").forEach((target) => revealObserver.observe(target));
}

// Closing CTA: row of isometric slabs that tip over as you scroll.
const dominoes = $("#dominoes");
const dominoSlabs = [];
if (dominoes) {
  const count = 10;
  dominoes.setAttribute("viewBox", "0 0 1200 380");
  // [top, front (narrow edge), side (broad face)] per slab. Tops and fronts come
  // from the brand pastels; sides are dark grey-greens from the neutral family
  // (soft #eef1ec down to ink #0a0a0a), so every slab reads as a solid block.
  const dominoColors = [
    ["#e4dbf8", "#c9b5f3", "#3a3d37"],
    ["#d8f4de", "#4ade80", "#1d1f1c"],
    ["#fbd3f2", "#f2a9e0", "#3a3d37"],
    ["#d3e4ff", "#8fb8f8", "#1d1f1c"],
    ["#ffe4c6", "#fcc58a", "#3a3d37"],
    ["#c9b5f3", "#a27ce9", "#1d1f1c"],
    ["#e4dbf8", "#7c4fd6", "#3a3d37"],
    ["#d8f4de", "#4ade80", "#1d1f1c"],
    ["#ffffff", "#eef1ec", "#0a0a0a"],
    ["#ffffff", "#eef1ec", "#0a0a0a"],
  ];

  // Each slab is a real box (thin along x, broad along z, tall along y) projected
  // isometrically, so it can twist around its vertical axis on hover.
  const HALF_T = 10.4, HALF_W = 34.6, HEIGHT = 200, BASE_X = 39, BASE_Y = 188;
  const COS30 = Math.cos(Math.PI / 6);
  const project = (x, y, z) => `${(BASE_X + (x - z) * COS30).toFixed(1)},${(BASE_Y + (x + z) * 0.5 - y).toFixed(1)}`;
  const drawSlab = (slab, phi) => {
    const c = Math.cos(phi), s = Math.sin(phi);
    const rot = (x, z) => [x * c - z * s, x * s + z * c];
    const corners = [[-HALF_T, -HALF_W], [HALF_T, -HALF_W], [HALF_T, HALF_W], [-HALF_T, HALF_W]].map(([x, z]) => rot(x, z));
    // Vertical faces: [corner a, corner b, outward normal (local), colour key]
    const faces = [
      [1, 2, [1, 0], "side"], [3, 0, [-1, 0], "side"],
      [2, 3, [0, 1], "front"], [0, 1, [0, -1], "front"],
    ];
    const visible = faces
      .map(([a, b, [nx, nz], key]) => {
        const [wx, wz] = rot(nx, nz);
        const [ax, az] = corners[a], [bx, bz] = corners[b];
        return { key, facing: wx + wz, depth: ax + az + bx + bz,
          points: [project(ax, 0, az), project(bx, 0, bz), project(bx, HEIGHT, bz), project(ax, HEIGHT, az)].join(" ") };
      })
      .filter((f) => f.facing > 0.001)
      .sort((p, q) => p.depth - q.depth);
    slab.faces.forEach((poly, i) => {
      const face = visible[i];
      if (!face) { poly.setAttribute("points", ""); return; }
      poly.setAttribute("points", face.points);
      poly.setAttribute("fill", slab.colors[face.key]);
    });
    slab.top.setAttribute("points", corners.map(([x, z]) => project(x, HEIGHT, z)).join(" "));
  };

  // Turn far enough to show the coloured front broadly, but keep a sliver of dark side.
  const TWIST = (-40 * Math.PI) / 180;
  const animateTwist = (slab) => {
    if (slab.frame) return;
    const step = () => {
      slab.twist += (slab.twistTarget - slab.twist) * 0.14;
      if (Math.abs(slab.twistTarget - slab.twist) < 0.002) slab.twist = slab.twistTarget;
      drawSlab(slab, slab.twist * TWIST);
      slab.frame = slab.twist === slab.twistTarget ? 0 : requestAnimationFrame(step);
    };
    slab.frame = requestAnimationFrame(step);
  };

  for (let index = 0; index < count; index += 1) {
    const [top, front, side] = dominoColors[index];
    // group: position (SVG attribute). inner: scroll rotation. hover: CSS lift + JS twist.
    // The hit area sits in `inner`, outside `hover`, so it never lifts or twists. The
    // pointer stays over it while the slab moves, so hover can't flicker on and off.
    const group = document.createElementNS(SVG_NS, "g");
    const inner = document.createElementNS(SVG_NS, "g");
    const hit = document.createElementNS(SVG_NS, "rect");
    hit.setAttribute("class", "domino-hit");
    // Covers the slab at rest, its twisted outline and the 14px lift.
    hit.setAttribute("x", "-6"); hit.setAttribute("y", "-56");
    hit.setAttribute("width", "90"); hit.setAttribute("height", "272");
    const hover = document.createElementNS(SVG_NS, "g");
    hover.setAttribute("class", "domino");
    const faces = [0, 1].map(() => hover.appendChild(document.createElementNS(SVG_NS, "polygon")));
    const topFace = hover.appendChild(document.createElementNS(SVG_NS, "polygon"));
    topFace.setAttribute("fill", top);
    inner.append(hit, hover);
    group.append(inner);
    dominoes.append(group);
    const slab = { group, inner, faces, top: topFace, colors: { front, side }, twist: 0, twistTarget: 0, frame: 0, x: 60 + index * 110 };
    drawSlab(slab, 0);
    const setHover = (on) => {
      hover.classList.toggle("is-hover", on);
      slab.twistTarget = on ? 1 : 0;
      animateTwist(slab);
    };
    hit.addEventListener("pointerenter", () => setHover(true));
    hit.addEventListener("pointerleave", () => setHover(false));
    dominoSlabs.push(slab);
  }
  const layoutDominoes = (progress) => {
    dominoSlabs.forEach((slab, index) => {
      // Slabs on the left fall first; each slab lags the previous one a little.
      const local = Math.min(1, Math.max(0, progress * 1.6 - (index / dominoSlabs.length) * 0.6));
      const angle = (1 - index / (dominoSlabs.length - 1)) * 62 * local;
      slab.group.setAttribute("transform", `translate(${slab.x} 150)`);
      slab.inner.setAttribute("transform", `rotate(${angle.toFixed(2)} 18 210)`);
    });
  };
  // Scroll-driven, so it runs regardless of the reduced-motion setting.
  layoutDominoes(0);
  {
    // Progress is 0 when the slabs enter at the bottom of the screen and 1
    // once they are about 40% down it. It is eased every frame so the fall
    // stays smooth, and it is reachable on tall desktop screens too.
    let target = 0;
    let current = 0;
    let frame = 0;
    const tick = () => {
      const rect = dominoes.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight;
      // Wait until the whole row is on screen (bottom edge inside the
      // viewport), then fall over the next ~30% of the screen height.
      const start = vh;
      // Never place the end past the furthest point the page can scroll to,
      // so the fall always completes on short pages and tall screens.
      const maxScroll = document.documentElement.scrollHeight - vh;
      const lowestBottom = rect.bottom + window.scrollY - maxScroll;
      const end = Math.min(start - 80, Math.max(vh * 0.7, lowestBottom + 10));
      target = Math.min(1, Math.max(0, (start - rect.bottom) / (start - end)));
      current += (target - current) * 0.08;
      if (Math.abs(target - current) < 0.001) current = target;
      layoutDominoes(current);
      frame = current === target ? 0 : requestAnimationFrame(tick);
    };
    const kick = () => { if (!frame) frame = requestAnimationFrame(tick); };
    const dominoObserver = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        window.addEventListener("scroll", kick, { passive: true });
        window.addEventListener("resize", kick, { passive: true });
        kick();
      } else {
        window.removeEventListener("scroll", kick);
        window.removeEventListener("resize", kick);
      }
    }, { rootMargin: "100px 0px" });
    dominoObserver.observe(dominoes);
    kick();
  }
}

// Stats count up once when they enter the viewport.
const counters = $$("[data-count]");
if (counters.length && "IntersectionObserver" in window && !reduceMotion) {
  const countObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      const target = Number(entry.target.dataset.count);
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / 1200);
        entry.target.textContent = String(Math.round(target * (1 - (1 - t) ** 3)));
        if (t < 1) requestAnimationFrame(step);
      };
      entry.target.textContent = "0";
      requestAnimationFrame(step);
    });
  }, { threshold: 0.6 });
  counters.forEach((counter) => countObserver.observe(counter));
}
// Download buttons: pick the installer for the visitor's system. Windows, Linux and macOS link
// straight to the latest release asset; anything else (phones, unknown systems) opens the release page.
{
  const base = "https://github.com/dhana0123/bellu-code/releases/latest";
  const platform = (navigator.userAgentData?.platform || navigator.platform || "").toLowerCase();
  const ua = navigator.userAgent.toLowerCase();
  const mobile = /android|iphone|ipad|ipod/.test(ua);
  const os = mobile ? "other" : /win/.test(platform) || /windows/.test(ua) ? "windows"
    : /mac/.test(platform) || /mac os/.test(ua) ? "mac"
    : /linux|x11|cros/.test(platform) || /linux|x11/.test(ua) ? "linux" : "other";
  const target = {
    windows: { name: "Windows", href: `${base}/download/bellu-code-windows-x64.exe` },
    linux: { name: "Linux", href: `${base}/download/bellu-code-linux-x64.AppImage` },
    // Apple silicon by default; Chromium browsers on an Intel Mac get the x64 build (see below).
    mac: { name: "macOS", href: `${base}/download/bellu-code-mac-arm64.dmg` },
  }[os];
  if (target) {
    $$("[data-os-download]").forEach((link) => {
      link.href = target.href;
      if (target.href !== base) { link.target = "_blank"; link.rel = "noopener noreferrer"; }
      const name = link.querySelector(".os-name");
      if (name) name.textContent = target.name;
    });
  }
  // Every installer in a dropdown next to each download button, for other systems and CPUs.
  // Names are the stable (unversioned) assets of the latest release. The menu floats above the
  // page (fixed, attached to <body>), so it never resizes or is clipped by the card it opens from.
  const osIcon = {
    apple: '<path d="M16.37 12.6c-.03-2.68 2.19-3.97 2.29-4.03-1.25-1.82-3.19-2.07-3.88-2.1-1.65-.17-3.22.97-4.06.97-.84 0-2.13-.95-3.5-.92-1.8.03-3.46 1.05-4.39 2.66-1.87 3.25-.48 8.06 1.34 10.7.89 1.29 1.95 2.74 3.35 2.69 1.34-.05 1.85-.87 3.47-.87 1.62 0 2.08.87 3.5.84 1.45-.03 2.36-1.31 3.24-2.61 1.02-1.5 1.44-2.95 1.47-3.02-.03-.01-2.81-1.08-2.83-4.31ZM13.7 4.7c.74-.9 1.24-2.14 1.1-3.38-1.07.04-2.36.71-3.12 1.6-.68.79-1.28 2.06-1.12 3.27 1.18.09 2.39-.6 3.14-1.49Z"/>',
    windows: '<path d="M3 5.2 10.4 4.2v7.1H3V5.2Zm8.3-1.1L21 2.8v8.5h-9.7V4.1ZM3 12.7h7.4v7.1L3 18.8v-6.1Zm8.3 0H21v8.5l-9.7-1.3v-7.2Z"/>',
    linux: '<path fill-rule="evenodd" d="M12 1.8c2.4 0 3.7 1.9 3.7 4.3 0 1.3.3 2.2 1 3.3 1.4 2 2.5 4.1 2.5 6.4 0 1.1-.3 2-.8 2.7.9.4 1.9.9 1.9 1.6 0 .9-1.6 1.4-3.2 1.6-1.1.1-2-.4-2.6-1-.8.2-1.6.3-2.5.3s-1.7-.1-2.5-.3c-.6.6-1.5 1.1-2.6 1-1.6-.2-3.2-.7-3.2-1.6 0-.7 1-1.2 1.9-1.6-.5-.7-.8-1.6-.8-2.7 0-2.3 1.1-4.4 2.5-6.4.7-1.1 1-2 1-3.3 0-2.4 1.3-4.3 3.7-4.3Zm0 8.4c-1.9 0-3.6 2.6-3.6 5.6 0 2 1.6 3 3.6 3s3.6-1 3.6-3c0-3-1.7-5.6-3.6-5.6ZM10.4 5.2a.9 1.1 0 1 0 0 2.2.9 1.1 0 0 0 0-2.2Zm3.2 0a.9 1.1 0 1 0 0 2.2.9 1.1 0 0 0 0-2.2ZM10.6 8l1.4 1 1.4-1-1.4-.6-1.4.6Z"/>',
    all: '<path d="M14 3h7v7h-2V6.4l-8.3 8.3-1.4-1.4L17.6 5H14V3ZM5 5h6v2H5v12h12v-6h2v8H3V5h2Z"/>',
  };
  const icon = (name) => `<svg class="dl-os-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" focusable="false">${osIcon[name]}</svg>`;
  const installers = [
    { os: "apple", label: "macOS (Apple silicon)", ext: ".dmg", file: "bellu-code-mac-arm64.dmg" },
    { os: "apple", label: "macOS (Intel)", ext: ".dmg", file: "bellu-code-mac-x64.dmg" },
    { os: "windows", label: "Windows (x64)", ext: ".exe", file: "bellu-code-windows-x64.exe" },
    { os: "linux", label: "Linux (.deb, x64)", ext: ".deb", file: "bellu-code-linux-x64.deb" },
    { os: "linux", label: "Linux (.deb, ARM64)", ext: ".deb", file: "bellu-code-linux-arm64.deb" },
    { os: "linux", label: "Linux (AppImage, x64)", ext: ".AppImage", file: "bellu-code-linux-x64.AppImage" },
    { os: "linux", label: "Linux (AppImage, ARM64)", ext: ".AppImage", file: "bellu-code-linux-arm64.AppImage" },
  ];
  const menus = [];
  $$("[data-os-download]").forEach((link, index) => {
    const isCard = link.classList.contains("download-cta");
    const wrap = document.createElement("div");
    wrap.className = "dl-split" + (isCard ? " dl-split-card" : "");
    link.before(wrap);
    wrap.append(link);
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = (isCard ? "download-cta" : "button button-dark") + " dl-toggle";
    toggle.setAttribute("aria-haspopup", "menu");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Other platforms");
    toggle.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M3.5 6l4.5 4.5L12.5 6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
    wrap.append(toggle);
    const menu = document.createElement("div");
    menu.className = "dl-menu";
    menu.id = `dl-menu-${index}`;
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", "Download for another platform");
    menu.hidden = true;
    toggle.setAttribute("aria-controls", menu.id);
    const item = (href, iconName, label, ext, extra = "") => {
      const a = document.createElement("a");
      a.setAttribute("role", "menuitem");
      a.className = extra;
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.innerHTML = `${icon(iconName)}<span>${label}</span><small>${ext}</small>`;
      return a;
    };
    installers.forEach((it) => menu.append(item(`${base}/download/${it.file}`, it.os, it.label, it.ext)));
    menu.append(item("https://github.com/dhana0123/bellu-code/releases", "all", "All releases", "GitHub", "dl-menu-all"));
    document.body.append(menu);
    const items = () => [...menu.querySelectorAll('[role="menuitem"]')];
    // Below the button when it fits, otherwise above; never outside the viewport.
    const place = () => {
      const r = wrap.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      const width = Math.min(Math.max(r.width, 280), vw - 16);
      menu.style.width = `${width}px`;
      menu.style.left = `${Math.max(8, Math.min(r.left, vw - width - 8))}px`;
      const h = menu.offsetHeight;
      const below = r.bottom + 6;
      const up = below + h > window.innerHeight - 8 && r.top - h - 6 >= 8;
      menu.style.top = `${up ? r.top - h - 6 : below}px`;
      menu.classList.toggle("is-up", up);
    };
    const close = (focusToggle) => {
      if (menu.hidden) return;
      menu.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
      if (focusToggle) toggle.focus({ preventScroll: true });
    };
    const open = () => {
      menus.forEach((m) => m !== close && m(false));
      menu.hidden = false;
      place();
      toggle.setAttribute("aria-expanded", "true");
      items()[0]?.focus({ preventScroll: true });
    };
    menus.push(close);
    toggle.addEventListener("click", (e) => { e.stopPropagation(); menu.hidden ? open() : close(false); });
    menu.addEventListener("keydown", (e) => {
      const list = items();
      const at = list.indexOf(document.activeElement);
      if (e.key === "Escape") { e.preventDefault(); close(true); }
      else if (e.key === "ArrowDown") { e.preventDefault(); list[(at + 1) % list.length].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); list[(at - 1 + list.length) % list.length].focus(); }
      else if (e.key === "Tab") close(true);
    });
    menu.addEventListener("click", (e) => { if (e.target.closest('[role="menuitem"]')) close(false); });
  });
  const closeAll = () => menus.forEach((close) => close(false));
  document.addEventListener("click", (e) => { if (!e.target.closest(".dl-split, .dl-menu")) closeAll(); });
  // A fixed menu would drift away from its button, so scrolling or resizing closes it.
  window.addEventListener("scroll", closeAll, { passive: true });
  window.addEventListener("resize", closeAll, { passive: true });
  // Safari and Firefox do not report the CPU, so only Chromium browsers can switch an Intel Mac to x64.
  if (os === "mac") {
    navigator.userAgentData?.getHighEntropyValues?.(["architecture"]).then(({ architecture }) => {
      if (architecture !== "x86") return;
      $$("[data-os-download]").forEach((link) => { link.href = `${base}/download/bellu-code-mac-x64.dmg`; });
    }).catch(() => {});
  }
}

// Install CLI buttons: a menu of install commands, each with a Copy button. The scripts are served
// from this site (public/install, public/install.ps1) and read the CLI archives from the latest
// GitHub release; they install nothing unless the archive matches SHA256SUMS.
{
  const site = "https://code.belluai.com";
  const commands = [
    { label: "curl", cmd: `curl -fsSL ${site}/install | bash`, hint: "macOS, Linux" },
    { label: "pwsh", cmd: `irm ${site}/install.ps1 | iex`, hint: "Windows" },
    { label: "npm", cmd: "npm install -g @belluai/cli", hint: "Node.js 18 or later" },
    { label: "bun", cmd: "bun install -g --trust @belluai/cli", hint: "Bun" },
    // Add these once the Homebrew tap and the AUR package are published (see packaging/README.md in
    // bellu-code-next):
    // { label: "brew", cmd: "brew install dhana0123/tap/bellu", hint: "macOS, Linux" },
    // { label: "paru", cmd: "paru -S bellu-code-bin", hint: "Arch Linux" },
  ];
  const menus = [];
  $$("[data-install]").forEach((button, index) => {
    button.setAttribute("aria-haspopup", "menu");
    button.setAttribute("aria-expanded", "false");
    const menu = document.createElement("div");
    menu.className = "dl-menu install-menu";
    menu.id = `install-menu-${index}`;
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", "Install the CLI");
    menu.hidden = true;
    button.setAttribute("aria-controls", menu.id);
    commands.forEach(({ label, cmd, hint }) => {
      const row = document.createElement("div");
      row.className = "install-row";
      row.title = hint;
      const tag = document.createElement("span");
      tag.className = "install-tag";
      tag.textContent = label;
      const code = document.createElement("code");
      code.textContent = cmd;
      const copy = document.createElement("button");
      copy.type = "button";
      copy.className = "install-copy";
      copy.setAttribute("role", "menuitem");
      copy.setAttribute("aria-label", `Copy: ${cmd}`);
      copy.textContent = "Copy";
      copy.addEventListener("click", async (e) => {
        e.stopPropagation();
        try {
          await navigator.clipboard.writeText(cmd);
          copy.textContent = "Copied";
        } catch {
          copy.textContent = "Select";
          getSelection()?.selectAllChildren(code);
        }
        setTimeout(() => { copy.textContent = "Copy"; }, 1600);
      });
      row.append(tag, code, copy);
      menu.append(row);
    });
    document.body.append(menu);
    const place = () => {
      const r = button.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      const width = Math.min(Math.max(r.width, 460), vw - 16);
      menu.style.width = `${width}px`;
      menu.style.left = `${Math.max(8, Math.min(r.left, vw - width - 8))}px`;
      const h = menu.offsetHeight;
      const below = r.bottom + 6;
      const up = below + h > window.innerHeight - 8 && r.top - h - 6 >= 8;
      menu.style.top = `${up ? r.top - h - 6 : below}px`;
      menu.classList.toggle("is-up", up);
    };
    const close = (focus) => {
      if (menu.hidden) return;
      menu.hidden = true;
      button.setAttribute("aria-expanded", "false");
      if (focus) button.focus({ preventScroll: true });
    };
    const open = () => {
      menus.forEach((m) => m !== close && m(false));
      menu.hidden = false;
      place();
      button.setAttribute("aria-expanded", "true");
      menu.querySelector(".install-copy")?.focus({ preventScroll: true });
    };
    menus.push(close);
    button.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); menu.hidden ? open() : close(false); });
    menu.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); close(true); } });
  });
  const closeAll = () => menus.forEach((close) => close(false));
  document.addEventListener("click", (e) => { if (!e.target.closest("[data-install], .install-menu")) closeAll(); });
  window.addEventListener("scroll", closeAll, { passive: true });
  window.addEventListener("resize", closeAll, { passive: true });
}
// Landing page blog: a horizontal carousel of the posts in posts.js. It scrolls with touch, the
// trackpad or the arrow buttons, and snaps one card at a time.
function renderHomeBlog(track) {
  const esc = (v) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const date = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  track.innerHTML = POSTS.map((post) => {
    const ext = post.url.startsWith("http") ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `<article class="blog-card home-blog-card">
      <a href="${esc(post.url)}"${ext}>
        <div class="blog-card-art">${artSvg(post)}<span class="blog-badge">${esc(post.category)}</span></div>
        <h3>${esc(post.title)}</h3>
        <p class="blog-card-meta">${esc(post.authors.join(", "))} · ${date(post.date)}</p>
      </a>
    </article>`;
  }).join("");
  const section = track.closest("section");
  const buttons = [...section.querySelectorAll(".carousel-btn")];
  const step = () => (track.firstElementChild?.getBoundingClientRect().width ?? 300) + parseFloat(getComputedStyle(track).columnGap || "0");
  const update = () => {
    const max = track.scrollWidth - track.clientWidth - 2;
    buttons.forEach((b) => { b.disabled = Number(b.dataset.dir) < 0 ? track.scrollLeft <= 2 : track.scrollLeft >= max; });
    section.classList.toggle("is-static", max <= 0);
  };
  buttons.forEach((b) => b.addEventListener("click", () => track.scrollBy({ left: Number(b.dataset.dir) * step(), behavior: "smooth" })));
  track.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update, { passive: true });
  update();
}
const homeBlog = $("#home-blog-track");
if (homeBlog) renderHomeBlog(homeBlog);
