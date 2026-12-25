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
 * app runs, through `src` before that. `state` ({ nav, flags }) is what the app only reads when it starts: the
 * side navigation ("1" open, "0" collapsed) and extra static-api.js options such as "ask=1". A route with another
 * state reloads the frame.
 */
export function createRouteSwitcher(frame) {
  let loaded = false;
  let current = "";
  let frameState = "0|";
  frame.addEventListener("load", () => {
    loaded = true;
  });
  return (page, click, state) => {
    const wanted = `${state?.nav ?? "0"}|${state?.flags ?? ""}`;
    const key = `${page} ${JSON.stringify(click ?? null)} ${wanted}`;
    if (!page || key === current) return;
    current = key;
    if (loaded && wanted === frameState) {
      postToApp(frame, { type: "bellu:navigate", path: page, click });
      return;
    }
    const url = new URL(frame.src, window.location.href);
    url.search = "";
    url.searchParams.set("page", page);
    url.searchParams.set("nav", state?.nav ?? "0");
    for (const [name, value] of new URLSearchParams(state?.flags ?? "")) url.searchParams.set(name, value);
    if (click?.selector) url.searchParams.set("click", click.selector);
    if (click?.text) url.searchParams.set("clickText", click.text);
    if (frameState !== wanted) loaded = false;
    frameState = wanted;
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

/** How long the demo waits after the visitor last clicked, tapped or typed in the app. */
const RESUME_MS = 10000;
const sleep = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

/** The project the hero demo scans, and the finding it fixes (CVE-2026-97044 in that project). */
const DEMO_PROJECT = { path: "/Users/dev/bellu-ai-cyber", name: "bellu-ai-cyber" };
const DEMO_FINDING = "0486439eb6a9a25d20b5cee747a5ab45";

/**
 * The hero demo: a large cursor drives the app through the whole fix loop. It opens Scanners, starts a scan of
 * bellu-ai-cyber and opens its logs while the scan runs, then opens Findings, picks the CVE-2026-97044 finding
 * and clicks Fix. That starts a new session, and the agent's messages and tool runs appear one by one (replayed
 * by public/app/static-api.js). After the agent finishes, the tour starts again.
 * It stops as soon as the visitor clicks, taps or types in the app and starts again 10 seconds after their
 * last interaction. With reduced motion the cursor jumps between targets instead of gliding.
 */
export function startHeroDemo({ container, frame, cursor, hint, layoutWidth }) {
  if (!container || !frame || !cursor) return;
  // With reduced motion the tour still runs: the global reduced-motion CSS removes the cursor's glide,
  // so it jumps from one target to the next instead of sliding.

  const doc = () => frame.contentDocument;
  const q = (selector) => doc()?.querySelector(selector) ?? null;
  const demoState = () => frame.contentWindow?.__belluDemo ?? {};
  const row = () => q(`li[data-row="${DEMO_PROJECT.path}"]`);
  const scanButton = () =>
    [...(row()?.querySelectorAll("button") ?? [])].find((b) => b.textContent?.trim() === "Scan" && !b.disabled) ?? null;
  const logsButton = () => q(`button[aria-label="Logs of ${DEMO_PROJECT.name}"]`);

  // Each step: find the element to click, how long to wait after the click, and optionally a condition to wait
  // for (up to `maxWait` ms). An `optional` step is skipped when its element is not there.
  const steps = [
    { find: () => q('a[data-nav="/security/scanners"]'), pause: 1600 },
    { find: () => (logsButton() ? null : q(`button[aria-label="Show engines of ${DEMO_PROJECT.name}"]`)), optional: true, pause: 900 },
    { find: scanButton, pause: 1400 },
    { find: logsButton, pause: 1200, until: () => !demoState().scanning, maxWait: 15000 },
    { find: () => q('a[data-nav="/security/findings"]'), pause: 1800 },
    { find: () => q(`li[data-finding="${DEMO_FINDING}"]`) ?? q("li[data-finding]"), pause: 2400 },
    { find: () => q('button[data-action="fix"]:not([disabled])'), pause: 1500, until: () => !demoState().streaming, maxWait: 90000 },
    { find: () => null, optional: true, pause: 6000 },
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

  /** A short ring at the cursor tip, so the click shows on small screens too. */
  const tap = () => {
    const ring = document.createElement("span");
    ring.className = "demo-tap";
    ring.style.transform = `translate(${x * container.clientWidth}px, ${y * container.clientHeight}px)`;
    container.append(ring);
    // A timer, not animationend: the ring is hidden (no animation runs) when the visitor takes over.
    window.setTimeout(() => ring.remove(), 700);
  };

  /** True when `node` is laid out and inside the frame's viewport. */
  const onScreen = (node) => {
    const rect = node.getBoundingClientRect();
    const view = frame.contentWindow;
    return !!(rect.width && view && rect.top >= 0 && rect.bottom <= view.innerHeight);
  };

  /** Moves the cursor to the middle of `node`. */
  const moveTo = (node) => {
    const rect = node.getBoundingClientRect();
    const scale = container.clientWidth / layoutWidth;
    x = ((rect.left + Math.min(rect.width / 2, 60)) * scale) / container.clientWidth;
    y = ((rect.top + rect.height / 2) * scale) / container.clientHeight;
    place();
  };

  /** Waits for the step's element: up to 6 s, scrolling it into view when it is off screen. */
  const target = async (step) => {
    for (let tries = 0; tries < 20 && !stopped(); tries += 1) {
      const node = step.find();
      if (node) {
        if (onScreen(node)) return node;
        node.scrollIntoView({ block: "center" });
      } else if (step.optional && tries >= 1) {
        return null;
      }
      await sleep(300);
    }
    return null;
  };

  const stopped = () => !armed || paused || !visible || document.hidden;

  const loop = async () => {
    if (running) return;
    running = true;
    container.classList.add("is-demo");
    for (let index = 0; !stopped(); index = (index + 1) % steps.length) {
      const step = steps[index];
      const node = await target(step);
      if (stopped()) break;
      if (node) {
        moveTo(node);
        await sleep(900);
        if (stopped()) break;
        cursor.classList.add("is-clicking");
        tap();
        node.click();
        await sleep(180);
        cursor.classList.remove("is-clicking");
      }
      if (!node && !step.optional) {
        // The app is not where the tour expects it (still loading, or the visitor moved it): start over.
        index = -1;
        await sleep(600);
        continue;
      }
      await sleep(step.pause);
      if (step.until) {
        const deadline = Date.now() + (step.maxWait ?? 10000);
        while (!stopped() && !step.until() && Date.now() < deadline) await sleep(300);
      }
    }
    container.classList.remove("is-demo");
    running = false;
  };

  const start = () => {
    if (!stopped()) void loop();
  };

  // Hovering does not stop the demo. A click, tap or key press in the app hands it to the visitor, and the
  // demo cursor comes back once they have been idle for RESUME_MS.
  const interact = () => {
    paused = true;
    window.clearTimeout(resumeTimer);
    container.classList.add("is-live");
    resumeTimer = window.setTimeout(() => {
      paused = false;
      container.classList.remove("is-live");
      start();
    }, RESUME_MS);
  };
  // The demo's own clicks are synthetic click events, so pointerdown and keydown only come from the visitor.
  // Capture phase: the app may stop these events before they bubble up to its document.
  const watched = new WeakSet();
  const watch = (target) => {
    if (!target || watched.has(target)) return;
    watched.add(target);
    for (const type of ["pointerdown", "touchstart", "keydown"]) target.addEventListener(type, interact, { capture: true, passive: true });
  };
  watch(container);
  const watchFrame = () => watch(frame.contentDocument);
  watchFrame();
  frame.addEventListener("load", watchFrame);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      start();
    }, { threshold: 0.25 }).observe(container);
  }
  document.addEventListener("visibilitychange", start);

  // The running session stays in view for a while before the tour starts. The frame's load event can fire
  // before this runs, or before the app has rendered, so poll for the app shell instead of relying on it.
  const ready = () => frame.contentDocument?.readyState === "complete" && frame.contentDocument.querySelector("[data-shell]");
  const waitForApp = () => {
    if (!ready()) {
      window.setTimeout(waitForApp, 250);
      return;
    }
    watchFrame();
    window.setTimeout(() => {
      armed = true;
      start();
    }, 5000);
  };
  waitForApp();
}

/**
 * Keeps an embedded app frame cheap. The app has endless decorative animations (loaders, shimmer, spinning
 * cubes) that kept the page's main thread busy even when nothing happened. They are paused, and new ones are
 * paused as the app renders them. While the frame is off screen it is hidden, so it is not painted at all.
 */
export function calmFrame(frame, container = frame) {
  if (!frame) return;
  let visible = true;
  const pauseEndless = () => {
    const doc = frame.contentDocument;
    if (!doc?.getAnimations) return;
    for (const animation of doc.getAnimations()) {
      if (animation.playState === "running" && animation.effect?.getTiming?.().iterations === Infinity) animation.pause();
    }
  };
  const timer = window.setInterval(() => { if (visible && !document.hidden) pauseEndless(); }, 1500);
  frame.addEventListener("load", () => window.setTimeout(pauseEndless, 300));
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      frame.style.visibility = visible ? "" : "hidden";
    }, { rootMargin: "200px 0px" }).observe(container);
  }
  return () => window.clearInterval(timer);
}
