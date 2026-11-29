import "./changelog.js"; // shared header, theme, alpha banner, menu, footer year and reveal
import { POSTS, artSvg } from "./posts.js";

const $ = (selector, root = document) => root.querySelector(selector);

// The newest post leads the featured grid.
const FEATURED = POSTS.slice(0, 4);
const featuredSet = new Set(FEATURED.map((p) => p.seed));
const ALL = POSTS.filter((p) => !featuredSet.has(p.seed));
const CATEGORIES = ["All", ...[...new Set(POSTS.map((p) => p.category))].sort()];
const PAGE_SIZE = 6;

const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const initials = (name) => name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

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

// Everything fits in the featured grid, so the filter and list section has nothing to show yet.
if (ALL.length === 0) $(".blog-layout").hidden = true;

render();
document.querySelectorAll("#featured [data-reveal]").forEach((el) => el.classList.add("is-in"));
