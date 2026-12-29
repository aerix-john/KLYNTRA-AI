"""Command line: python -m klyntra CASES (--python module:function | --url URL)

Exit codes: 0 all passed, 1 some failed, 2 errors or bad setup.
"""

import argparse
import datetime
import os
import sys

from . import __version__
from .cases import CaseError, load_cases
from .connectors import ConnectorError, http_connector, python_connector
from .report import summarise, text_report, write_jsonl
from .runner import run


def positive_int(value):
    number = int(value)
    if number < 1:
        raise argparse.ArgumentTypeError("must be at least 1")
    return number


def main(argv=None):
    parser = argparse.ArgumentParser(prog="klyntra", description="Test an AI app.")
    parser.add_argument("cases", help="JSONL file of test cases")
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument("--python", metavar="MODULE:FUNCTION")
    target.add_argument("--url")
    parser.add_argument("--token-env", help="environment variable holding the access token")
    parser.add_argument("--timeout", type=float, default=30.0)
    parser.add_argument("--concurrency", type=positive_int, default=4)
    parser.add_argument("--max-cases", type=positive_int, default=500,
                        help="refuse larger files, to limit spend")
    parser.add_argument("--output", help="write detailed results to this JSONL file")
    args = parser.parse_args(argv)

    try:
        cases = load_cases(args.cases)
        if len(cases) > args.max_cases:
            raise CaseError(f"{len(cases)} cases exceeds --max-cases {args.max_cases}")
        if args.url:
            token = None
            if args.token_env:
                token = os.environ.get(args.token_env)
                if not token:
                    raise ConnectorError(f"environment variable {args.token_env} is empty")
            app = http_connector(args.url, token, args.timeout)
        else:
            sys.path.insert(0, os.getcwd())
            app = python_connector(args.python)
    except (CaseError, ConnectorError, OSError, UnicodeError) as error:
        print(f"klyntra: {error}", file=sys.stderr)
        return 2

    started = datetime.datetime.now(datetime.timezone.utc).isoformat()
    results = run(cases, app, args.concurrency)
    print(text_report(results))
    if args.output:
        # The URL is left out because it may contain secrets.
        metadata = {"version": __version__, "started": started,
                    "cases": args.cases, "summary": summarise(results)}
        try:
            write_jsonl(args.output, metadata, results)
        except OSError as error:
            # Exit 2, so a lost report is not mistaken for failed test cases.
            print(f"klyntra: cannot write results: {error}", file=sys.stderr)
            return 2
    counts = summarise(results)
    return 2 if counts["error"] else 1 if counts["fail"] else 0


if __name__ == "__main__":
    sys.exit(main())
