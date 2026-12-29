import { h, header, panel, stat, stats, table, badge, date, barChart } from "./dom.js";
import { parseResults, passRate } from "./results.js";

const percent = (summary) => (passRate(summary) === null ? "n/a" : `${passRate(summary)}%`);
const link = (route, key, text) => h("a", { href: `#/${route}/${encodeURIComponent(key)}` }, text);

const runTable = (runs) => table(["Run", "Date", "Status", "Passed", "Failed", "Errors"],
  runs.map((r) => [link("evaluations", r.id, r.name), date(r.started_at), badge(r.status),
    percent(r.summary), String(r.summary.fail), String(r.summary.error)]));

const resultTable = (results) => table(["Case", "Result", "Question", "Answer", "Reason", "Time"],
  results.map((r) => [r.id, badge(r.status), r.input ?? "", r.output ?? "No answer",
    r.error ?? r.failures.join("; "), `${r.latency_ms} ms`]),
  "No case results for this run.");

const runSummary = (s) => stats(stat("Pass rate", percent(s)), stat("Passed", s.pass), stat("Failed", s.fail), stat("Errors", s.error));

// A change button. Disabled on sample data so nothing appears to be saved.
function action(api, label, work, done) {
  const note = h("span", { class: "muted", role: "status" }, api.live ? "" : "Needs a backend");
  const button = h("button", { class: "primary", type: "button", disabled: !api.live }, label);
  button.addEventListener("click", async () => {
    button.disabled = true;
    note.textContent = "Working…";
    try {
      await work();
      note.textContent = "Done";
      done?.();
    } catch (error) {
      note.textContent = error.message;
    }
    button.disabled = false;
  });
  return h("div", {}, button, " ", note);
}

async function overview(api) {
  const [runs, guardrails] = await Promise.all([api.listRuns(), api.listGuardrails()]);
  const latest = runs.items[0];
  const trend = runs.items.filter((r) => passRate(r.summary) !== null).slice(0, 8).reverse()
    .map((r) => ({ label: date(r.started_at), value: passRate(r.summary) }));
  return [...header("Overview", "How your AI app is doing."),
    stats(stat("Latest pass rate", latest ? percent(latest.summary) : "n/a"),
      stat("Latest failed or errored", latest ? latest.summary.fail + latest.summary.error : "n/a"),
      stat("Active guardrails", guardrails.items.filter((g) => g.enabled).length)),
    barChart("Pass rate by run, %", trend),
    panel("Recent evaluations", runTable(runs.items.slice(0, 5)))];
}

async function evaluations(api, key) {
  if (key) {
    const run = await api.getRun(key);
    return [...header(run.name, `${date(run.started_at)} · ${run.summary.total} cases`),
      runSummary(run.summary), panel(`Case results (showing ${run.results.length} of ${run.summary.total})`, resultTable(run.results))];
  }
  const [runs, datasets, models] = await Promise.all([api.listRuns(), api.listDatasets(), api.listModels()]);
  const select = (items) => h("select", {}, items.map((i) => h("option", { value: i.id }, i.name)));
  const dataset = select(datasets.items);
  const model = select(models.items.filter((m) => m.role === "target"));

  const imported = h("div", { "aria-live": "polite" });
  const file = h("input", { type: "file", accept: ".jsonl" });
  file.addEventListener("change", async () => {
    const chosen = file.files[0];
    if (!chosen) return;
    try {
      if (chosen.size > 10_000_000) throw new Error("The file is larger than 10 MB.");
      const run = parseResults(await chosen.text());
      imported.replaceChildren(h("h2", {}, `${run.name} (your file)`), runSummary(run.summary), resultTable(run.results));
    } catch (error) {
      imported.replaceChildren(h("p", { class: "bad" }, error.message));
    }
  });

  return [...header("Evaluations", "Runs of your test cases."),
    panel("Open a results file", h("p", { class: "muted" },
      "Real results from the Klyntra command line. The file is read in your browser and not uploaded."),
      h("label", {}, "Results file (.jsonl)", file), imported),
    panel("New evaluation", h("form", {}, h("label", {}, "Dataset", dataset), h("label", {}, "Model", model),
      action(api, "Start run", () => api.createRun({ dataset_id: dataset.value, model_id: model.value })))),
    panel("All runs", runTable(runs.items))];
}

