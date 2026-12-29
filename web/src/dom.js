// Small helpers. Text is always added as text nodes, never parsed as HTML,
// because model outputs are untrusted.
export function h(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
    else if (value !== false && value != null) node.setAttribute(name, value === true ? "" : value);
  }
  node.append(...children.flat().filter((child) => child != null && child !== false));
  return node;
}

export const header = (title, lead) => [h("h1", {}, title), h("p", { class: "lead" }, lead)];
export const panel = (title, ...children) => h("section", { class: "panel" }, title && h("h2", {}, title), ...children);
export const stat = (label, value) =>
  h("div", { class: "panel" }, h("div", { class: "stat-label" }, label), h("div", { class: "stat-value" }, String(value)));
export const stats = (...items) => h("div", { class: "stats" }, items);

export function table(columns, rows, empty = "Nothing here yet.") {
  if (!rows.length) return h("p", { class: "muted" }, empty);
  return h("div", { class: "scroll" }, h("table", {},
    h("thead", {}, h("tr", {}, columns.map((c) => h("th", { scope: "col" }, c)))),
    h("tbody", {}, rows.map((row) => h("tr", {}, row.map((cell) =>
      h("td", { class: typeof cell === "string" && cell.length > 40 ? "text" : null }, cell)))))));
}

const TONES = { pass: "good", ok: "good", ready: "good", completed: "good", fail: "bad", error: "bad", failed: "bad" };
export const badge = (status) => h("span", { class: `badge ${TONES[status] ?? "warn"}` }, String(status).replace("_", " "));
export const date = (iso) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "Unknown");

export function barChart(label, points) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "chart");
  svg.setAttribute("viewBox", `0 0 ${points.length * 40} 100`);
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `${label}: ${points.map((p) => `${p.label} ${p.value}`).join(", ")}`);
  const max = Math.max(...points.map((p) => p.value), 1);
  points.forEach((point, index) => {
    const bar = document.createElementNS(NS, "rect");
    const height = (point.value / max) * 98;
    for (const [k, v] of Object.entries({ x: index * 40 + 6, y: 100 - height, width: 28, height, rx: 2 })) bar.setAttribute(k, v);
    const tip = document.createElementNS(NS, "title");
    tip.textContent = `${point.label}: ${point.value}`;
    bar.append(tip);
    svg.append(bar);
  });
  return panel(`${label} (highest ${max})`, points.length
    ? [svg, h("div", { class: "axis" }, h("span", {}, points[0].label), h("span", {}, points.at(-1).label))]
    : h("p", { class: "muted" }, "No data yet."));
}
