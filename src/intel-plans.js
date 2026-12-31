// Single source of truth for the Bellu Intel tiers shown on /pricing and /bellu-intel.
// Mirrors the plan catalog in the bellu-intel service (GET /api/billing/plans).
// Paid plans link to Intel's billing page with the plan preselected. Signed-out visitors
// sign in first and Intel brings them back to that page.

export const INTEL_URL = "https://intel.belluai.com";

export const INTEL_PLANS = [
  { key: "free", name: "Free", price: 0, credits: 500, keys: 2, rate: 60, blurb: "Try the graph and build a first integration.", cta: "Start free", path: "/login" },
  { key: "pro", name: "Pro", price: 20, credits: 10000, keys: 5, rate: 300, blurb: "For individual developers running agents and CI.", cta: "Get Pro", featured: true, path: "/billing?plan=go_plus" },
  { key: "team", name: "Team", price: 50, credits: 50000, keys: 10, rate: 600, blurb: "For teams sharing one workspace and higher volume.", cta: "Get Team", path: "/billing?plan=teams" },
];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (n) => n.toLocaleString("en-US");
const usd = (n) => (n === 0 ? "$0" : `$${n}`);

const card = (p) => `
  <article class="intel-plan${p.featured ? " is-featured" : ""}" data-reveal>
    <span class="price-tag">${p.featured ? "Most popular" : "Plan"}</span>
    <h3>${esc(p.name)}</h3>
    <p class="intel-blurb">${esc(p.blurb)}</p>
    <p class="intel-price"><span>${usd(p.price)}</span><em>/ month</em></p>
    <ul class="intel-feats">
      <li><b>${num(p.credits)}</b> credits per month</li>
      <li><b>${p.keys}</b> API keys</li>
      <li><b>${p.rate}</b> requests per minute</li>
    </ul>
    <a class="button ${p.featured ? "button-dark" : "button-soft"} button-small" href="${INTEL_URL}${p.path}" target="_blank" rel="noopener noreferrer">${esc(p.cta)}</a>
  </article>`;

const ROWS = [
  ["Price per month", (p) => usd(p.price)],
  ["Credits per month", (p) => num(p.credits)],
  ["API keys", (p) => String(p.keys)],
  ["Rate limit", (p) => `${p.rate} per minute`],
];

const table = () => `
  <table class="intel-table">
    <caption class="sr-only">Bellu Intel plan comparison</caption>
    <thead><tr><th scope="col">Tier</th>${INTEL_PLANS.map((p) => `<th scope="col">${esc(p.name)}</th>`).join("")}</tr></thead>
    <tbody>${ROWS.map(([label, fn]) => `<tr><th scope="row">${label}</th>${INTEL_PLANS.map((p) => `<td>${esc(fn(p))}</td>`).join("")}</tr>`).join("")}</tbody>
  </table>`;

export function renderIntelPlans(el) {
  if (!el) return;
  el.innerHTML = INTEL_PLANS.map(card).join("");
  el.querySelectorAll("[data-reveal]").forEach((c) => c.classList.add("is-in"));
}

export function renderIntelTable(el) {
  if (el) el.innerHTML = table();
}
