import "./changelog.js"; // shared header, theme, alpha banner, menu, footer year and reveal

const SVG_NS = "http://www.w3.org/2000/svg";
const ISO = Math.tan(Math.PI / 6); // isometric slope, same angle as the landing page blocks

// [top, left, right]: pastel top, brand colour on the left, dark grey-green on the right,
// the same treatment as the landing page hero blocks, dominoes and integration boxes.
const SHADES = [
  ["#d8f4de", "#4ade80", "#1d1f1c"],
  ["#d3e4ff", "#8fb8f8", "#3a3d37"],
  ["#e4dbf8", "#a27ce9", "#1d1f1c"],
  ["#ffe4c6", "#fcc58a", "#3a3d37"],
  ["#fbd3f2", "#f2a9e0", "#1d1f1c"],
  ["#ffffff", "#eef1ec", "#0a0a0a"],
];

const pts = (list) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

// One isometric slab centred on (cx, cy) at the middle of its top face.
function slab(cx, cy, halfW, thick, [top, left, right]) {
  const halfH = halfW * ISO;
  return `<polygon points="${pts([[cx - halfW, cy], [cx, cy + halfH], [cx, cy + halfH + thick], [cx - halfW, cy + thick]])}" fill="${left}"/>` +
    `<polygon points="${pts([[cx, cy + halfH], [cx + halfW, cy], [cx + halfW, cy + thick], [cx, cy + halfH + thick]])}" fill="${right}"/>` +
    `<polygon points="${pts([[cx - halfW, cy], [cx, cy - halfH], [cx + halfW, cy], [cx, cy + halfH]])}" fill="${top}"/>`;
}

// Keep <title> and <desc> for screen readers, then append the drawing.
function draw(svg, markup) {
  const keep = [...svg.querySelectorAll("title, desc")].map((n) => n.outerHTML).join("");
  svg.innerHTML = keep + markup;
}

// Hero: four exploded layers, labelled on the right with numbered tags.
const layersSvg = document.querySelector("#graph-layers");
if (layersSvg) {
  const names = ["APPLICATION", "PROCESSING", "HOSTING", "INFRASTRUCTURE"];
  const cx = 250, halfW = 140, thick = 24, top = 130, gap = 92;
  // Faint white isometric grid behind the stack, as on the landing page hero.
  let grid = "";
  for (let c = -600; c <= 1400; c += 60) {
    grid += `M${c} 0l600 ${(600 * ISO).toFixed(1)}M${c} 0l-600 ${(600 * ISO).toFixed(1)}`;
  }
  let layers = "";
  // Bottom layer first so upper layers overlap the ones below.
  for (let i = names.length - 1; i >= 0; i -= 1) {
    const cy = top + i * gap;
    const lx = cx + halfW;
    layers += `<g class="sig-layer">${slab(cx, cy, halfW, thick, SHADES[i])}` +
      `<path d="M${lx + 8} ${cy}H${lx + 56}" stroke="#0a0a0a" stroke-width="1.2"/>` +
      `<rect x="${lx + 56}" y="${cy - 12}" width="24" height="24" fill="#0a0a0a"/>` +
      `<text x="${lx + 68}" y="${cy + 4}" text-anchor="middle" class="sig-num">${names.length - i}</text>` +
      `<text x="${lx + 92}" y="${cy + 4}" class="sig-label">${names[i]}</text></g>`;
  }
  draw(layersSvg, `<path d="${grid}" stroke="#ffffff" stroke-opacity="0.55" stroke-width="1" fill="none"/>${layers}`);
}

// Pipeline: eight stacked slabs of varying width along a dashed spine.
const pipelineSvg = document.querySelector("#graph-pipeline");
if (pipelineSvg) {
  const widths = [100, 124, 116, 92, 120, 88, 126, 104];
  const offsets = [-14, 12, -16, 10, -6, 16, -12, 8];
  const cx = 160, thick = 12, gap = 84, top = 70;
  let layers = "";
  for (let i = widths.length - 1; i >= 0; i -= 1) {
    const x = cx + offsets[i], cy = top + i * gap;
    layers += `<g class="sig-layer">${slab(x, cy, widths[i], thick, SHADES[i % SHADES.length])}` +
      `<text x="${x}" y="${cy + 4}" text-anchor="middle" class="sig-step-num">${String(i + 1).padStart(2, "0")}</text></g>`;
  }
  draw(pipelineSvg, `<path class="sig-spine" d="M${cx} 20V${top + (widths.length - 1) * gap + 80}" stroke-width="1.2" stroke-dasharray="4 5" fill="none"/>${layers}`);
}
