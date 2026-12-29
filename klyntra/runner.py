"""Run test cases against an app and collect results."""

import time
from concurrent.futures import ThreadPoolExecutor

from .scorers import DEFAULT_SCORERS


def run_case(case, app, scorers=DEFAULT_SCORERS):
    """Return one result. An app that crashes is an "error", not a wrong answer."""
    started = time.monotonic()
    output, failures, error = None, [], None
    try:
        output = app(case.input)
        if not isinstance(output, str):
            raise TypeError("app must return a string")
        for scorer in scorers:
            failures.extend(scorer(case, output))
    except Exception as exc:  # one broken case must not stop the run
        # Only the type and message are kept; request headers are never recorded.
        error = f"{type(exc).__name__}: {exc}"
    status = "error" if error else "fail" if failures else "pass"
    return {
        "id": case.id,
        "status": status,
        "failures": failures,
        "error": error,
        "input": case.input,
        "output": output,
        "latency_ms": round((time.monotonic() - started) * 1000),
    }


def run(cases, app, concurrency=4, scorers=DEFAULT_SCORERS):
    """Run all cases; results come back in the same order as the cases."""
    with ThreadPoolExecutor(max_workers=concurrency) as pool:
        return list(pool.map(lambda case: run_case(case, app, scorers), cases))
