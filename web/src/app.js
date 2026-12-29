import { createApi } from "./api.js";
import { h } from "./dom.js";
import { pages } from "./pages.js";

const api = createApi(window.KLYNTRA_CONFIG);
const main = document.getElementById("main");
const nav = document.getElementById("nav");

if (!api.live) {
  const banner = document.getElementById("banner");
  banner.textContent = "Sample data. No backend is connected and nothing is saved.";
  banner.hidden = false;
}
nav.append(...Object.entries(pages).map(([route, [label]]) => h("a", { href: `#/${route}` }, label)));

let latest = 0;
async function render() {
  const current = ++latest;
  const [, route = "overview", rawKey] = location.hash.split("/");
  const name = Object.hasOwn(pages, route) ? route : "overview";
  const [label, page] = pages[name];
  document.title = `${label} · Klyntra AI`;
  for (const link of nav.children) {
    if (link.hash === `#/${name}`) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  main.replaceChildren(h("p", { class: "muted", role: "status" }, "Loading…"));
  let content;
  try {
    content = await page(api, rawKey && decodeURIComponent(rawKey), render);
  } catch (error) {
    content = [h("h1", {}, "Could not load this page"), h("p", { class: "bad" }, error.message),
      h("button", { type: "button", onclick: render }, "Try again")];
  }
  if (current === latest) main.replaceChildren(...content); // ignore slow, outdated loads
}

window.addEventListener("hashchange", (event) => {
  if (location.hash === "#main") { history.replaceState(null, "", event.oldURL); main.focus(); return; }
  render();
});
render();
