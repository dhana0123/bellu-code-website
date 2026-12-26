// Single source of truth for blog posts and their generated thumbnails.
// Used by the blog page (blog.js) and the landing page blog section (main.js).

// Add new posts here. The newest date leads the featured grid on /blog.
export const POSTS = [
  { title: "Why We Built a Security-First Coding Agent", category: "Engineering", date: "2026-12-26", authors: ["Santhosh Naik B"], bg: "#4ade80", art: "graph", image: "/blog-thumbs/security-first-coding-agent.webp", url: "https://www.belluai.com/blog/security-first-coding-agent", excerpt: "Coding agents ship features fast and insecure code just as fast. Why Bellu Code builds security into code generation, and what our benchmarks show so far." },
  { title: "One scanner, one report: why bellu-scan unifies security checks at the coding layer", category: "Engineering", date: "2026-12-03", authors: ["Bellu Code team"], bg: "#fcc58a", art: "blocks", url: "https://www.belluai.com/blog/bellu-scan-unified-security-scanner", excerpt: "An agent that calls five scanners must learn five formats and reconcile duplicates. bellu-scan is one binary, one file walk and one report with stable finding ids." },
  { title: "Why Bellu Code Is Different: Building Security Into the Coding Agent", category: "Product", date: "2026-11-29", authors: ["Bellu AI"], bg: "#8fb8f8", art: "graph", url: "https://www.belluai.com/blog/why-bellu-code-is-different", excerpt: "Coding agents are getting better at writing software, not at writing secure software. How a unified security graph puts security inside the development loop." },
  { title: "Bellu Security Knowledge Graph: fixing what AI agents know about security", category: "Research", date: "2026-11-21", authors: ["Santhosh Naik B"], bg: "#a27ce9", art: "stack", url: "https://www.belluai.com/blog/fixing-the-knowledge-of-security-for-ai-agents", excerpt: "Why connected security knowledge, not more data, is what AI agents need, and what we built to provide it." },
].sort((a, b) => b.date.localeCompare(a.date));

POSTS.forEach((post, i) => { post.seed = i + 1; });

// Small deterministic generator so each post gets a stable but different thumbnail.
const rng = (seed) => () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
const SHADES = ["#0a0a0a", "#ffffff", "#4ade80", "#a27ce9", "#8fb8f8", "#ff4a23", "#fcc58a"];

function isoBlock(x, y, s, [top, left, right]) {
  const h = s * 0.5, w = s * 0.87;
  return `<path d="M${x} ${y - s} l${w} ${h} l-${w} ${h} l-${w} -${h}z" fill="${top}"/>` +
    `<path d="M${x - w} ${y - h} l${w} ${h} v${s} l-${w} -${h}z" fill="${left}"/>` +
    `<path d="M${x + w} ${y - h} l-${w} ${h} v${s} l${w} -${h}z" fill="${right}"/>`;
}

export function artSvg(post) {
  if (post.image) return `<img src="${post.image}" alt="" width="1200" height="694" loading="lazy" decoding="async" />`;
  const rand = rng(post.seed * 7919);
  let body = "";
  if (post.art === "blocks" || post.art === "stack") {
    const cols = post.art === "stack" ? 1 : 3;
    for (let c = 0; c < cols; c++) {
      const rows = post.art === "stack" ? 4 : 2;
      for (let r = 0; r < rows; r++) {
        const pick = SHADES[Math.floor(rand() * SHADES.length)];
        const x = post.art === "stack" ? 200 : 90 + c * 110 + (r % 2) * 55;
        const y = post.art === "stack" ? 190 - r * 28 : 90 + r * 62 + c * 12;
        body += isoBlock(x, y, 44, [pick, "#0a0a0a", "#f4f4f2"]);
      }
    }
  } else if (post.art === "graph") {
    // Knowledge graph: isometric block nodes joined by ink hairlines, black core at the centre.
    // Every link runs along an isometric axis: 30 degree diagonals or vertical.
    const core = [200, 112];
    const nodes = [
      [100, 54, "#ffffff"], [300, 54, "#d8f4de"], [100, 170, "#e4dbf8"],
      [300, 170, "#ffe4c6"], [200, 28, "#c9b5f3"], [200, 196, "#d3e4ff"],
    ];
    const links = [[0, 2], [1, 3]]; // vertical links between outer nodes
    body = links.map(([a, b]) => `<path d="M${nodes[a][0]} ${nodes[a][1]} L${nodes[b][0]} ${nodes[b][1]}" stroke="#0a0a0a" stroke-width="1.5" fill="none" opacity="0.5"/>`).join("") +
      nodes.map(([x, y]) => `<path d="M${core[0]} ${core[1]} L${x} ${y}" stroke="#0a0a0a" stroke-width="1.5" fill="none"/>`).join("") +
      nodes.map(([x, y, top]) => isoBlock(x, y, 22, [top, "#0a0a0a", "#f4f4f2"])).join("") +
      isoBlock(core[0], core[1], 34, ["#0a0a0a", "#4d4d4d", "#f4f4f2"]);
  } else if (post.art === "dots") {
    for (let i = 0; i < 90; i++) {
      const x = rand() * 400, y = rand() * 225, r = 2 + rand() * 9;
      body += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="${rand() > 0.5 ? "#0a0a0a" : "#ffffff"}" opacity="${(0.25 + rand() * 0.6).toFixed(2)}"/>`;
    }
  } else if (post.art === "logo") {
    body = `<rect x="70" y="62" width="260" height="100" fill="#0a0a0a"/><text x="200" y="124" text-anchor="middle" font-family="Inter Tight, Inter, sans-serif" font-size="40" font-weight="500" fill="#fff">bellu</text>`;
  } else {
    // "label": a window with a title bar and a few bars of text
    body = `<rect x="60" y="40" width="280" height="150" fill="#fff"/><rect x="60" y="40" width="280" height="22" fill="#0a0a0a"/>` +
      [0, 1, 2, 3].map((i) => `<rect x="76" y="${78 + i * 26}" width="${70 + Math.floor(rand() * 150)}" height="10" fill="${i === 1 ? "#ff4a23" : "#0a0a0a"}" opacity="${i === 1 ? 1 : 0.8}"/>`).join("");
  }
  // Faint white isometric grid behind the artwork: 30 degree diagonals in both directions.
  let grid = "";
  const slope = 0.5 / 0.87; // same angle as the isometric blocks
  for (let c = -300; c <= 700; c += 50) {
    grid += `M${c} 0l500 ${(500 * slope).toFixed(1)}`;
    grid += `M${c} 0l-500 ${(500 * slope).toFixed(1)}`;
  }
  return `<svg viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><rect width="400" height="225" fill="${post.bg}"/><path d="${grid}" stroke="#ffffff" stroke-opacity="0.45" stroke-width="1" fill="none"/>${body}</svg>`;
}
