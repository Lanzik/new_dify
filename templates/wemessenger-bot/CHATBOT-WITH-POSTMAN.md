# WeMessenger chatbot + Postman (send and receive)

Use your existing **Workflow** with **Message Received**. Chatflow cannot use this plugin.

Because `api.wemessenger.ir` times out on this machine, **receive** goes to Dify and **send** goes to the local mock.

```
Postman  --receive-->  Dify Message Received  -->  HTTP sendMessage  --send-->  mock :8765
                         (Logs / End outputs)                         (Mock list messages)
```

---

## A. Keep the mock running

```bash
cd /home/farhad/iais/new_dify/templates/wemessenger-bot
python mock_wemessenger_api.py
```

Must stay up on `http://127.0.0.1:8765`.

If Dify was started before `host.docker.internal` was added:

```bash
cd /home/farhad/iais/new_dify/docker
docker compose up -d
```

---

## B. Build the chatbot on the canvas

You already have **Message Received**. Prefer the **Send Message tool** (see `SEND-MESSAGE-TOOL.md`), or keep an HTTP Request node:

```
[Message Received] --> [WeMessenger: Send Message] --> [End]
# or
[Message Received] --> [HTTP Request: sendMessage] --> [End]
```

### 1. Environment variables

| Name | Value |
|------|--------|
| `BOT_TOKEN` | any string is fine for mock (same as Postman `bot_token`) |

### 2. HTTP Request (bot **sends** reply)

- Method: `POST`
- URL (offline mock — use this while live API times out):

```
http://host.docker.internal:8765/v2/{{#env.BOT_TOKEN#}}/sendMessage
```

Do **not** use `http://localhost:8765` — SSRF blocks it, and Docker `localhost` is not your host mock.

- Body type: **JSON**. Put the cursor in each empty string and type `/` to pick **Message Received** fields (do not type `YOUR_NODE_ID`):

```json
{
  "to": {
    "category": "",
    "node": "",
    "session_id": "*"
  },
  "text": {
    "text": ""
  },
  "packet_id": "dify-chat-1"
}
```

Map:

- `category` → **to_category**
- `node` → **to_node**
- inner `text` → **text** (echo). Later you can switch this to an LLM output.

### 3. End (show **received** message in Dify)

Add outputs from **Message Received**: `text`, `to_category`, `to_node`.  
Optional: HTTP node `body` / `status_code` to see the mock reply.

### 4. Subscription + Publish

Message Received → subscription selected (plugin 0.0.3, localhost OK) → **Publish**.

Copy plugin URL: `http://localhost/triggers/plugin/<id>`

---

## C. Optional: LLM instead of echo

Insert **LLM** between Message Received and HTTP Request.

- Prompt: user question = Message Received `text`
- HTTP JSON `"text": { "text": "<LLM answer>" }` via `/` picker on the LLM node

Needs a working model in Studio. Echo first if you only want to test send/receive.

---

## D. Postman: receive then send

Re-import:

`templates/wemessenger-bot/wemessenger-plugin-postman.postman_collection.json`

Set:

| Variable | Value |
|----------|--------|
| `plugin_trigger_url` | plugin URL from the subscription |
| `bot_token` | same as workflow `BOT_TOKEN` |
| `mock_api_base` | `http://127.0.0.1:8765` |
| `webhook_secret` | empty |

### Receive (user → Dify)

Folder **0. Chatbot test** → **1. RECEIVE user message (plugin)**  
or **1. Dify plugin** → **Simulate message**

Expect: `{"ok":true}`

Then in Studio: **Logs** → latest run → End shows incoming `text`.

### Send (Dify → bot reply)

Same Simulate also runs the HTTP node. Then:

**0. Chatbot test** → **2. SEE bot reply (mock list)**

You should see a message whose `text.text` matches what you sent (echo) or the LLM answer.

If the list is still `[]`:

- mock not running
- HTTP URL still `https://api.wemessenger.ir/...` (will timeout)
- workflow not Published
- Dify cannot reach mock: URL must be `http://host.docker.internal:8765/...` **from the HTTP node**, not `127.0.0.1` (that is Postman-only)

### Optional: send as if you were the Bot API

**Mock sendMessage** only tests the mock; it does **not** start the workflow. The workflow send happens only after **RECEIVE**.

---

## E. What you should see

| Direction | Where |
|-----------|--------|
| Incoming text | Dify run log + End outputs |
| Outgoing reply | Mock list (`text.text`) |
| HTTP 200 on Simulate | Dify accepted the event (not proof sendMessage worked) |
