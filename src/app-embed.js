// The bellu-code-next web app (public/app, static data) embedded in the landing page: frame scaling,
// theme and route messages, wheel pass-through and the hero's demo cursor.

/** Sends a message to an embedded app frame (same origin). */
export function postToApp(frame, message) {
  frame?.contentWindow?.postMessage(message, window.location.origin);
}

/** Keeps a frame laid out at `width` px and scales it to fill its container's width. */
export function fitFrame(container, width) {
  const fit = () => container.style.setProperty("--app-scale", String(container.clientWidth / width));
  fit();
  if ("ResizeObserver" in window) new ResizeObserver(fit).observe(container);
  else window.addEventListener("resize", fit, { passive: true });
}

/**
 * Opens an app route in a frame, then clicks `click` ({ selector, text }) once the page shows: in place once the
 * app runs, through `src` before that.
 */
export function createRouteSwitcher(frame) {
  let loaded = false;
  let current = "";
  frame.addEventListener("load", () => {
    loaded = true;
  });
  return (page, click) => {
    const key = `${page} ${JSON.stringify(click ?? null)}`;
    if (!page || key === current) return;
    current = key;
    if (loaded) {
      postToApp(frame, { type: "bellu:navigate", path: page, click });
      return;
    }
    const url = new URL(frame.src, window.location.href);
    url.searchParams.set("page", page);
    url.searchParams.delete("click");
    url.searchParams.delete("clickText");
    if (click?.selector) url.searchParams.set("click", click.selector);
    if (click?.text) url.searchParams.set("clickText", click.text);
    frame.src = url.pathname + url.search;
  };
}

/** A wheel turn the app could not use scrolls the landing page instead. */
export function forwardWheel(lenis) {
  window.addEventListener("message", (event) => {
    if (event.origin !== window.location.origin || event.data?.type !== "bellu:wheel") return;
    const delta = Number(event.data.deltaY) || 0;
    if (lenis) lenis.scrollTo(lenis.targetScroll + delta);
    else window.scrollBy(0, delta);
  });
}

const sleep = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

/**
 * The hero demo: a large cursor walks through the app (Scanners, BOM, Findings, back to the session) and clicks
 * the real links. It stops as soon as the visitor moves into the app and starts again a few seconds after they
 * leave. Not started when the visitor prefers reduced motion.
 */
export function startHeroDemo({ container, frame, cursor, hint, session, layoutWidth }) {
  if (!container || !frame || !cursor) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    cursor.hidden = true;
    if (hint) hint.hidden = true;
    return;
  }

  const doc = () => frame.contentDocument;
  const q = (selector) => doc()?.querySelector(selector) ?? null;
  const byText = (selector, text) =>
    [...(doc()?.querySelectorAll(selector) ?? [])].find((node) => node.textContent?.trim() === text) ?? null;

  const steps = [
    { find: () => q('a[data-nav="/security/scanners"]'), pause: 2600 },
    { find: () => q('button[aria-label="Show engines of bellu-code-next"]'), pause: 2800 },
    { find: () => q('a[data-nav="/security/bom"]'), pause: 2200 },
    { find: () => byText('[role="tab"]', "AI-BOM"), pause: 2200 },
    { find: () => byText('[role="tab"]', "Cloud-BOM"), pause: 2200 },
    { find: () => q('a[data-nav="/security/findings"]'), pause: 2000 },
    { find: () => q("li[data-finding]"), pause: 3200 },
    { find: () => q(`a[data-nav="/session/${session}"]`), pause: 6000 },
  ];

  let running = false;
  // Set once the session has been on screen for a while; until then nothing starts the tour.
  let armed = false;
  let paused = false;
  let visible = true;
  let resumeTimer;
  let x = 0.5;
  let y = 0.55;

  const place = () => {
    cursor.style.transform = `translate(${x * container.clientWidth}px, ${y * container.clientHeight}px)`;
  };
  place();

  /** Moves the cursor to the middle of `node`; returns false when the node is not on screen. */
  const moveTo = (node) => {
    const rect = node.getBoundingClientRect();
    const view = frame.contentWindow;
    if (!rect.width || !view || rect.bottom < 0 || rect.top > view.innerHeight) return false;
    const scale = container.clientWidth / layoutWidth;
    x = ((rect.left + Math.min(rect.width / 2, 60)) * scale) / container.clientWidth;
    y = ((rect.top + rect.height / 2) * scale) / container.clientHeight;
    place();
    return true;
  };

  const stopped = () => !armed || paused || !visible || document.hidden;

  const loop = async () => {
    if (running) return;
    running = true;
    container.classList.add("is-demo");
    for (let index = 0; !stopped(); index = (index + 1) % steps.length) {
      const step = steps[index];
      const node = step.find();
      if (!node || !moveTo(node)) {
        await sleep(400);
        continue;
      }
      await sleep(900);
      if (stopped()) break;
      cursor.classList.add("is-clicking");
      node.click();
      await sleep(180);
      cursor.classList.remove("is-clicking");
      await sleep(step.pause);
    }
    container.classList.remove("is-demo");
    running = false;
  };

  const start = () => {
    if (!stopped()) void loop();
  };

  container.addEventListener("mouseenter", () => {
    paused = true;
    window.clearTimeout(resumeTimer);
    container.classList.add("is-live");
  });
  container.addEventListener("mouseleave", () => {
    window.clearTimeout(resumeTimer);
    resumeTimer = window.setTimeout(() => {
      paused = false;
      container.classList.remove("is-live");
      start();
    }, 4000);
  });
  // Touch has no hover: a tap hands the app to the visitor.
  container.addEventListener("touchstart", () => {
    paused = true;
    container.classList.add("is-live");
  }, { passive: true });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      start();
    }, { threshold: 0.25 }).observe(container);
  }
  document.addEventListener("visibilitychange", start);

  // The running session stays in view for a while before the tour starts.
  const begin = () => window.setTimeout(() => {
    armed = true;
    start();
  }, 5000);
  if (frame.contentDocument?.readyState === "complete" && frame.contentDocument.querySelector("[data-shell]")) begin();
  else frame.addEventListener("load", begin, { once: true });
}
