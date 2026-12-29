// The only place that talks to the backend. Pages never call fetch themselves.
import { mock } from "./mock.js";

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.status = status;
  }
}

const id = encodeURIComponent;
const copy = (value) => structuredClone(value);

function mockClient() {
  const find = (list, key) => {
    const item = list.find((entry) => entry.id === key);
    if (!item) throw new ApiError("Not found", 404);
    return copy(item);
  };
  const list = async (items) => ({ items: copy(items), next_cursor: null });
  const readOnly = async () => {
    throw new ApiError("Sample data is read-only. Connect a backend to make changes.");
  };
  return {
    live: false,
    listRuns: () => list(mock.runs),
    // Only the newest sample run has case-by-case results.
    getRun: async (key) => ({ ...find(mock.runs, key), results: key === "run_5" ? copy(mock.results) : [] }),
    createRun: readOnly,
    listDatasets: () => list(mock.datasets),
    getDataset: async (key) => ({ ...find(mock.datasets, key), cases: copy(mock.cases[key] ?? []) }),
    listModels: () => list(mock.models),
    getMetrics: async () => ({ points: copy(mock.metrics) }),
    listTraces: () => list(mock.traces),
    listGuardrails: () => list(mock.guardrails),
    updateGuardrail: readOnly,
    getSettings: async () => copy(mock.settings),
    updateSettings: readOnly,
  };
}

function httpClient(baseUrl, fetcher) {
  async function request(path, method = "GET", body) {
    const headers = { Accept: "application/json" };
    if (method !== "GET") {
      headers["Content-Type"] = "application/json";
      headers["X-Klyntra-Request"] = "1"; // CSRF protection, see API.md
    }
    let response;
    try {
      response = await fetcher(baseUrl + path, {
        method, headers, credentials: "same-origin",
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError("Cannot reach the backend.");
    }
    let data = null;
    try {
      data = await response.json();
    } catch {
      if (response.ok) throw new ApiError("The backend did not return JSON.", response.status);
    }
    if (!response.ok) {
      throw new ApiError(data?.error?.message ?? `Request failed (${response.status})`, response.status);
    }
    return data;
  }
  // No fallback to sample data: a broken backend must look broken.
  return {
    live: true,
    listRuns: () => request("/runs"),
    getRun: (key) => request(`/runs/${id(key)}`),
    createRun: (body) => request("/runs", "POST", body),
    listDatasets: () => request("/datasets"),
    getDataset: (key) => request(`/datasets/${id(key)}`),
    listModels: () => request("/models"),
    getMetrics: () => request("/metrics?days=7"),
    listTraces: () => request("/traces"),
    listGuardrails: () => request("/guardrails"),
    updateGuardrail: (key, body) => request(`/guardrails/${id(key)}`, "PATCH", body),
    getSettings: () => request("/settings"),
    updateSettings: (body) => request("/settings", "PATCH", body),
  };
}

export function createApi({ apiBaseUrl = "" } = {}, fetcher = (...args) => fetch(...args)) {
  return apiBaseUrl ? httpClient(apiBaseUrl.replace(/\/+$/, ""), fetcher) : mockClient();
}
