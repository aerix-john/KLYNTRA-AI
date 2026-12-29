# KLYNTRA-AI
Klyntra AI is an AI reliability infrastructure platform for evaluating, monitoring, testing, and protecting AI applications and autonomous agents through automated evaluations, observability, guardrails, and regression testing.

## What works today
A command-line tool that sends test questions to an app, checks the answers with
word-matching rules and reports failures. Monitoring, guardrails and judge-model
scoring are not built yet. Needs Python 3.11 or newer and nothing else.

```bash
python -m klyntra examples/cases.jsonl --python examples.fake_app:answer --output results/run.jsonl
```

The sample app has three wrong answers on purpose, so this exits with code 1.

To test a web app that accepts `{"input": "..."}` and returns `{"output": "..."}`:

```bash
python -m klyntra my_cases.jsonl --url https://your-app.example/chat --token-env APP_TOKEN
```

Exit codes: `0` all passed, `1` failures, `2` errors or bad setup.

## Test cases
One JSON object per line:

```json
{"id": "late-fee", "input": "What is the late fee?", "must_include": ["KES 50"], "must_not_include": ["free"]}
```

Rules match words, not meaning. A correct answer worded differently can fail, and a
wrong answer containing the right words can pass.
