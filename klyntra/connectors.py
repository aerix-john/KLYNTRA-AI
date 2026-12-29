"""Connectors call the app under test: they take an input string and return its answer."""

import importlib
import json
import urllib.error
import urllib.parse
import urllib.request

MAX_RESPONSE_BYTES = 1_000_000
LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1"}


class ConnectorError(RuntimeError):
    """The app could not be called or returned an unusable response."""


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    # Following a redirect could send the access token to another server.
    def redirect_request(self, *args, **kwargs):
        return None


def http_connector(url, token=None, timeout=30.0):
    """POST {"input": ...} to `url` and expect {"output": "..."} back.

    `timeout` applies to each network operation, not to the whole request.
    """
    parts = urllib.parse.urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise ConnectorError("url must start with http:// or https://")
    if token and parts.scheme != "https" and parts.hostname not in LOCAL_HOSTS:
        raise ConnectorError("refusing to send a token over plain http")
    opener = urllib.request.build_opener(_NoRedirect)

    def call(text):
        headers = {"Content-Type": "application/json"}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        request = urllib.request.Request(
            url, json.dumps({"input": text}).encode(), headers, method="POST"
        )
        with opener.open(request, timeout=timeout) as response:
            body = response.read(MAX_RESPONSE_BYTES + 1)
        if len(body) > MAX_RESPONSE_BYTES:
            raise ConnectorError("response too large")
        data = json.loads(body)
        if not isinstance(data, dict) or not isinstance(data.get("output"), str):
            raise ConnectorError("response must be a JSON object with a string 'output'")
        return data["output"]

    return call


def python_connector(spec):
    """Load "module:function". This runs that module's code, so only use your own."""
    module_name, _, function_name = spec.partition(":")
    if not module_name or not function_name:
        raise ConnectorError("expected module:function")
    try:
        function = getattr(importlib.import_module(module_name), function_name)
    except (ImportError, AttributeError) as error:
        raise ConnectorError(f"cannot load {spec}: {error}") from None
    return function
