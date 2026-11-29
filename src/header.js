// Hide the sticky header while scrolling down, show it again on any scroll up.
// It stays visible near the top of the page, while the mobile menu or a nav
// dropdown is open, and while focus is inside the header (keyboard users).
const header = document.querySelector(".site-header");

if (header) {
  const TOP_ZONE = 80;   // always shown within this distance of the top
  const THRESHOLD = 12;  // ignore small scroll jitter so the header doesn't flicker
  let lastY = window.scrollY;
  let ticking = false;

  const keepOpen = () =>
    header.querySelector('.menu-toggle[aria-expanded="true"]') ||
    header.querySelector(".nav-dropdown[open]") ||
    header.contains(document.activeElement) && document.activeElement !== document.body;

  const update = () => {
    ticking = false;
    const y = window.scrollY;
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
