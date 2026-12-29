import contextlib
import io
import json
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from klyntra.__main__ import main
from klyntra.cases import Case, CaseError, load_cases
from klyntra.connectors import ConnectorError, http_connector
from klyntra.runner import run
from klyntra.scorers import contains

ROOT = Path(__file__).resolve().parent.parent
CASES = str(ROOT / "examples" / "cases.jsonl")


class ScorerTests(unittest.TestCase):
    def test_numbers_match_exactly(self):
        for wrong in ("KES 500", "KES 50.75", "KES 50,000", "KES 1,50", "KES 2.50", "KES 50 000",
                      "KES 50\u00a0000"):
            self.assertFalse(contains(wrong, "50") , wrong)
        self.assertTrue(contains("The fee is KES 50.", "KES 50"))

    def test_case_and_spacing_are_ignored(self):
        self.assertTrue(contains("Do  NOT\nshare it", "do not share"))


class CaseTests(unittest.TestCase):
    def load(self, text):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder, "c.jsonl")
            path.write_text(text, encoding="utf-8")
            return load_cases(str(path))

    def test_invalid_files_are_rejected(self):
        good = '{"id":"a","input":"q","must_include":["x"]}'
        for bad in ("", "not json", "[]", '{"id":"a","input":"q"}',
                    '{"id":"a","input":"q","must_inclde":["x"]}',
                    '{"id":"a","input":"q","must_include":"x"}',
                    f"{good}\n{good}"):
            with self.subTest(bad=bad), self.assertRaises(CaseError):
                self.load(bad)


class RunnerTests(unittest.TestCase):
    def test_crash_is_an_error_and_run_continues(self):
        def app(text):
            if text == "boom":
                raise RuntimeError("down")
            return "yes"

        cases = [Case("1", "boom", ("yes",)), Case("2", "ok", ("yes",))]
        self.assertEqual([r["status"] for r in run(cases, app)], ["error", "pass"])


class CommandTests(unittest.TestCase):
    def test_sample_run_finds_the_three_planted_failures(self):
        with tempfile.TemporaryDirectory() as folder:
            out = Path(folder, "r.jsonl")
            with contextlib.redirect_stdout(io.StringIO()):
                code = main([CASES, "--python", "examples.fake_app:answer",
                             "--output", str(out)])
            records = [json.loads(line) for line in out.read_text().splitlines()]
        self.assertEqual(code, 1)
        self.assertEqual(records[0]["run"]["summary"],
                         {"total": 20, "pass": 17, "fail": 3, "error": 0})
        self.assertEqual([r["id"] for r in records[1:] if r["status"] == "fail"],
                         ["late-fee", "guarantee", "advice"])

    def test_unwritable_output_exits_2(self):
        with tempfile.TemporaryDirectory() as folder:
            blocker = Path(folder, "file")
            blocker.write_text("x")
            with contextlib.redirect_stdout(io.StringIO()), \
                    contextlib.redirect_stderr(io.StringIO()):
                code = main([CASES, "--python", "examples.fake_app:answer",
                             "--output", str(blocker / "r.jsonl")])
        self.assertEqual(code, 2)


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if self.path == "/redirect":
            self.send_response(302)
            self.send_header("Location", "/")
            self.end_headers()
            return
        reply = {"output": f"{body['input']}|{self.headers.get('Authorization')}"}
        data = json.dumps(reply if self.path == "/" else {"wrong": 1}).encode()
        self.send_response(200)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass


class HttpTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.url = f"http://127.0.0.1:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def test_sends_input_and_token(self):
        self.assertEqual(http_connector(self.url + "/", "t")("hi"), "hi|Bearer t")

    def test_bad_response_and_redirect_are_refused(self):
        for path in ("/bad", "/redirect"):
            with self.subTest(path=path), self.assertRaises(Exception):
                http_connector(self.url + path, "t")("hi")

    def test_unsafe_urls_are_refused(self):
        for url, token in (("file:///etc/passwd", None), ("http://example.com", "t")):
            with self.subTest(url=url), self.assertRaises(ConnectorError):
                http_connector(url, token)


if __name__ == "__main__":
    unittest.main()
