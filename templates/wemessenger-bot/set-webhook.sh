#!/usr/bin/env bash
# Register the Dify webhook URL with WeMessenger Bot API.
# Usage:
#   ./set-webhook.sh <BOT_TOKEN> <PUBLIC_WEBHOOK_URL> [SECRET_KEY]
set -euo pipefail

TOKEN="${1:-}"
URL="${2:-}"
SECRET="${3:-}"

if [[ -z "$TOKEN" || -z "$URL" ]]; then
  echo "Usage: $0 <BOT_TOKEN> <PUBLIC_WEBHOOK_URL> [SECRET_KEY]"
  exit 1
fi

API_BASE="${WEMESSENGER_API_BASE:-https://api.wemessenger.ir}"

payload=$(python3 - <<PY
import json
print(json.dumps({
    "url": "$URL",
    "secret_key": "$SECRET",
    "should_send_message_ack_in_updates": False,
    "should_send_live_location_changes_in_updates": False,
}))
PY
)

echo "Registering webhook..."
curl -sS -X POST "${API_BASE}/v2/${TOKEN}/setWebhook" \
  -H "Content-Type: application/json" \
  -d "$payload" | python3 -m json.tool

echo
echo "Bot info:"
curl -sS -X POST "${API_BASE}/v2/${TOKEN}/getMe" \
  -H "Content-Type: application/json" \
  -d '{}' | python3 -m json.tool
