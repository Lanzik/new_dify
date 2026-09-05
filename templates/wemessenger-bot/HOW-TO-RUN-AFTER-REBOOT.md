# WeMessenger + Dify — run again after reboot

Paths on this machine:

| Piece | Path |
|-------|------|
| Dify | `/home/farhad/iais/new_dify` |
| WeMessenger trigger plugin | `/home/farhad/iais/wemessenger-trigger` |
| Flask echo bot (optional) | `/home/farhad/iais/test_we_bot` |
| Studio | http://localhost (port 80) |

---

## A. Start Dify (Docker)

```bash
cd /home/farhad/iais/new_dify/docker
docker compose up -d
```

`docker-compose.override.yaml` is loaded automatically (Mailpit + DNS pin for `api.wemessenger.ir`).

Wait until healthy:

```bash
docker compose ps
curl -sS -o /dev/null -w '%{http_code}\n' http://localhost
```

Open Studio: **http://localhost**

If `api.wemessenger.ir` fails inside containers (HTTP 503 on sendMessage), confirm the pin is still in `docker-compose.override.yaml`:

```yaml
extra_hosts:
  - "api.wemessenger.ir:81.12.59.179"
```

on `ssrf_proxy`, `api`, `worker`, `plugin_daemon`. Then:

```bash
docker compose up -d
```

---

## B. Install WeMessenger trigger (recommended: once, permanent)

You do **not** need `python -m main` or a debug key after this.

### 1. Allow unsigned local plugins (self-hosted)

In `docker/.env`:

```
FORCE_VERIFYING_SIGNATURE=false
```

Then:

```bash
cd /home/farhad/iais/new_dify/docker
docker compose up -d plugin_daemon
# if still rejected: docker compose down && docker compose up -d
```

### 2. Package is ready

```
/home/farhad/iais/wemessenger-trigger/wemessenger-trigger-0.0.3.difypkg
```

(Plugin + Postman local flow: see `PLUGIN-POSTMAN.md`. Rebuild with official CLI only — see below.)

(Rebuild after code changes — use the official CLI, not plain `zip`:

```bash
# one-time: download CLI
curl -fL -o /tmp/dify-plugin-linux-amd64 \
  https://github.com/langgenius/dify-plugin-daemon/releases/download/0.6.10/dify-plugin-linux-amd64
chmod +x /tmp/dify-plugin-linux-amd64

cd /home/farhad/iais
/tmp/dify-plugin-linux-amd64 plugin package ./wemessenger-trigger \
  -o ./wemessenger-trigger/wemessenger-trigger-0.0.3.difypkg
```

Do **not** use plain `zip`. That creates directory entries and Dify fails with `read events: is a directory`.)

### 3. Install in Studio (once)

1. Open **http://localhost** → **Plugins**
2. **Install plugin** → **Local package** / drag-drop the `.difypkg`
3. Confirm install

After that, reboot only needs **section A** (`docker compose up -d`). The plugin stays installed inside Dify.

---

## B2. Debug mode (only while developing the plugin)

Use this if you are editing plugin Python and want live reload. Not needed for daily bot use.

Studio → **Plugins** → **bug icon (Debug)** → copy key → put in `wemessenger-trigger/.env` as `REMOTE_INSTALL_KEY` →

```bash
cd /home/farhad/iais/wemessenger-trigger
. .venv/bin/activate
python -m main
```

Leave the terminal open. Key expires / changes after reboot → refresh from Studio.
---

## C. Wire a Workflow bot (once per app)

Trigger plugins work on **Workflow** only, not Chatflow.

1. Studio → **Create** → **Workflow** (or reopen your existing WeMessenger workflow).
2. Start: **Plugins** → **WeMessenger Trigger** → **Message Received**.
3. On that node → **Subscribe** / New subscription:
   - **Bot Token** — Bot Father token
   - **API Base URL** — leave empty (`https://api.wemessenger.ir`)
4. Verify → Create → **select** the subscription on the node.
5. Workflow **Environment Variables**:
   - Name: `BOT_TOKEN` (or whatever your HTTP URL uses)
   - Value: same bot token
