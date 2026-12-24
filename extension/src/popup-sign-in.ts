import { button, h } from "./dom";
import { send } from "./messages";

/** Same ways in as the website: Google, or a link by email. */
export function signInView(problem: string | null) {
  const status = h("p", { role: "status" }, problem ?? "");
  const google = async () => {
    status.textContent = (await send({ kind: "google" })) ?? "";
  };
  const email = h("input", { type: "email", name: "email", placeholder: "you@example.com" });
  email.required = true;
  const form = h("form", {}, h("label", {}, "Email", email), h("button", { type: "submit" }, "Email me a sign-in link"));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void sendLink();
  });
  const sendLink = async () => {
    status.textContent = "Sending…";
    const failed = await send({ kind: "email", email: email.value.trim() });
    status.textContent = failed ?? `Check ${email.value.trim()} for your link, and open it in this browser.`;
  };
  return h(
    "section",
    {},
    h("p", {}, "Sign in and Lumiere keeps your list up to date while you watch on Netflix, Prime Video, JioHotstar and Apple TV."),
    button("Continue with Google", () => void google(), { class: "main" }),
    form,
    status,
    h("a", { href: `${SITE_URL}/privacy`, target: "_blank" }, "Privacy policy"),
  );
}
