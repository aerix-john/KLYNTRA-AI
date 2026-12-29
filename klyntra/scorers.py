"""Rule scorers. A scorer takes (case, output) and returns a list of failure messages.

Rules match words, not meaning: "no fee" does not satisfy or violate "free".
"""

import re


def _normalise(text):
    return " ".join(text.casefold().split())


def contains(text, phrase):
    """True if `phrase` appears as whole words. "50" does not match "500" or "50.75"."""
    wanted = _normalise(phrase)
    pattern = r"(?<!\w)(?<!\d[.,])" + re.escape(wanted) + r"(?!\w)(?![.,]\d)"
    if wanted[-1:].isdigit():
        pattern += r"(?! \d{3}(?!\d))"  # "50" must not match "50 000"
    return re.search(pattern, _normalise(text)) is not None


def required_phrases(case, output):
    return [f"missing: {p}" for p in case.must_include if not contains(output, p)]


def forbidden_phrases(case, output):
    return [f"forbidden: {p}" for p in case.must_not_include if contains(output, p)]


DEFAULT_SCORERS = (required_phrases, forbidden_phrases)
