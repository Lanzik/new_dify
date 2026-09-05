#!/usr/bin/env python3
"""Local mock of WeMessenger Bot API for offline Postman / Dify testing.

Does not call api.wemessenger.ir. Run:

  pip install flask
  python mock_wemessenger_api.py

Then point Postman {{mock_api_base}} to http://127.0.0.1:8765

Optional — Dify HTTP Request node offline:
  Workflow ENV WEMESSENGER_API_BASE or URL host =
  http://host.docker.internal:8765
  (Linux: ensure docker-compose.override has host.docker.internal:host-gateway)
"""

from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone

from flask import Flask, jsonify, request

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("mock_wemessenger")

app = Flask(__name__)

# In-memory state for this process
_STATE: dict = {
    "webhook_url": "",
    "secret_key": "",
    "messages": [],
}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


@app.get("/")
def index():
    return jsonify(
        {
            "service": "mock-wemessenger-bot-api",
            "hint": "POST /v2/{token}/getMe | sendMessage | setWebhook | getWebhookInfo",
            "sent_messages": len(_STATE["messages"]),
            "webhook_url": _STATE["webhook_url"],
        }
    )


@app.get("/_mock/messages")
def list_messages():
    """Inspect messages accepted by sendMessage (for Postman checks)."""
    return jsonify({"ok": True, "messages": _STATE["messages"]})


@app.post("/_mock/reset")
def reset():
    _STATE["webhook_url"] = ""
    _STATE["secret_key"] = ""
    _STATE["messages"] = []
    return jsonify({"ok": True})


@app.post("/v2/<token>/getAuthToken")
def get_auth_token(token: str):
    logger.info("getAuthToken token=%s...", token[:8] if token else "")
    return jsonify({"jwt_token": "mock-jwt-token", "mock": True})


@app.post("/v1/upload")
def upload_file():
    auth = request.headers.get("Authorization") or ""
    if auth != "Bearer mock-jwt-token":
        return jsonify({"ok": False, "error": "invalid auth"}), 401

    uploaded = request.files.get("file")
    file_type = request.form.get("type") or "image"
    if uploaded is None:
        return jsonify({"ok": False, "error": "file is required"}), 400

    content = uploaded.read()
    entry = {
        "uuid": str(uuid.uuid4()),
        "size": str(len(content)),
        "type": file_type,
        "name": uploaded.filename or "upload.bin",
        "mock": True,
    }
    logger.info("upload -> %s bytes type=%s", entry["size"], file_type)
    return jsonify({"file": entry, "mock": True})


@app.post("/v2/<token>/getMe")
def get_me(token: str):
    logger.info("getMe token=%s...", token[:8] if token else "")
    return jsonify(
        {
            "id": "mock_bot_id",
            "name": "Mock WeMessenger Bot",
            "username": "mock_bot",
            "token_hint": (token[:8] + "...") if token else "",
        }
    )


@app.post("/v2/<token>/sendMessage")
def send_message(token: str):
    body = request.get_json(force=True, silent=True) or {}
    entry = {
        "id": str(uuid.uuid4()),
        "received_at": _now(),
        "token_hint": (token[:8] + "...") if token else "",
        "to": body.get("to"),
        "text": body.get("text"),
        "packet_id": body.get("packet_id"),
        "raw": body,
    }
    _STATE["messages"].append(entry)
    logger.info("sendMessage -> %s text=%s", entry["to"], entry.get("text"))
    return jsonify(
        {
            "ok": True,
            "id": entry["id"],
            "packet_id": entry["packet_id"],
            "mock": True,
        }
    )


@app.post("/v2/<token>/setWebhook")
def set_webhook(token: str):
    body = request.get_json(force=True, silent=True) or {}
    url = body.get("url") or ""
    secret = body.get("secret_key") or ""
    # Accept any URL including http://localhost (unlike real WeMessenger).
    _STATE["webhook_url"] = url
    _STATE["secret_key"] = secret
    logger.info("setWebhook url=%s", url)
    return jsonify(
        {
            "ok": True,
            "url": url,
            "secret_key_set": bool(secret),
            "mock": True,
            "note": "Mock accepts http/localhost; real API requires public HTTPS.",
        }
    )


@app.post("/v2/<token>/getWebhookInfo")
def get_webhook_info(token: str):
    return jsonify(
        {
            "url": _STATE["webhook_url"],
            "secret_key_set": bool(_STATE["secret_key"]),
            "mock": True,
        }
    )


@app.post("/v2/<token>/<path:method>")
def fallback(token: str, method: str):
    body = request.get_json(force=True, silent=True) or {}
    logger.info("fallback method=%s body_keys=%s", method, list(body.keys()))
    return jsonify(
        {
            "ok": True,
            "mock": True,
            "method": method,
            "message": f"Unhandled method stubbed: {method}",
            "echo": body,
        }
    )


if __name__ == "__main__":
    port = int(__import__("os").environ.get("MOCK_PORT", "8765"))
    print(f"Mock WeMessenger API on http://127.0.0.1:{port}", flush=True)
    print("  POST /v2/{{token}}/getMe", flush=True)
    print("  POST /v2/{{token}}/getAuthToken", flush=True)
    print("  POST /v1/upload", flush=True)
    print("  POST /v2/{{token}}/sendMessage", flush=True)
    print("  POST /v2/{{token}}/setWebhook", flush=True)
    print("  GET  /_mock/messages", flush=True)
    app.run(host="0.0.0.0", port=port, debug=False)
