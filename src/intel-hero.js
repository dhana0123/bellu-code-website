// Bellu Intel hero: an isometric cube in green. The dark face runs a live
// query terminal, the light face is a grid of graph cells that pulse, and curved data
// lines flow into the cube. The tabs on the right switch what the cube is showing.

const ISO = Math.tan(Math.PI / 6);
const W = 1000, H = 520;
const CX = 470, CY = 150, HW = 150, HH = HW * ISO, DEPTH = 200, LH = 16;
const COLS = 4, ROWS = 6, GAP = 6;
const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const TABS = [
  { name: "CVE lookup", lines: ["$ intel cve get", "CVE-2024-3094", "cvss   10.0 critical", "epss   0.84", "kev    listed", "pkg    xz-utils", "cwe    CWE-506", "exploit public", "linked 14 nodes", "> done in 38ms"] },
  { name: "Weaknesses", lines: ["$ intel cwe map", "CVE-2023-44487", "cwe    CWE-400", "parent CWE-664", "capec  CAPEC-125", "fix    rate limit", "seen   2,310 cves", "> 6 paths found"] },
  { name: "Exploits", lines: ["$ intel exploits", "CVE-2021-44228", "poc    41 public", "kev    listed", "msf    module found", "first  2021-12-10", "epss   0.97", "> 3 maintained"] },
  { name: "ATT&CK", lines: ["$ intel attack", "CVE-2022-22965", "T1190 initial access", "T1059 execution", "T1505 persistence", "group  3 known", "tools  2 known", "> mapped 5 tech"] },
  { name: "API", lines: ["$ curl /graph/cve", "-H 'Bearer bk_...'", "200 OK", "credits  -1", "left     9,412", "rate     300/min", "keys     5 of 5", "> ready"] },
];

const f = (n) => n.toFixed(1);
const pts = (list) => list.map(([x, y]) => `${f(x)},${f(y)}`).join(" ");

// Small seeded generator so each tab always lights the same cells.
const rng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

function floor() {
  let d = "";
  for (let c = -700; c <= 1500; c += 70) {
    d += `M${c} 0l${H / ISO} ${H}M${c} 0l${-H / ISO} ${H}`;
  }
  return `<path class="ih-floor" d="${d}" stroke="var(--ih-grid)" stroke-width="1" fill="none"/>`;
}

// One data line: a faint trace that draws itself in, plus a bright pulse that travels along it.
// Incoming pulses run into the cube; outgoing pulses leave the right face as rays.
function trace(d, orange, out, i, r) {
  const delay = f(0.2 + r() * 1.6);
  const dur = f(2.2 + r() * 2.4);
  const cls = `${orange ? " is-orange" : ""}${out ? " is-out" : ""}`;
  return `<path d="${d}" pathLength="100" class="ih-line${cls}" style="--dl:${delay}s" fill="none"/>` +
    `<path d="${d}" pathLength="100" class="ih-pulse${cls}" style="--dl:${f(1.2 + r() * 3)}s;--dur:${dur}s" fill="none"/>`;
}

function flows() {
  const r = rng(7);
  let paths = "", dots = "";
  const left = [];
  for (let i = 0; i < 26; i += 1) {
    const y0 = 50 + r() * 380;
    const y1 = CY + 20 + r() * 200;
    const x1 = CX - HW + 4;
    const d = `M-10 ${f(y0)}C${f(120 + r() * 80)} ${f(y0 + (r() - 0.5) * 160)} ${f(200 + r() * 60)} ${f(y1 + (r() - 0.5) * 120)} ${f(x1)} ${f(y1)}`;
    left.push(d);
    const orange = i % 5 === 0; // deep-green variant
    paths += trace(d, orange, false, i, r);
  }
  const right = [];
  for (let i = 0; i < 14; i += 1) {
    const y0 = CY + 20 + r() * 190;
    const y1 = 70 + r() * 320;
    const x0 = CX + HW - 2;
    const d = `M${x0} ${f(y0)}C${f(720 + r() * 60)} ${f(y0 - 20)} ${f(840 + r() * 60)} ${f(y1)} ${W + 10} ${f(y1 - 20 + r() * 40)}`;
    right.push(d);
    paths += trace(d, i % 4 === 0, true, i, r);
  }
  [...left, ...right].forEach((d, i) => {
    if (i % 2) return;
    const orange = i % 6 === 0;
    const rad = 2 + (i % 3);
    const dur = 6 + (i % 5);
    dots += `<circle r="${rad}" class="ih-dot${orange ? " is-orange" : ""}">${REDUCED ? "" : `<animateMotion dur="${dur}s" begin="-${(i * 1.3) % dur}s" repeatCount="indefinite" path="${d}"/>`}</circle>`;
  });
  return paths + dots;
}

const beam = `<defs>
  <linearGradient id="ih-beam" x1="0" x2="1"><stop offset="0" stop-color="#4ade80" stop-opacity="0.55"/><stop offset="1" stop-color="#4ade80" stop-opacity="0"/></linearGradient>
  <clipPath id="ih-term-clip"><rect x="0" y="0" width="${HW}" height="${DEPTH}"/></clipPath>
  <clipPath id="ih-grid-clip"><rect x="0" y="0" width="${HW}" height="${DEPTH}"/></clipPath>
</defs>
<polygon class="ih-beam" points="${pts([[CX + HW, CY], [CX + HW, CY + DEPTH], [W - 60, CY + 150], [W - 60, CY - 120]])}" fill="url(#ih-beam)"/>`;

