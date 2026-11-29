import "./changelog.js"; // shared header, theme, alpha banner, menu, footer year and reveal

const $ = (selector, root = document) => root.querySelector(selector);

const BLOG_URL = "https://www.belluai.com/blog";

// Placeholder posts except the first, which is real. Replace `url` and copy as posts are published.
const POSTS = [
  { title: "Bellu Security Knowledge Graph: fixing what AI agents know about security", category: "Research", date: "2026-11-21", authors: ["Santhosh Naik B"], bg: "#a27ce9", art: "blocks", url: "https://www.belluai.com/blog/fixing-the-knowledge-of-security-for-ai-agents", excerpt: "Why connected security knowledge, not more data, is what AI agents need, and what we built to provide it." },
  { title: "Know before you change code: checking weaknesses before every edit", category: "Engineering", date: "2026-11-22", authors: ["Bellu team"], bg: "#4ade80", art: "logo", url: BLOG_URL },
  { title: "What attackers are exploiting right now, and how we rank it", category: "Security", date: "2026-11-22", authors: ["Bellu team"], bg: "#ffe4c6", art: "dots", url: BLOG_URL },
  { title: "Live protection: a runtime sensor for the code you ship", category: "Product", date: "2026-11-26", authors: ["Bellu team"], bg: "#fbd3f2", art: "label", url: BLOG_URL },
  { title: "AI-BOM and Cloud-BOM: an inventory of everything you run", category: "Product", date: "2026-11-26", authors: ["Bellu team"], bg: "#d3e4ff", art: "blocks", url: BLOG_URL },
  { title: "The interface is not the agent: designing trust", category: "Design", date: "2026-10-30", authors: ["Alex Morgan"], bg: "#4ade80", art: "stack", url: BLOG_URL },
  { title: "What software teams tell us about context", category: "Research", date: "2026-10-16", authors: ["Riya Patel"], bg: "#e4dbf8", art: "dots", url: BLOG_URL },
  { title: "Why we are building Bellu Code in the open", category: "Company", date: "2026-09-28", authors: ["Bellu team"], bg: "#ffd9cc", art: "logo", url: BLOG_URL },
  { title: "Connecting your cloud with read-only access", category: "Engineering", date: "2026-11-13", authors: ["Bellu team"], bg: "#d8f4de", art: "stack", url: BLOG_URL },
  { title: "From CVE to fix: tracing a weakness through the graph", category: "Security", date: "2026-11-15", authors: ["Santhosh Naik B"], bg: "#c9b5f3", art: "blocks", url: BLOG_URL },
  { title: "One look across desktop and web", category: "Design", date: "2026-11-25", authors: ["Alex Morgan"], bg: "#fcc58a", art: "label", url: BLOG_URL },
  { title: "Open alpha: how to report bugs and send pull requests", category: "Community", date: "2026-11-12", authors: ["Bellu team"], bg: "#8fb8f8", art: "dots", url: BLOG_URL },
].sort((a, b) => b.date.localeCompare(a.date));

POSTS.forEach((post, i) => { post.seed = i + 1; });

const FEATURED = [POSTS.find((p) => p.seed === 1), ...POSTS.filter((p) => p.seed !== 1)].slice(0, 4);
const featuredSet = new Set(FEATURED.map((p) => p.seed));
const ALL = POSTS.filter((p) => !featuredSet.has(p.seed));
const CATEGORIES = ["All", ...[...new Set(POSTS.map((p) => p.category))].sort()];
const PAGE_SIZE = 6;

const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const initials = (name) => name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

// Small deterministic generator so each post gets a stable but different thumbnail.
const rng = (seed) => () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
const SHADES = ["#0a0a0a", "#ffffff", "#4ade80", "#a27ce9", "#8fb8f8", "#ff4a23", "#fcc58a"];

function isoBlock(x, y, s, [top, left, right]) {
  const h = s * 0.5, w = s * 0.87;
  return `<path d="M${x} ${y - s} l${w} ${h} l-${w} ${h} l-${w} -${h}z" fill="${top}"/>` +
    `<path d="M${x - w} ${y - h} l${w} ${h} v${s} l-${w} -${h}z" fill="${left}"/>` +
    `<path d="M${x + w} ${y - h} l-${w} ${h} v${s} l${w} -${h}z" fill="${right}"/>`;
}

function artSvg(post) {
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
  return `<svg viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><rect width="400" height="225" fill="${post.bg}"/>${body}</svg>`;
}

const authorsHtml = (post) =>
  `<span class="blog-avatars">${post.authors.map((a) => `<i>${esc(initials(a))}</i>`).join("")}</span>` +
  `<span class="blog-author-names">${esc(post.authors.join(", "))} <span aria-hidden="true">·</span> ${fmtDate(post.date)}</span>`;

const external = (url) => (url.startsWith("http") ? ` target="_blank" rel="noopener noreferrer"` : "");

const card = (post, variant = "") => `
  <article class="blog-card ${variant}" data-reveal>
    <a href="${esc(post.url)}"${external(post.url)}>
      <div class="blog-card-art">${artSvg(post)}<span class="blog-badge">${esc(post.category)}</span></div>
      <h3>${esc(post.title)}</h3>
      ${post.excerpt && variant === "is-large" ? `<p class="blog-card-excerpt">${esc(post.excerpt)}</p>` : ""}
      <p class="blog-card-meta">${authorsHtml(post)}</p>
    </a>
  </article>`;

const mini = (post) => `
  <article class="blog-mini" data-reveal>
    <a href="${esc(post.url)}"${external(post.url)}>
      <div class="blog-card-art">${artSvg(post)}<span class="blog-badge">${esc(post.category)}</span></div>
      <div>
        <h3>${esc(post.title)}</h3>
        <p class="blog-card-meta">${authorsHtml(post)}</p>
      </div>
    </a>
  </article>`;

$("#featured").innerHTML =
  `<div class="blog-featured-grid">${card(FEATURED[0], "is-large")}<div class="blog-featured-side">${FEATURED.slice(1).map(mini).join("")}</div></div>`;

// Filtering, search and pagination
let category = "All";
let query = "";
let shown = PAGE_SIZE;

const catsEl = $("#blog-cats");
catsEl.innerHTML = CATEGORIES.map((c) => `<li><button type="button" data-cat="${esc(c)}" aria-pressed="${c === category}">${esc(c)}</button></li>`).join("");

function render() {
  const q = query.trim().toLowerCase();
  const matches = ALL.filter((p) => (category === "All" || p.category === category) &&
    (!q || `${p.title} ${p.category} ${p.authors.join(" ")}`.toLowerCase().includes(q)));
  $("#blog-cards").innerHTML = matches.slice(0, shown).map((p) => card(p)).join("");
  $("#blog-empty").hidden = matches.length > 0;
  $("#blog-more").hidden = matches.length <= shown;
  document.querySelectorAll("#blog-cards [data-reveal]").forEach((el) => el.classList.add("is-in"));
}

catsEl.addEventListener("click", (event) => {
  const btn = event.target.closest("button[data-cat]");
  if (!btn) return;
  category = btn.dataset.cat;
  shown = PAGE_SIZE;
  catsEl.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
  render();
});
$("#blog-search").addEventListener("input", (event) => { query = event.target.value; shown = PAGE_SIZE; render(); });
$("#blog-more").addEventListener("click", () => { shown += PAGE_SIZE; render(); });

render();
document.querySelectorAll("#featured [data-reveal]").forEach((el) => el.classList.add("is-in"));
