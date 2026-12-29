# Klyntra web dashboard

Plain HTML, CSS and JavaScript modules. No dependencies and no build step.

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory web
```
Open http://127.0.0.1:8000. Tests (Node 22): `cd web && npm test`.

## What is real
- **Sample data:** everything shown by default is invented. Changes are disabled.
- **Real:** "Evaluations > Open a results file" reads output from the Klyntra command line.
- **Live mode:** set `apiBaseUrl` in `config.js`. No backend exists yet. See `API.md`.

## Not built yet
Login and registration, project management, creating datasets or models, paging,
and progress updates for running evaluations.