6. **HTTP Request** node:
   - Method: `POST`
   - URL: `https://api.wemessenger.ir/v2/{{#env.BOT_TOKEN#}}/sendMessage`  
     (slash after `v2`)
   - Body JSON — insert variables with `/` from **Message Received**:
     - `to_category`, `to_node`, `text`

Example shape (ids come from the picker, not typed by hand):

```json
{
  "to": {
    "category": "{{#<MessageReceivedNodeId>.to_category#}}",
    "node": "{{#<MessageReceivedNodeId>.to_node#}}",
    "session_id": "*"
  },
  "text": { "text": "{{#<MessageReceivedNodeId>.text#}}" },
  "packet_id": "dify-1"
}
```

7. **Publish** the workflow.

### What you do **not** set by hand

| Item | Who sets it |
|------|-------------|
| Webhook URL | Plugin **Subscribe** → WeMessenger `setWebhook` |
| Bot id | Plugin stores from `getMe` |

---

## D. Live messages vs local test

### Live WeMessenger → Dify (required for plugin Subscribe)

WeMessenger `setWebhook` accepts **only HTTPS**, valid hostname (not IP, not `localhost`).

With `TRIGGER_URL=http://localhost`, Subscribe fails with:

`Failed to setWebhook: ... 400 Bad Request`

Fix with a tunnel (example: cloudflared / ngrok):

```bash
# terminal 1 — tunnel to local Dify (port 80)
cloudflared tunnel --url http://localhost:80
# or: ngrok http 80
# copy the https://.... URL it prints
```

```bash
# set in docker/.env
TRIGGER_URL=https://YOUR-TUNNEL-HOST

cd /home/farhad/iais/new_dify/docker
docker compose up -d
```

Then in Studio: create subscription again (plugin will call `setWebhook` with that HTTPS URL).

Without a public HTTPS URL, use Postman + built-in webhook DSL instead (below). Do not expect plugin Subscribe to succeed on localhost.

### Local without public URL (Postman)

```bash
# Import DSL once
# Studio → Import DSL → templates/wemessenger-bot/wemessenger-bot.yml
```

Postman: `wemessenger-dify.postman_collection.json` → **Simulate incoming message**.

Details: `templates/wemessenger-bot/README.md`.

---

## E. Optional: Flask echo bot

Independent of Dify/plugin:

```bash
cd /home/farhad/iais/test_we_bot
# use your usual venv / BOT_TOKEN / setWebhook to this machine's public URL
python echo_bot.py
```

---

## F. After reboot — short checklist

```text
[ ] cd new_dify/docker && docker compose up -d
[ ] Open http://localhost — Studio loads
[ ] If plugin was installed as .difypkg: done (no python -m main)
[ ] If still using debug mode: refresh Debug key + python -m main
[ ] Workflow: subscription selected + BOT_TOKEN env + Publish
[ ] If Subscribe fails with Connection refused to api.wemessenger.ir:
      fix host network / VPN / DNS (see G)
[ ] If live messages never arrive: need public HTTPS TRIGGER_URL + re-Subscribe
```

---

## G. Common errors

| Symptom | Fix |
|---------|-----|
| `handshake failed, invalid key` | Fresh Debug key from Studio → update `.env` → restart `python -m main` |
| `Installed trigger provider` then `Connection refused` / timeout on `api.wemessenger.ir` | Host cannot reach WeMessenger API (VPN, firewall, DNS). Subscribe runs **on your laptop**, not inside Docker. Test: `curl -v --connect-timeout 10 -X POST https://api.wemessenger.ir/v2/ping/getMe -d '{}'` |
| HTTP Request 503 to WeMessenger | Docker DNS — keep `extra_hosts` pin; recreate containers |
| Variable Inspector stuck on “Listening…” | No webhook hit: localhost endpoint, wrong chat_type filter, or not Published |
| `YOUR_NODE_ID` invalid variable | Use `/` picker on Message Received outputs; never type `YOUR_NODE_ID` |
| Provider not found | Provider identity must be `wemessenger-trigger` (hyphen); restart plugin |

---

## H. Rotate token if it leaked

If a bot token appeared in logs/terminals, revoke/regenerate it in Bot Father, then update:

1. Plugin subscription (re-create Subscribe)
2. Workflow env `BOT_TOKEN`
3. Any Postman / Flask `.env`
