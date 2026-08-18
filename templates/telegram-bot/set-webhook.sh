#!/usr/bin/env bash
# Register the Dify webhook URL with Telegram Bot API.
# Usage:
#   ./set-webhook.sh <BOT_TOKEN> <PUBLIC_WEBHOOK_URL>
set -euo pipefail

TOKEN="${1:-}"
URL="${2:-}"

if [[ -z "$TOKEN" || -z "$URL" ]]; then
  echo "Usage: $0 <BOT_TOKEN> <PUBLIC_WEBHOOK_URL>"
  exit 1
fi

curl -sS "https://api.telegram.org/bot${TOKEN}/setWebhook" \
  -d "url=${URL}" \
  -d "allowed_updates=[\"message\",\"edited_message\"]" | python3 -m json.tool

echo
echo "Current webhook info:"
curl -sS "https://api.telegram.org/bot${TOKEN}/getWebhookInfo" | python3 -m json.tool
