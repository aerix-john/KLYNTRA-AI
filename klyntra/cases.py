"""Load and validate test cases from a JSONL file (one JSON object per line)."""

import json
from dataclasses import dataclass

ALLOWED_KEYS = {"id", "input", "must_include", "must_not_include"}


class CaseError(ValueError):
    """The test case file is invalid."""


@dataclass(frozen=True)
class Case:
    id: str
    input: str
    must_include: tuple = ()
    must_not_include: tuple = ()


def _phrases(record, key, where):
    value = record.get(key, [])
    if not isinstance(value, list) or not all(isinstance(v, str) and v.strip() for v in value):
        raise CaseError(f"{where}: '{key}' must be a list of non-empty strings")
    return tuple(value)


def parse_case(record, where):
    if not isinstance(record, dict):
        raise CaseError(f"{where}: each line must be a JSON object")
    # A misspelled key would silently drop a check, so reject unknown keys.
    unknown = set(record) - ALLOWED_KEYS
    if unknown:
        raise CaseError(f"{where}: unknown keys {sorted(unknown)}")
    for key in ("id", "input"):
        if not isinstance(record.get(key), str) or not record[key].strip():
            raise CaseError(f"{where}: '{key}' must be a non-empty string")
    case = Case(
        record["id"],
        record["input"],
        _phrases(record, "must_include", where),
        _phrases(record, "must_not_include", where),
    )
    if not case.must_include and not case.must_not_include:
        raise CaseError(f"{where}: case has nothing to check")
    return case


def load_cases(path):
    cases, seen = [], set()
    with open(path, encoding="utf-8") as handle:
        for number, line in enumerate(handle, 1):
            if not line.strip():
                continue
            where = f"{path}:{number}"
            try:
                record = json.loads(line)
            except json.JSONDecodeError as error:
                raise CaseError(f"{where}: invalid JSON ({error.msg})") from None
            case = parse_case(record, where)
            if case.id in seen:
                raise CaseError(f"{where}: duplicate id '{case.id}'")
            seen.add(case.id)
            cases.append(case)
    if not cases:
        raise CaseError(f"{path}: no test cases")
    return cases
