import { initWaitlist } from "./waitlist.js";

// Single source of truth for the pricing cards on /pricing and the landing page.
// Replace `price` with real figures when they are decided.

export const PRODUCTS = [
  {
    name: "Bellu Inference",
    tag: "Models",
    description: "A fast, unified AI model gateway inside Bellu Code. One subscription or key for top coding models and closed Bellu security models.",
    price: "Monthly tier / usage",
    cta: { label: "Join the waitlist", waitlist: "Bellu Inference" },
  },
  {
    name: "Bellu Intel",
    tag: "Cloud",
    description: "Cloud control plane for persistent temporal knowledge graphs, global security intelligence APIs, team workspaces and multi-cloud sync.",
    price: "API credits + team seats",
    cta: { label: "Log in to Intel", href: "https://intel.belluai.com", external: true },
  },
  {
    name: "Bellu Enterprise",
    tag: "Enterprise",
    description: "Air-gapped or VPC deployment, offensive AI stack, custom fine-tuned security models and SLAs.",
    price: "Custom annual contract",
    cta: { label: "Contact us", href: "mailto:b.santhosh@belluai.com" },
  },
];

const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const button = ({ label, href, external, waitlist }) => waitlist
  ? `<button class="button button-dark button-small" type="button" data-waitlist="${esc(waitlist)}">${esc(label)}</button>`
  : href
  ? `<a class="button button-dark button-small" href="${esc(href)}"${external ? ` target="_blank" rel="noopener noreferrer"` : ""}>${esc(label)}</a>`
  : `<button class="button button-soft button-small" type="button" disabled>${esc(label)}</button>`;

const card = (p) => `
  <article class="price-card" data-reveal>
    <span class="price-tag">${esc(p.tag)}</span>
    <h3>${esc(p.name)}</h3>
    <p class="price-desc">${esc(p.description)}</p>
    <p class="price-model">${esc(p.price)}</p>
    ${button(p.cta)}
  </article>`;

export function renderPricing(el) {
  if (!el) return;
  initWaitlist();
  el.innerHTML = PRODUCTS.map(card).join("");
  // Cards are injected after load, so reveal them directly.
  el.querySelectorAll("[data-reveal]").forEach((c) => c.classList.add("is-in"));
}
