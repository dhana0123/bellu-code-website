// Waitlist dialog. Any element with data-waitlist="<product>" opens it. The sign-up is emailed
// through the Bellu Intel API (POST /api/waitlist) to the Bellu team.
const ENDPOINT = (import.meta.env.VITE_API_BASE || "https://intel.belluai.com") + "/api/waitlist";

let dialog;
function build() {
  dialog = document.createElement("dialog");
  dialog.className = "waitlist";
  dialog.setAttribute("aria-labelledby", "waitlist-title");
  dialog.innerHTML = `
    <form method="dialog" class="waitlist-form" novalidate>
      <button class="waitlist-close" type="button" aria-label="Close">×</button>
      <p class="tag">Early access</p>
      <h2 id="waitlist-title">Join the <span data-wl-product></span> waitlist</h2>
      <p class="waitlist-lead">Leave your email and we will tell you as soon as it opens.</p>
      <label class="contact-field"><span>Name</span><input name="name" type="text" autocomplete="name" maxlength="120" /></label>
      <label class="contact-field"><span>Email*</span><input name="email" type="email" autocomplete="email" maxlength="254" required /></label>
      <div class="sr-only" aria-hidden="true"><label>Website<input name="website" type="text" tabindex="-1" autocomplete="off" /></label></div>
      <p class="contact-status" role="status" aria-live="polite"></p>
      <button class="button button-dark button-arrow waitlist-submit" type="submit"><span>Join the waitlist</span><span aria-hidden="true">→</span></button>
    </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector("form");
  const status = dialog.querySelector(".contact-status");
  const submit = dialog.querySelector(".waitlist-submit");
  const label = submit.querySelector("span");
  const setStatus = (text, kind) => { status.textContent = text; status.dataset.kind = kind || ""; };

  dialog.querySelector(".waitlist-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); }); // backdrop click
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setStatus("", "");
    const data = Object.fromEntries(new FormData(form).entries());
    for (const k of Object.keys(data)) data[k] = String(data[k]).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email || "")) return setStatus("Enter a valid email.", "error");
    data.product = dialog.dataset.product;
    submit.disabled = true;
    label.textContent = "Sending…";
    try {
      const res = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) throw new Error(body.error || "Something went wrong. Please try again.");
      form.reset();
      setStatus("You are on the list. We will email you when it opens.", "ok");
    } catch (err) {
      setStatus(err instanceof TypeError ? "Could not reach the server. Please email b.santhosh@belluai.com." : err.message, "error");
    } finally {
      submit.disabled = false;
      label.textContent = "Join the waitlist";
    }
  });
}

export function openWaitlist(product) {
  if (!dialog) build();
  dialog.dataset.product = product;
  dialog.querySelector("[data-wl-product]").textContent = product;
  dialog.querySelector(".contact-status").textContent = "";
  dialog.showModal();
  dialog.querySelector("input[name=email]").focus();
}

let wired = false;
export function initWaitlist() {
  if (wired) return;
  wired = true;
  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-waitlist]");
    if (trigger) { e.preventDefault(); openWaitlist(trigger.dataset.waitlist); }
  });
  if (location.hash === "#waitlist") openWaitlist("Bellu Inference");
}