function cube() {
  const L = [CX - HW, CY], B = [CX, CY + HH], R = [CX + HW, CY], T = [CX, CY - HH];
  const left = pts([L, B, [B[0], B[1] + DEPTH], [L[0], L[1] + DEPTH]]);
  const right = pts([B, R, [R[0], R[1] + DEPTH], [B[0], B[1] + DEPTH]]);
  const top = pts([L, T, R, B]);
  return `<g class="ih-float"><polygon points="${left}" fill="#0a0a0a"/>
  <polygon points="${right}" fill="#e6f6ea"/>
  <polygon points="${top}" fill="#86efac"/>
  <path d="M${f(T[0])} ${f(T[1] + 20)} L${f(R[0] - 28)} ${f(R[1])} L${f(B[0])} ${f(B[1] - 20)} L${f(L[0] + 28)} ${f(L[1])}Z" fill="none" stroke="#0a0a0a" stroke-opacity="0.18"/>
  <g id="ih-left" transform="matrix(1 ${f(ISO)} 0 1 ${L[0]} ${L[1]})" clip-path="url(#ih-term-clip)"></g>
  <g id="ih-right" transform="matrix(1 ${f(-ISO)} 0 1 ${B[0]} ${B[1]})" clip-path="url(#ih-grid-clip)"></g>
  <polygon points="${top}" fill="none" stroke="#fff" stroke-opacity="0.55"/>
  <polygon points="${left}" class="ih-impact"/></g>`;
}

function terminal(tab) {
  const rows = tab.lines.map((t, i) => {
    const cmd = i === 0, last = i === tab.lines.length - 1;
    const cls = cmd ? "ih-t-cmd" : last ? "ih-t-ok" : "ih-t-line";
    const text = t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    return `<text x="12" y="${22 + i * LH}" class="${cls}" style="--i:${i}">${text}</text>`;
  }).join("");
  const cy = 22 + tab.lines.length * LH - 10;
  return `<rect width="${HW}" height="${DEPTH}" fill="#0a0a0a"/>${rows}<rect x="12" y="${cy}" width="6" height="11" class="ih-cursor"/>`;
}

function cells(tabIndex) {
  const cw = (HW - GAP * (COLS + 1)) / COLS;
  const ch = (DEPTH - GAP * (ROWS + 1)) / ROWS;
  const r = rng(31 + tabIndex * 17);
  const picked = new Map();
  while (picked.size < 10) {
    const k = Math.floor(r() * COLS * ROWS);
    if (!picked.has(k)) picked.set(k, picked.size < 7 ? "g" : "o");
  }
  let out = `<rect width="${HW}" height="${DEPTH}" fill="#e6f6ea"/>`;
  let n = 0;
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const x = GAP + col * (cw + GAP), y = GAP + row * (ch + GAP);
      const kind = picked.get(row * COLS + col);
      const d = f((row + col) * 0.18);
      if (!kind) { out += `<rect x="${f(x)}" y="${f(y)}" width="${f(cw)}" height="${f(ch)}" fill="#fff" class="ih-cell" style="--d:${d}s"/>`; continue; }
      n += 1;
      const mx = x + cw / 2, my = y + ch / 2;
      if (kind === "g") {
        const a = [x + cw * 0.28, y + ch * 0.68], b = [x + cw * 0.72, y + ch * 0.68], c = [mx, y + ch * 0.3];
        out += `<g class="ih-hit" style="--d:${f(n * 0.35)}s"><rect x="${f(x)}" y="${f(y)}" width="${f(cw)}" height="${f(ch)}" fill="#4ade80"/>` +
          `<path d="M${f(a[0])} ${f(a[1])}L${f(c[0])} ${f(c[1])}L${f(b[0])} ${f(b[1])}Z" fill="none" stroke="#0a0a0a" stroke-width="1.2"/>` +
          [a, b, c].map(([px, py]) => `<circle cx="${f(px)}" cy="${f(py)}" r="2.6" fill="#0a0a0a"/>`).join("") + `</g>`;
      } else {
        out += `<g class="ih-hit is-orange" style="--d:${f(n * 0.35)}s"><rect x="${f(x)}" y="${f(y)}" width="${f(cw)}" height="${f(ch)}" fill="#15803d"/>` +
          `<circle cx="${f(mx)}" cy="${f(my)}" r="${f(Math.min(cw, ch) * 0.28)}" fill="#0a0a0a"/>` +
          `<circle cx="${f(mx)}" cy="${f(my)}" r="3" fill="#4ade80" class="ih-ring"/></g>`;
      }
    }
  }
  return out + `<rect y="-40" width="${HW}" height="40" class="ih-scan"/>`;
}

function mount() {
  const svg = document.querySelector("#ih-art");
  const tabsEl = document.querySelector("#ih-tabs");
  if (!svg || !tabsEl) return;
  svg.innerHTML = `${floor()}${beam}${flows()}${cube()}`;
  const leftG = svg.querySelector("#ih-left");
  const rightG = svg.querySelector("#ih-right");
  tabsEl.innerHTML = TABS.map((t, i) => `<li><button type="button" data-i="${i}"><span>${t.name}</span><i aria-hidden="true"></i></button></li>`).join("");
  let current = -1, timer;
  const show = (i) => {
    current = i;
    leftG.innerHTML = terminal(TABS[i]);
    rightG.innerHTML = cells(i);
    tabsEl.querySelectorAll("button").forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
  };
  const start = () => {
    if (REDUCED) return;
    clearInterval(timer);
    timer = setInterval(() => show((current + 1) % TABS.length), 5200);
  };
  tabsEl.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    show(Number(b.dataset.i));
    start();
  });
  show(0);
  start();
}

mount();
