import "./changelog.js"; // shared header, theme, menu, footer year and reveal

// The Bellu Intel API emails the message through Amazon SES to the Bellu team.
const ENDPOINT = import.meta.env.VITE_CONTACT_URL || "https://intel.belluai.com/api/contact";

const form = document.querySelector("#contact-form");
const statusEl = document.querySelector("#contact-status");
const submit = form.querySelector(".contact-submit");
const label = submit.querySelector("span");

function setStatus(text, kind) {
  statusEl.textContent = text;
  statusEl.dataset.kind = kind || "";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  setStatus("", "");
  const data = Object.fromEntries(new FormData(form).entries());
  for (const key of Object.keys(data)) data[key] = String(data[key]).trim();

  if (!data.firstName || !data.lastName) return setStatus("Enter your first and last name.", "error");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email || "")) return setStatus("Enter a valid business email.", "error");
  if (!data.message) return setStatus("Tell us how you want to use Bellu.", "error");

  submit.disabled = true;
  label.textContent = "Sending…";
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.ok) throw new Error(body.error || "Something went wrong. Please try again.");
    form.reset();
    setStatus("Thanks. We got your message and will reply by email.", "ok");
  } catch (err) {
    const offline = err instanceof TypeError;
    setStatus(offline ? "Could not reach the server. Please email b.santhosh@belluai.com." : err.message, "error");
  } finally {
    submit.disabled = false;
    label.textContent = "Get in touch";
  }
});
