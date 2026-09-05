#!/usr/bin/env python3
"""
Local Telegram → Dify bridge (no public webhook / tunnel needed).

Polls Telegram with getUpdates and POSTs each update to your local Dify webhook.

Usage:
  export TELEGRAM_BOT_TOKEN='123456:ABC...'
  export DIFY_WEBHOOK_URL='http://localhost/triggers/webhook/YOUR_ID'
  python3 local-poll.py

Optional:
  POLL_TIMEOUT=0          # Telegram long-poll seconds (0 = short poll, safest locally)
  POLL_SLEEP=1            # sleep between short polls
  FORCE_IPV4=1            # default on; avoids broken IPv6 paths
"""

from __future__ import annotations

import json
import os
import socket
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

# TELEGRAM_BOT_TOKEN = '8899304515:AAHxh1Z_FDYNOo3giuBF6ZZbvQFzWmWBqdI'
WE_BOT_TOKEN = 'gSHoEoTxg1lkMDIcmBPwKuO_1wymvl-kCqE0eHTQaola8HacfxclKzh43azkURIF'
TELEGRAM_BOT_TOKEN = WE_BOT_TOKEN
DIFY_WEBHOOK_URL='http://localhost/triggers/webhook/9MUMuy-rCtjJMN-_aFQqWI7F'

def import_sys_var() -> None:
    os.environ["TELEGRAM_BOT_TOKEN"] = TELEGRAM_BOT_TOKEN
    os.environ["DIFY_WEBHOOK_URL"] = DIFY_WEBHOOK_URL

def env(name: str, default: str | None = None) -> str:
    value = os.environ.get(name, default)
    if not value:
        print(f"Missing required env: {name}", file=sys.stderr)
        sys.exit(1)
    return value


def force_ipv4() -> None:
    """Prefer IPv4. Many local networks resolve Telegram IPv6 but cannot connect."""
    if os.environ.get("FORCE_IPV4", "1") not in {"1", "true", "TRUE", "yes", "YES"}:
        return
    original = socket.getaddrinfo

    def ipv4_only(host, port, family=0, type=0, proto=0, flags=0):  # noqa: A002
        return original(host, port, socket.AF_INET, type, proto, flags)

    socket.getaddrinfo = ipv4_only  # type: ignore[method-assign]


def tg_api(token: str, method: str, params: dict | None = None, timeout: float = 30) -> dict:
    query = urllib.parse.urlencode(params or {})
    url = f"https://api.telegram.org/bot{token}/{method}"
    if query:
        url = f"{url}?{query}"
    req = urllib.request.Request(url, headers={"Connection": "close", "User-Agent": "dify-local-poll/1.1"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def post_json(url: str, payload: dict) -> tuple[int, str]:
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json", "Connection": "close"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return resp.status, resp.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        return exc.code, body


def main() -> None:
    force_ipv4()
    import_sys_var()
    token = env("TELEGRAM_BOT_TOKEN")
    webhook_url = env("DIFY_WEBHOOK_URL")
    # Short poll by default — long polling often gets reset by ISP/proxy/firewall.
    poll_timeout = int(os.environ.get("POLL_TIMEOUT", "0"))
    poll_sleep = float(os.environ.get("POLL_SLEEP", "1"))

    print("Checking Telegram API (getMe)...")
    try:
        me = tg_api(token, "getMe", timeout=20)
        if not me.get("ok"):
            print(f"getMe failed: {me}", file=sys.stderr)
            sys.exit(1)
        username = me["result"].get("username")
        print(f"Bot OK: @{username}")
    except Exception as exc:  # noqa: BLE001
        print(f"Cannot reach api.telegram.org: {exc}", file=sys.stderr)
        print(
            "Tips: check internet/VPN/proxy. If you use a proxy:\n"
            "  export HTTPS_PROXY=http://127.0.0.1:7890\n"
            "  export HTTP_PROXY=http://127.0.0.1:7890",
            file=sys.stderr,
        )
        sys.exit(1)

    print("Deleting Telegram webhook (needed for getUpdates)...")
    deleted = tg_api(token, "deleteWebhook", {"drop_pending_updates": "false"}, timeout=20)
    print("deleteWebhook:", deleted)

    offset = 0
    print(f"Polling Telegram (timeout={poll_timeout}s) → {webhook_url}")
    print("Press Ctrl+C to stop.\n")

    failures = 0
    while True:
        try:
            # HTTP timeout must exceed Telegram poll timeout.
            http_timeout = max(20.0, poll_timeout + 10)
            result = tg_api(
                token,
                "getUpdates",
                {
                    "timeout": str(poll_timeout),
                    "offset": str(offset),
                    "allowed_updates": json.dumps(["message", "edited_message"]),
                },
                timeout=http_timeout,
            )
            failures = 0
        except Exception as exc:  # noqa: BLE001
            failures += 1
            wait = min(10, 1 + failures)
            print(f"getUpdates error ({failures}): {exc}", file=sys.stderr)
            time.sleep(wait)
            continue

        if not result.get("ok"):
            print(f"Telegram error: {result}", file=sys.stderr)
            time.sleep(2)
            continue

        updates = result.get("result", [])
        if not updates and poll_timeout <= 0:
            time.sleep(poll_sleep)

        for update in updates:
            update_id = update["update_id"]
            offset = update_id + 1
            msg = update.get("message") or update.get("edited_message") or {}
            text = msg.get("text") or ""
            print(f"→ update {update_id}: {text!r}")

            try:
                status, body = post_json(webhook_url, update)
            except Exception as exc:  # noqa: BLE001
                print(f"  Dify POST failed: {exc}", file=sys.stderr)
                continue

            print(f"  Dify HTTP {status}: {body[:200]}")
            if status >= 400:
                print("  Warning: Dify rejected the update", file=sys.stderr)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nStopped.")
