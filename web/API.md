# Klyntra API contract (proposal, v0)

Status: **proposed by the frontend; not yet agreed or implemented.** The backend engineer
should review it and propose changes in a pull request before building.
Change this file and `src/api.js` together.

## Conventions
- Base path `/v1`, JSON only, UTF-8. Timestamps are ISO 8601 UTC.
- Serve the frontend and API from the same origin.
- Lists return `{"items": [...], "next_cursor": string|null}`, newest first. Accept
  `?cursor=` and `?limit=` (default 50, maximum 200). The frontend does not page yet.
- Errors use a fitting HTTP status and `{"error": {"code": string, "message": string}}`.
  Messages are shown to users, so they must not contain secrets or stack traces.

## Authentication and security
The dashboard has **no login screen yet**. Do not expose a live backend publicly until
authentication exists.
- Proposed: a session cookie that is `HttpOnly`, `Secure` and `SameSite=Lax`.
- Every non-GET request carries `X-Klyntra-Request: 1`. Reject requests without it,
  and do not allow cross-origin requests (CSRF protection).
- Scope every record to the signed-in user's project. Return 401 when not signed in,
  404 for another project's records.
- Never return model API keys.
- Auth endpoints (register, sign in, sign out, current user) are still to be designed.

## Types
```
Summary  {total: int, pass: int, fail: int, error: int}   total = pass + fail + error
Run      {id, name, dataset_id, model_id, status: "queued"|"running"|"completed"|"failed",
          started_at: string|null, summary: Summary}
Result   {id, status: "pass"|"fail"|"error", failures: string[], error: string|null,
          input: string, output: string|null, latency_ms: int}
Dataset  {id, name, description, case_count: int, updated_at}
Case     {id, input, must_include: string[], must_not_include: string[]}
Model    {id, name, provider, role: "target"|"judge", status: "ready"|"not_configured"|"error"}
Point    {date: "YYYY-MM-DD", requests: int, errors: int, p95_latency_ms: int}
Trace    {id, started_at, model_id, status: "ok"|"error", latency_ms: int,
          input_tokens: int, output_tokens: int, cost_usd: number}
Guardrail{id, name, type, action: "block"|"flag", enabled: bool, triggered_7d: int}
Settings {project_name: string (1-100), pass_rate_threshold: 0-100, retention_days: 1-365}
```
`Result` and `Case` match the command-line engine's fields.

## Endpoints

| Method and path | Request | Response |
|---|---|---|
| `GET /v1/runs` | | list of Run |
| `GET /v1/runs/{id}` | | Run plus `results: Result[]` |
| `POST /v1/runs` | `{dataset_id, model_id}` | 202, Run with status `queued` |
| `GET /v1/datasets` | | list of Dataset |
| `GET /v1/datasets/{id}` | | Dataset plus `cases: Case[]` |
| `GET /v1/models` | | list of Model |
| `GET /v1/metrics?days=7` | | `{points: Point[]}`, oldest first |
| `GET /v1/traces` | | list of Trace |
| `GET /v1/guardrails` | | list of Guardrail |
| `PATCH /v1/guardrails/{id}` | `{enabled: bool}` | Guardrail |
| `GET /v1/settings` | | Settings |
| `PATCH /v1/settings` | any Settings fields | Settings |

The server must validate every request; browser checks are only a convenience.

## Open questions for the backend
1. Should `GET /v1/runs/{id}` page its results for large datasets?
2. How should the browser learn that a queued run finished: polling or a stream?
3. Who can create datasets and models, and through which endpoints?
