// Shared light/dark toggle. Without a saved choice the theme follows the system. The choice is saved in localStorage and applied
// before first paint by a small inline script at the top of each page's <body>.
const KEY = "bellu-theme";
// Theme key of the embedded bellu-code-next app; it reads it before its first paint.
const APP_KEY = "bellucode-color-scheme";
const appFrames = () => document.querySelectorAll("iframe.app-live, iframe.explorer-app");
const meta = document.querySelector('meta[name="theme-color"]');
const lightColor = meta ? meta.content : "";

const read = () => {
  try { return localStorage.getItem(KEY); } catch { return null; }
};
const save = (dark) => {
  try { localStorage.setItem(KEY, dark ? "dark" : "light"); } catch { /* storage blocked */ }
};

const apply = (dark) => {
  document.body.classList.toggle("dark-theme", dark);
  const label = dark ? "Switch to light theme" : "Switch to dark theme";
  document.querySelectorAll(".theme-toggle").forEach((button) => {
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-pressed", String(dark));
    button.title = label;
  });
  if (meta) meta.content = dark ? "#0b0b0b" : lightColor;
  // The embedded app frames (public/app) follow the page theme right away.
  try { localStorage.setItem(APP_KEY, dark ? "dark" : "light"); } catch { /* storage blocked */ }
  appFrames().forEach((frame) => frame.contentWindow?.postMessage({ type: "bellu:theme", dark }, window.location.origin));
};
// A frame that finishes loading gets the current theme too.
appFrames().forEach((frame) => {
  frame.addEventListener("load", () => apply(document.body.classList.contains("dark-theme")));
});

const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
// No saved choice: follow the system setting, and follow it live while the page is open.
apply(read() ? read() === "dark" : systemDark.matches);
systemDark.addEventListener("change", (event) => {
  if (!read()) apply(event.matches);
});

document.querySelectorAll(".theme-toggle").forEach((button) => {
  button.addEventListener("click", () => {
    const dark = !document.body.classList.contains("dark-theme");
    apply(dark);
    save(dark);
  });
});

// Keep other open tabs in sync.
window.addEventListener("storage", (event) => {
  if (event.key === KEY) apply(event.newValue === "dark");
});
