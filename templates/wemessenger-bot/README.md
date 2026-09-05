# WeMessenger Echo Bot (Dify DSL)

Same flow as `/home/farhad/iais/test_we_bot/echo_bot.py`: whatever text arrives in an `UpdateList` is sent back with `sendMessage`. No AI model.

```
WeMessenger UpdateList
  → Dify trigger-webhook (POST JSON)
  → Parse (extract_text + reply_destination + optional secret_key)
  → POST /v2/{token}/sendMessage
```

## Import

1. Start Dify (`docker compose up` in `docker/` if not running)
2. Studio → **Create** → **Import DSL**
3. Select `templates/wemessenger-bot/wemessenger-bot.yml`
4. Open **WeMessenger Echo Bot**

## Setup

1. Workflow **ENV**:
   - `WEMESSENGER_BOT_TOKEN` — Bot Father token
   - `WEMESSENGER_API_BASE` — default `https://api.wemessenger.ir`
   - `WEMESSENGER_WEBHOOK_SECRET` — leave empty for Postman; set if you use `secret_key` in `setWebhook`

2. Open **WeMessenger Webhook** → copy the webhook URL

3. **Publish** the workflow

4. In WeMessenger, send `/start` to the bot once (required before replies work)

## Postman (local, no tunnel)

Import `wemessenger-dify.postman_collection.json`.

| Variable | What to set |
|----------|-------------|
| `dify_webhook_url` | URL from the WeMessenger Webhook node |
| `bot_token` | same token as Dify ENV |
| `owner_user_node` | your user UUID (`from.node`) |
| `webhook_secret` | empty unless you set ENV secret |

Run **Simulate incoming message (Dify webhook)**. Dify answers `{"ok":true}` immediately (async trigger). Then check:

- Studio → workflow run logs (parse + sendMessage)
- WeMessenger chat — you should see `Hello from Postman!`

Optional: **getMe** and **sendMessage (direct)** hit the Bot API without Dify, same methods as the working Flask bot.

Body file if you prefer a raw request: `webhook_sample.json`.

## Production (real WeMessenger)

WeMessenger only POSTs to **public HTTPS**:

```bash
chmod +x templates/wemessenger-bot/set-webhook.sh
./templates/wemessenger-bot/set-webhook.sh '<BOT_TOKEN>' 'https://YOUR-DIFY-DOMAIN/triggers/webhook/YOUR_ID'
```

Or use Postman **setWebhook** after putting an HTTPS URL in `dify_webhook_url`.

## Plugin path (Workflow + wemessenger-trigger)

Trigger plugins only work on **Workflow** apps, not Chatflow.

1. Install `/home/farhad/iais/wemessenger-trigger` (see that repo README).
2. Create a Workflow → add **WeMessenger Trigger / Message Received**.
3. Subscribe with the bot token (`setWebhook` is done by the plugin).
4. Add HTTP Request `sendMessage` using `text`, `to_category`, `to_node`.

This DSL file is the no-plugin fallback (built-in webhook) for local Postman tests.

## Custom Tool (Swagger / OpenAPI as Tool)

Use **`swagger: "2.yaml`** in Studio → **Tools** → **Create Custom Tool** → paste or upload schema.

Dify flattens GET query parameters (e.g. `form.id`, `form.title`, `form.lock_after`, `form.fields`) into the POST `sendMessage` body automatically.

**Server URL**: `https://api.wemessenger.ir` (or `http://host.docker.internal:8765` with `mock_wemessenger_api.py`).

**`form.fields`**: pass a JSON array string, e.g. `[{"id":"name","text_field":{"placeholder":"Your name"}}]`.

Use the **POST** `sendMessage` tool only (`BotApiService_SendMessage`). Do not use the GET variant — `form.fields` must be sent as JSON body, not query string.

After parser updates, **delete and re-import** the custom tool in Studio (old import may still point at GET).

Restart the API container after parser/custom_tool updates so dotted keys assemble into nested JSON.


| Method | Path | Role in this DSL |
|--------|------|------------------|
| webhook receive | Dify `POST` trigger | same JSON as `echo_bot` `/webhook` |
| `sendMessage` | `/v2/{token}/sendMessage` | HTTP node after echo |
| `getMe` | `/v2/{token}/getMe` | Postman only (health of token) |
| `setWebhook` | `/v2/{token}/setWebhook` | Postman / `set-webhook.sh` |
