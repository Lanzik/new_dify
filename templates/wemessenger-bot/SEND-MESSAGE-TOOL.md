# WeMessenger Send Message tools (Dify)

Replace the HTTP Request `sendMessage` node with focused **Tools → WeMessenger** nodes.

## Package

```
/home/farhad/iais/wemessenger/wemessenger-0.0.9.difypkg
templates/wemessenger-bot/wemessenger-0.0.9.difypkg
```

## Tools (one per message type)

| Tool | Purpose |
|------|---------|
| **Send Text Message** | Plain text / Markdown; optional reply or inline keyboard (visual builder in Settings) |
| **Send Form** | Interactive forms with field builder |
| **Send Buttons** | Quick-reply buttons |
| **Send Picture** | Image file (`type=image`) |
| **Send Audio** | Audio file (`type=audio`) |
| **Send Video** | Video file (`type=video`) |
| **Send File** | Generic file with type selector |
| **Send Sticker** | Sticker JSON |
| **Send Location** | Latitude / longitude |

## Install

Studio → **Plugins** → **Install plugin** → upload `wemessenger-0.0.9.difypkg`.

Authorize credentials:

| Field | Local mock | Live |
|-------|------------|------|
| Bot Token | your token | your token |
| API Base URL | `http://host.docker.internal:8765` | leave empty (`https://api.wemessenger.ir`) |

## Send Text Message

```
[Message Received] --> [WeMessenger: Send Text Message] --> [End]
```

| Param | Value |
|-------|--------|
| text | reply text (Markdown supported) |
| to_node | `{{#Message Received.to_node#}}` |
| Keyboard markup | Settings → pick **Reply keyboard** or **Inline keyboard**, add rows/buttons (no JSON) |

### Option B — Manual file server UUID
| to_category | `USER` |
| session_id | `*` |

## Send Form

Use **WeMessenger → Send Form** and the **+ Add field** builder under Settings.

```
[Message Received] --> [WeMessenger: Send Form] --> [End]
```

## Send Buttons

| Param | Example |
|-------|---------|
| buttons_text | `Choose one` |
| buttons | `Yes,No,Maybe` |
| to_node | `{{#Message Received.to_node#}}` |

| API Base URL | `http://host.docker.internal:8765` | leave empty (`https://api.wemessenger.ir`) |
| File Upload URL | `http://host.docker.internal:8765/v1/upload` | leave empty (default `https://ms-file.wemessenger.ir/upload`) |

## Send Picture / Audio / Video / File

### Option A — Local upload (recommended)

In the tool node **Settings**, use **Local image / Local audio / Local video / Local file** to pick a file from your computer. The plugin:

1. Calls `getAuthToken`
2. Uploads the file to the WeMessenger file server
3. Sends the message with the returned `uuid` and `size`

| Param | Value |
|-------|--------|
| Local file | choose from your computer |
| to_node | `{{#Message Received.to_node#}}` |
| caption | optional |

### Option B — Manual file server UUID

If you already uploaded the file elsewhere:

| Param | Description |
|-------|-------------|
| file_uuid | File server UUID |
| file_size | Size in bytes |
| caption | Optional caption |
| to_node | Recipient UUID |

**Send File** also requires `file_type`: `image`, `audio`, or `video`.

Outputs for all tools: `ok`, `response`, `packet_id`.

## End-to-end: Dify local file → WeMessenger

Flow when you pick **Local image** on **Send Picture** (same for audio/video/file):

1. Studio uploads the file into Dify storage
2. Plugin calls `getAuthToken` → JWT
3. Plugin POSTs the bytes to `https://ms-file.wemessenger.ir/upload` with `Authorization: <jwt>`
4. Plugin calls `sendMessage` with the returned `uuid`, `size`, `sign`, etc.

### Credentials (Tools → WeMessenger → Authorize)

| Field | Live | Notes |
|-------|------|--------|
| Bot Token | your bot token | required |
| API Base URL | leave empty | `https://api.wemessenger.ir` |
| File Upload URL | leave empty **or** `https://ms-file.wemessenger.ir/upload` | default is already `ms-file` |

### Workflow node

| Field | Value |
|-------|--------|
| Local image | pick a file (≤ ~1 Mb — JWT claim `MAXIMUM_FILE_SIZE`) |
| to_node | `{{#Message Received.to_node#}}` or a user UUID |
| File UUID / size | leave empty when using Local image |

Package: `templates/wemessenger-bot/wemessenger-0.0.10.difypkg` (or `wemessenger/wemessenger-0.0.10.difypkg`).

## Rebuild package after code changes

```bash
cd /home/farhad/iais/wemessenger
python3 - <<'PY'
import zipfile
from pathlib import Path
root = Path('.')
out = root / 'wemessenger-0.0.4.difypkg'
ignore_dirs = {'.venv', '__pycache__', '.git', '.claude'}
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as zf:
    for path in root.rglob('*'):
        if not path.is_file():
            continue
        rel = path.relative_to(root)
        if any(p in ignore_dirs for p in rel.parts):
            continue
        if path.name in {'.env'} or path.suffix in {'.pyc', '.difypkg'}:
            continue
        zf.write(path, rel.as_posix())
print('wrote', out.resolve())
PY
cp -f wemessenger-0.0.4.difypkg /home/farhad/iais/new_dify/templates/wemessenger-bot/
```
