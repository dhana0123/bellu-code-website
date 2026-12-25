// Blur-in text: splits plain-text headings and paragraphs inside reveal blocks
// into words. CSS (.bw) unblurs each word in turn when the block scrolls in.
// Call only when motion is allowed (not under prefers-reduced-motion).
const TEXT_TARGETS = [
  "[data-reveal] h1", "[data-reveal] h2", "[data-reveal] h3",
  ".manifesto p", ".about-intro", ".sources-lead", ".bellu-quote-text",
].join(",");

export function splitBlurText(root = document) {
  root.querySelectorAll(TEXT_TARGETS).forEach((el) => {
    // Only plain text, so links, icons and markup are never touched.
    if (el.dataset.words || el.children.length || !el.textContent.trim()) return;
    const words = el.textContent.trim().split(/\s+/);
    el.textContent = "";
    words.forEach((word, i) => {
      const span = document.createElement("span");
      span.className = "bw";
      span.textContent = word;
      span.style.setProperty("--i", String(Math.min(i, 24)));
      el.append(span);
      if (i < words.length - 1) el.append(" ");
    });
    el.dataset.words = "";
    el.closest("[data-reveal]")?.setAttribute("data-has-words", "");
  });
}
