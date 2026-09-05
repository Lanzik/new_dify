# WeMessenger + Dify — Postman (no plugin, no tunnel)

Use this when you want to test locally **without** the `wemessenger-trigger` plugin or a public HTTPS URL.

Postman sends the same JSON WeMessenger would send. Dify runs the workflow and calls `sendMessage`.

---

## 1. Start Dify

```bash
cd /home/farhad/iais/new_dify/docker
docker compose up -d
```

Open **http://localhost**

---

## 2. Import the echo workflow (not the plugin workflow)

1. Studio → **Create** → **Import DSL**
2. File: `templates/wemessenger-bot/wemessenger-bot.yml`
3. Open **WeMessenger Echo Bot**

---

## 3. Configure workflow ENV

Canvas → **Environment variables** (or app settings):

| Name | Value |
|------|--------|
| `WEMESSENGER_BOT_TOKEN` | your Bot Father token |
| `WEMESSENGER_API_BASE` | `https://api.wemessenger.ir` |
| `WEMESSENGER_WEBHOOK_SECRET` | leave **empty** for Postman |

---

## 4. Copy webhook URL and Publish

1. Click **WeMessenger Webhook** node
2. Copy the **Webhook URL** (looks like `http://localhost/triggers/webhook/xxxxxxxx`)
3. **Publish** the workflow

Do **not** use the plugin **Message Received** node for this path.

---

## 5. Import Postman collection

File:

```
templates/wemessenger-bot/wemessenger-dify.postman_collection.json
```

Collection variables (Edit collection → Variables):

| Variable | Set to |
|----------|--------|
| `dify_webhook_url` | URL from step 4 |
| `bot_token` | same as `WEMESSENGER_BOT_TOKEN` |
| `owner_user_node` | your WeMessenger user UUID (`from.node`) |
| `bot_id` | your bot id from `getMe` (or bot node name) |
| `webhook_secret` | empty |
| `api_base` | `https://api.wemessenger.ir` |

---

## 6. Run requests (in order)

### A. `getMe` (optional)

Checks token + network. Should return bot `id` and `name`.

### B. `Simulate incoming message (Dify webhook)` ← main test

- Method: POST to `{{dify_webhook_url}}`
- Body: UpdateList JSON (already in the request)

Expected HTTP response: `{"ok":true}` (async trigger — accepted, not finished yet).

Then check:

1. Studio → **WeMessenger Echo Bot** → **Logs** / run history  
2. WeMessenger app — you should see **Hello from Postman!** echoed back

### C. `sendMessage (direct)` (optional)

Calls WeMessenger API directly, bypassing Dify. Good to verify token + `owner_user_node`.

### D. `setWebhook` — skip for local Postman

WeMessenger rejects `http://localhost`. You only need this when you have a **public HTTPS** Dify URL and want **real** messages from We (not Postman simulation).

---

## 7. Troubleshooting

| Problem | Fix |
|---------|-----|
| Postman cannot reach `localhost` | Dify running? `docker compose ps` — nginx on port 80 |
| `getMe` timeout / 403 | Wrong token; or host cannot reach `api.wemessenger.ir` |
| Dify returns `ok:true` but no echo | Check workflow logs; `sendMessage` node may have failed (503 = Docker DNS — see `docker-compose.override.yaml` pin) |
| Wrong user gets message | Fix `owner_user_node` in Postman variables |
| Plugin Subscribe HTTPS error | Expected — use this Postman path instead; ignore plugin subscription |

---

## Files in this folder

| File | Purpose |
|------|---------|
| `wemessenger-bot.yml` | Import into Dify |
| `wemessenger-dify.postman_collection.json` | Import into Postman |
| `webhook_sample.json` | Raw JSON body if not using Postman |
| `README.md` | Full reference |