async function datasets(api, key) {
  if (key) {
    const set = await api.getDataset(key);
    return [...header(set.name, set.description),
      panel(`Cases shown: ${set.cases.length} of ${set.case_count}`, table(["ID", "Question", "Must include", "Must not include"],
        set.cases.map((c) => [c.id, c.input, c.must_include.join(", "), c.must_not_include.join(", ")])))];
  }
  const list = await api.listDatasets();
  return [...header("Datasets", "Sets of test cases."),
    panel(null, table(["Name", "Description", "Cases", "Updated"],
      list.items.map((d) => [link("datasets", d.id, d.name), d.description, String(d.case_count), date(d.updated_at)])))];
}

async function models(api) {
  const list = await api.listModels();
  return [...header("Models", "Apps under test and judge models. API keys stay on the server."),
    panel(null, table(["Name", "Provider", "Role", "Status"],
      list.items.map((m) => [m.name, m.provider, m.role, badge(m.status)])))];
}

async function observability(api) {
  const [metrics, traces] = await Promise.all([api.getMetrics(), api.listTraces()]);
  const series = (key) => metrics.points.map((p) => ({ label: date(p.date), value: p[key] }));
  return [...header("Observability", "Production traffic over the last 7 days."),
    barChart("Requests per day", series("requests")),
    barChart("Errors per day", series("errors")),
    barChart("95th percentile latency, ms", series("p95_latency_ms")),
    panel("Recent traces", table(["Trace", "Date", "Status", "Latency", "Tokens in / out", "Cost (USD)"],
      traces.items.map((t) => [t.id, date(t.started_at), badge(t.status), `${t.latency_ms} ms`,
        `${t.input_tokens} / ${t.output_tokens}`, t.cost_usd.toFixed(4)])))];
}

async function guardrails(api, _key, refresh) {
  const list = await api.listGuardrails();
  return [...header("Guardrails", "Rules that block or flag live answers."),
    panel(null, table(["Rule", "Type", "Action", "State", "Triggered (7 days)", "Change"],
      list.items.map((g) => [g.name, g.type, g.action, g.enabled ? "On" : "Off", String(g.triggered_7d),
        action(api, g.enabled ? "Turn off" : "Turn on",
          () => api.updateGuardrail(g.id, { enabled: !g.enabled }), refresh)])))];
}

async function settings(api) {
  const current = await api.getSettings();
  const input = (type, value, extra = {}) => h("input", { type, value, ...extra });
  const name = input("text", current.project_name, { maxlength: 100 });
  const threshold = input("number", current.pass_rate_threshold, { min: 0, max: 100 });
  const retention = input("number", current.retention_days, { min: 1, max: 365 });
  const save = () => {
    if (![name, threshold, retention].every((field) => field.checkValidity() && field.value.trim())) {
      throw new Error("Check the values entered.");
    }
    return api.updateSettings({ project_name: name.value.trim(),
      pass_rate_threshold: Number(threshold.value), retention_days: Number(retention.value) });
  };
  return [...header("Settings", "Project settings."),
    panel(null, h("form", { onsubmit: (event) => event.preventDefault() },
      h("label", {}, "Project name", name), h("label", {}, "Pass rate needed (%)", threshold),
      h("label", {}, "Keep data for (days)", retention), action(api, "Save", async () => save())))];
}

export const pages = {
  overview: ["Overview", overview], evaluations: ["Evaluations", evaluations],
  datasets: ["Datasets", datasets], models: ["Models", models],
  observability: ["Observability", observability], guardrails: ["Guardrails", guardrails],
  settings: ["Settings", settings],
};
