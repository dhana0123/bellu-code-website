// Hide the sticky header while scrolling down, show it again on any scroll up.
// While the "Security, in your workflow" card fills the screen the header stays
// hidden in both directions, so the app screen gets the whole viewport.
// It stays visible near the top of the page, while the mobile menu or a nav
// dropdown is open, and while focus is inside the header (keyboard users).
const header = document.querySelector(".site-header");

if (header) {
  const TOP_ZONE = 80;   // always shown within this distance of the top
  const THRESHOLD = 12;  // ignore small scroll jitter so the header doesn't flicker
  let lastY = window.scrollY;
  let ticking = false;
  const workflow = document.querySelector("#security .explorer-card");

  // The workflow card covers the middle of the viewport.
  const inWorkflow = () => {
    if (!workflow) return false;
    const rect = workflow.getBoundingClientRect();
    return rect.top < window.innerHeight * 0.5 && rect.bottom > window.innerHeight * 0.5;
  };

  const keepOpen = () =>
    header.querySelector('.menu-toggle[aria-expanded="true"]') ||
    header.querySelector(".nav-dropdown[open]") ||
    header.contains(document.activeElement) && document.activeElement !== document.body;

  const update = () => {
    ticking = false;
    const y = window.scrollY;
    if (inWorkflow() && !keepOpen()) {
      header.classList.add("is-hidden");
      lastY = y;
      return;
    }
    const delta = y - lastY;
    if (Math.abs(delta) < THRESHOLD) return;
    const hide = delta > 0 && y > TOP_ZONE && !keepOpen();
    header.classList.toggle("is-hidden", hide);
    lastY = y;
  };

  window.addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });

  // Tabbing into the header brings it back.
  header.addEventListener("focusin", () => header.classList.remove("is-hidden"));
}

// Product and Solutions menus. On desktop they open on hover and on click; on touch screens
// and in the mobile menu, on click only. One menu is open at a time, and the page behind an
// open menu is blurred (body.nav-open). Outside click or Escape closes them.
const dropdowns = [...document.querySelectorAll(".nav-dropdown")];
const hoverMode = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 1025px)");
const CLOSE_DELAY = 180; // ms; lets the pointer cross the gap between the menu bar and the menu
// Dark, blurred layer between the page and the header; shown while a menu is open.
const scrim = document.createElement("div");
scrim.className = "nav-scrim";
scrim.setAttribute("aria-hidden", "true");
document.body.append(scrim);
const syncOpen = () => document.body.classList.toggle("nav-open", hoverMode.matches && dropdowns.some((d) => d.open));
const closeAll = (except) => dropdowns.forEach((d) => { if (d !== except) d.removeAttribute("open"); });

dropdowns.forEach((d) => {
  let timer = 0;
  let openedByHover = 0;
  const open = () => { clearTimeout(timer); closeAll(d); if (!d.open) { d.setAttribute("open", ""); openedByHover = Date.now(); } };
  d.addEventListener("toggle", () => { if (d.open) closeAll(d); syncOpen(); });
  d.addEventListener("mouseenter", () => { if (hoverMode.matches) open(); });
  d.addEventListener("mouseleave", () => {
    if (!hoverMode.matches) return;
    clearTimeout(timer);
    timer = setTimeout(() => d.removeAttribute("open"), CLOSE_DELAY);
  });
  // A click right after hover opened the menu keeps it open instead of toggling it shut.
  d.querySelector("summary")?.addEventListener("click", (e) => {
    if (!hoverMode.matches) return;
    e.preventDefault();
    if (d.open && Date.now() - openedByHover > 400) d.removeAttribute("open");
    else open();
  });
  // Following a link closes the menu (same-page anchors would otherwise leave it open).
  d.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => d.removeAttribute("open")));
});
hoverMode.addEventListener?.("change", syncOpen);
document.addEventListener("click", (e) => dropdowns.forEach((d) => { if (!d.contains(e.target)) d.removeAttribute("open"); }));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAll(); });
