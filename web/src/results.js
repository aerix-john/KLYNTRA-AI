// Reads the JSONL file written by `python -m klyntra ... --output run.jsonl`.
const STATUSES = ["pass", "fail", "error"];

export function summarise(results) {
  const summary = { total: results.length, pass: 0, fail: 0, error: 0 };
  for (const result of results) summary[result.status] += 1;
  return summary;
}

export function passRate({ pass, total }) {
  // Rounded down, so a run with any failure never shows 100%.
  return total ? Math.floor((pass / total) * 100) : null;
}

export function parseResults(text) {
  const records = text.split("\n").filter((line) => line.trim()).map((line, index) => {
    try {
      return JSON.parse(line);
    } catch {
      throw new Error(`Line ${index + 1} is not valid JSON.`);
    }
  });
  const run = records[0]?.run;
  if (!run) throw new Error("Not a Klyntra results file: the first line has no run details.");
  const results = records.slice(1);
  const valid = (r) => r && typeof r.id === "string" && STATUSES.includes(r.status) && Array.isArray(r.failures);
  if (!results.every(valid)) throw new Error("The file has a malformed result line.");
  // Counted from the rows, so a cut-off file cannot show the original totals.
  const summary = summarise(results);
  if (run.summary && run.summary.total !== summary.total) {
    throw new Error("The file is incomplete: result count does not match the summary.");
  }
  return { name: run.cases ?? "Imported run", started_at: run.started ?? null, summary, results };
}
