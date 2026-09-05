# WeMessenger Trigger + Postman (local subscription)

Goal: **Workflow + Message Received plugin + Create subscription**, then fire events with **Postman** (no public HTTPS needed for local testing).

Live chats from the WeMessenger app still need a public `TRIGGER_URL` later.

---

## 1. Install plugin 0.0.3

Package:

```
/home/farhad/iais/wemessenger-trigger/wemessenger-trigger-0.0.3.difypkg
```

Studio → **Plugins** → install local package (replace 0.0.2 if already installed).

`FORCE_VERIFYING_SIGNATURE=false` must already be set in `docker/.env`.

---

## 2. New Workflow

1. Studio → **Create** → **Workflow** (not Chatflow)
2. Start: **Plugins** → **WeMessenger Trigger** → **Message Received**
3. Set `chat_type` to **Private** (or leave empty)
4. **Subscribe** / New subscription:
   - Name: e.g. `local-postman`
   - **Bot Token**: Bot Father token
   - API Base: leave empty
5. Verify → Create → **select** that subscription on the node

With plugin **0.0.3**, localhost is allowed:

- Dify endpoint stays like `http://localhost/triggers/plugin/<uuid>`
- Plugin **skips** WeMessenger `setWebhook` (`local_mode`)
- Subscription still works for Postman and Variable Inspector

---

## 3. Reply node (HTTP Request)

ENV: `BOT_TOKEN` = same bot token

URL:

```
https://api.wemessenger.ir/v2/{{#env.BOT_TOKEN#}}/sendMessage
```

JSON body — use `/` picker from **Message Received**:

```json
{
  "to": {
    "category": "<to_category>",
    "node": "<to_node>",
    "session_id": "*"
  },
  "text": { "text": "<text>" },
  "packet_id": "dify-1"
}
```

**Publish** the workflow.

---

## 4. Copy plugin URL

From the subscription / Message Received panel, copy:

```
http://localhost/triggers/plugin/<YOUR_ENDPOINT_ID>
```

Example from an earlier error:

`http://localhost/triggers/plugin/45e9bd3f-e98e-4e7e-9b72-87590340ce04`

---

## 5. Postman

Import:

```
templates/wemessenger-bot/wemessenger-plugin-postman.postman_collection.json
```

| Variable | Value |
|----------|--------|
| `plugin_trigger_url` | URL from step 4 |
| `bot_token` | bot token |
| `owner_user_node` | your user UUID |
| `bot_id` | bot id from `getMe` |
| `webhook_secret` | **empty** (local_mode) |

Run **Simulate message (plugin Message Received)**.

Expect: `{"ok":true}`

Then:

- Variable Inspector (if listening) shows `text`, `to_category`, `to_node`
- Workflow logs run
- WeMessenger may show the reply if `sendMessage` works and you messaged `/start` before

---

## 6. Later: real WeMessenger messages

1. Tunnel → set `TRIGGER_URL=https://...` in `docker/.env`
2. `docker compose up -d`
3. Delete local subscription → create a **new** one (plugin will call `setWebhook`)
4. Send a real DM in We

---

## Offline: mock getMe / sendMessage (no api.wemessenger.ir)

When the real Bot API times out, use the local mock:

```bash
cd /home/farhad/iais/new_dify/templates/wemessenger-bot
pip install flask
python mock_wemessenger_api.py
```

Re-import (or refresh) Postman collection:

`wemessenger-plugin-postman.postman_collection.json`

Use folder **2. Local mock API (offline)**:

| Request | Purpose |
|---------|---------|
| Mock health | server up? |
| Mock getMe | fake bot profile |
| Mock sendMessage | stores message locally |
| Mock setWebhook | accepts localhost |
| Mock list sent messages | see what was “sent” |
| Mock reset | clear memory |

Collection var: `mock_api_base` = `http://127.0.0.1:8765`

Folder **1** still hits Dify only. Folder **3** is live WeMessenger (needs network).

### Optional: Dify HTTP node → mock (full offline workflow)

1. Keep mock running on `0.0.0.0:8765`
2. Restart Dify so `host.docker.internal` from override applies:
   `cd docker && docker compose up -d`
3. In workflow HTTP URL use:
   `http://host.docker.internal:8765/v2/{{#env.BOT_TOKEN#}}/sendMessage`
   Do **not** use `http://localhost:8765` — Dify SSRF blocks it, and inside Docker
   `localhost` is the container, not your mock.
4. `docker/.env` must allowlist the mock host (already set for local mock):
   `SSRF_PROXY_ALLOW_PRIVATE_DOMAINS=...,localhost,host.docker.internal`
   then `docker compose up -d ssrf_proxy`
5. Simulate from Postman → check **Mock list sent messages**

---

## Rebuild package after plugin code changes

```bash
cd /home/farhad/iais
/tmp/dify-plugin-linux-amd64 plugin package ./wemessenger-trigger \
  -o ./wemessenger-trigger/wemessenger-trigger-0.0.3.difypkg
```

Then reinstall the `.difypkg` in Studio.
