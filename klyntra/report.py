"""Turn results into a summary, a text report and a JSONL file."""

import json
import os


def summarise(results):
    counts = {"total": len(results), "pass": 0, "fail": 0, "error": 0}
    for result in results:
        counts[result["status"]] += 1
    return counts


def text_report(results):
    counts = summarise(results)
    lines = [
        f"{counts['pass']}/{counts['total']} passed, "
        f"{counts['fail']} failed, {counts['error']} errors"
    ]
    for result in results:
        if result["status"] == "pass":
            continue
        reasons = result["error"] or "; ".join(result["failures"])
        # repr() stops text from the tested app injecting terminal control codes.
        lines.append(f"  {result['status'].upper():5} {result['id']!r}: {reasons!r}")
    return "\n".join(lines)


def write_jsonl(path, metadata, results):
    """First line describes the run; each later line is one result."""
    folder = os.path.dirname(path)
    if folder:
        os.makedirs(folder, exist_ok=True)
    with open(path, "w", encoding="utf-8") as handle:
        for record in [{"run": metadata}, *results]:
            handle.write(json.dumps(record) + "\n")
