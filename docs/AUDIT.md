# Klyntra AI: Phase 1 engineering audit

Date: 29 December 2026. Author: Claude.
Reviewed: `main` at commit `57f32b7` ("Initial commit"). No tests were run because there is no code.

## Summary

The repository holds one file, `README.md`, with a title and a one-sentence description. There is no existing functionality to preserve, extend or duplicate. No other engineer's work is on the remote, which has only the `main` branch.

## Current architecture

None. No source code, dependencies, tests, CI, data model or deployment setup.

## Strengths and weaknesses

**Strengths**
- No technical debt or lock-in.
- The README names a clear area: evaluation, monitoring, testing and protection of AI apps and agents.

**Weaknesses**
- The scope covers several products at once.
- No target user or first use case is defined.
- The repository is public. Anything committed, including strategy, is visible to anyone.
- No `.gitignore`, so API keys or data could be committed by accident.
- No license file. Decide deliberately between open source and all rights reserved.
- No agreed way for several AI assistants to work without colliding.

## Missing components

| Component | Needed for first version |
|---|---|
| Test case format (input, expected facts, forbidden content) | Yes |
| Connector to call the app under test | Yes |
| Rule-based scorers | Yes |
| Judge-model scorer | Yes |
| Human labels to check the judge against | Yes |
| Run results and failure report | Yes |
| Tests and CI for Klyntra itself | Yes |
| CI gate for customers' pull requests | Later |
| Tracing and production monitoring | Later |
| Runtime guardrails | Later |
| Web dashboard, accounts, billing | Later |

## Recommended design

Start with a small Python library and command-line tool. No server, database or web app yet.

```
test cases (JSONL) -> runner -> app under test
                        |
                     scorers (rules, judge)
                        |
              results (JSONL) -> report
```

- Keep scorers and connectors behind small interfaces so they can be replaced.
- Record model name, prompt version and settings with every result.
- Count errors and timeouts separately from failed answers.
- Add a dependency only when a task needs it.

## Security and reliability rules to apply from the start

- Read keys from environment variables. Never log them.
- Use made-up test data until there is a policy for customer data.
- Treat answers from the tested app as hostile input: they may try to manipulate the judge.
- Limit timeouts, retries, concurrency and spend per run.
- Before hosting it: isolate customers' data and block calls to internal network addresses.
- Before adding guardrails: set a latency limit and decide what happens when a check itself fails.

## Differentiation

Tracing, datasets, judge-based evaluations and CI gates are already offered by existing tools, several of them open source. Matching them is not a reason to buy Klyntra.

Candidates to test with potential customers. None is proven, and competitors have not been checked for these specifically.

1. **Measured judge accuracy:** every report shows how often the judge agrees with human reviewers.
2. **Local languages:** testing for Swahili, Sheng and mixed-language customer chats.
3. **One industry:** ready-made test sets for, say, lenders or telecoms (wrong fees, wrong terms, leaked data).

## Roadmap, in priority order

| # | Work | Done when |
|---|---|---|
| 0 | `.gitignore`, license decision, `AGENTS.md` (working rules), CI | A pull request runs checks automatically |
| 1 | Test case format and runner | 20 sample cases run against a fake app |
| 2 | Rule scorers and report | Known good and bad answers are classified as expected in tests |
| 3 | Judge scorer and human labels | Agreement is measured on at least 100 labelled answers |
| 4 | One real user trial | They say which failures mattered and whether they would pay |
| 5 | CI gate | A deliberate regression blocks a merge |
| 6 | Tracing, then guardrails, then dashboard | A trial user asks for it |

Talk to potential users alongside steps 0 to 3, not after them.

## Working rules for several AI engineers

- One task, one branch, one pull request.
- A different assistant reviews; the founder merges.
- State which tests were run and paste the result.
- Protect `main` in GitHub settings.
