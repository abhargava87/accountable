"""A stand-in for Supabase Auth, for the end-to-end tests and for scripts/test-stack.mjs (spec 2.8).

It accepts one test account and refuses every other sign-in. It is a separate process, so the product has no test
switch: the backend checks tokens against this server exactly as it checks them against Supabase. Logout forgets only
the token it was sent. Nothing here reaches the internet, and nothing here is a real password.

Run with: uv run python e2e/fake-supabase.py [port]   (the default port is 8790)
"""

import json
import os
import secrets
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

DEFAULT_PORT = 8790
EXPIRES_IN = 3600
ACCOUNT = {
    "id": "5b0e8f2a-7c1d-4e7a-9a53-2f1c0d9e6a11",
    "email": "sam@team.example",
    "password": "test-only-password",
    "full_name": "Sam Rivera",
}

# The tokens this server has issued and not yet forgotten.
access_tokens: dict[str, str] = {}
refresh_tokens: dict[str, str] = {}


def user_json() -> dict:
    return {
        "id": ACCOUNT["id"],
        "aud": "authenticated",
        "email": ACCOUNT["email"],
        "user_metadata": {"full_name": ACCOUNT["full_name"]},
        "app_metadata": {"provider": "email"},
    }


def issue_tokens() -> dict:
    access = secrets.token_urlsafe(24)
    refresh = secrets.token_urlsafe(24)
    access_tokens[access] = ACCOUNT["id"]
    refresh_tokens[refresh] = ACCOUNT["id"]
    return {
        "access_token": access,
        "token_type": "bearer",
        "expires_in": EXPIRES_IN,
        "refresh_token": refresh,
        "user": user_json(),
    }


class Handler(BaseHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:  # Keep the test output quiet.
        pass

    def cors(self) -> None:
        # The browser calls this server from the frontend's origin, so it answers the way Supabase does.
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "authorization, apikey, content-type, x-client-info")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")

    def reply(self, status: int, body: dict | None = None) -> None:
        payload = b"" if body is None else json.dumps(body).encode()
        self.send_response(status)
        if body is not None:
            self.send_header("Content-Type", "application/json")
        self.cors()
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_OPTIONS(self) -> None:
        # The preflight the browser sends before a cross-origin request with a JSON body.
        self.send_response(204)
        self.cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def bearer(self) -> str | None:
        header = self.headers.get("Authorization", "")
        return header[len("Bearer ") :] if header.startswith("Bearer ") else None

    def body(self) -> dict:
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length) if length else b"{}"
        return json.loads(raw or b"{}")

    def do_GET(self) -> None:
        path = urlparse(self.path).path
        if path == "/health":
            self.reply(200, {"ok": True})
        elif path == "/auth/v1/user":
            token = self.bearer()
            if token in access_tokens:
                self.reply(200, user_json())
            else:
                self.reply(401, {"code": 401, "msg": "invalid JWT: unable to parse or verify signature"})
        else:
            self.reply(404, {"msg": "not found"})

    def do_POST(self) -> None:
        url = urlparse(self.path)
        if url.path == "/auth/v1/token":
            grant = parse_qs(url.query).get("grant_type", [""])[0]
            body = self.body()
            if grant == "password":
                if body.get("email") == ACCOUNT["email"] and body.get("password") == ACCOUNT["password"]:
                    self.reply(200, issue_tokens())
                else:
                    self.reply(400, {"error": "invalid_grant", "error_description": "Invalid login credentials"})
            elif grant == "refresh_token":
                account = refresh_tokens.pop(body.get("refresh_token", ""), None)
                if account:
                    self.reply(200, issue_tokens())
                else:
                    self.reply(400, {"error": "invalid_grant", "error_description": "Invalid Refresh Token"})
            else:
                self.reply(400, {"error": "unsupported_grant_type"})
        elif url.path == "/auth/v1/logout":
            access_tokens.pop(self.bearer() or "", None)
            self.reply(204)
        else:
            self.reply(404, {"msg": "not found"})


def main() -> None:
    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get("FAKE_SUPABASE_PORT", DEFAULT_PORT))
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"Fake Supabase Auth on http://127.0.0.1:{port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
