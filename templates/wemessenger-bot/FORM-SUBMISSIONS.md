# WeMessenger form submissions in Dify

When a user fills and submits a form you sent with **Send Form**, WeMessenger posts an `UpdateList` where the message contains `form_result` instead of `text`.

## 1. Upgrade trigger plugin

Install `wemessenger-trigger-0.0.4.difypkg` (from `/home/farhad/iais/wemessenger-trigger` or `templates/wemessenger-bot/` after build).

Re-subscribe is not required if the webhook URL is unchanged.

## 2. Workflow A — send form

```
[Message Received] --> [WeMessenger: Send Form] --> [End]
```

Example **Form fields**:

```
name | text | Your name
email | text | you@example.com
```

## 3. Workflow B — handle submission

Create a **second workflow** (or branch) with:

```
[Form Submitted] --> [WeMessenger: Send Message] --> [End]
```

### Form Submitted trigger

| Setting | Value |
|---------|--------|
| Form ID filter | `contact-form` (optional; leave empty for any form) |

### Outputs (no JSON parsing needed)

| Output | Example |
|--------|---------|
| `form_id` | `contact-form` |
| `form_values_lines` | `name = Ali`<br>`email = ali@example.com` |
| `form_values_json` | `{"name":"Ali","email":"ali@example.com"}` |
| `form_values` | object map |
| `to_node` / `to_category` | where to reply |
| `from_node` | who submitted |

### Reply after submit

**Send Message** node:

| Param | Value |
|-------|--------|
| text | `Thanks {{#Form Submitted.form_values_lines#}}` |
| to_node | `{{#Form Submitted.to_node#}}` |

Or a fixed thank-you:

```
Thanks! We received your form.
```

## 4. Local test (Postman)

1. Publish workflow with **Form Submitted** trigger.
2. Copy plugin URL: `http://localhost/triggers/plugin/<id>`
3. POST body from `webhook_form_submitted_sample.json`
4. Check **Logs** — you should see `form_id`, `form_values_lines`, etc.

## Notes

- **Message Received** no longer fires for form submissions (they go to **Form Submitted** only).
- Form submissions use the same webhook URL as messages (`setWebhook`); no extra `form_query_url` is needed for basic submit handling.
- Use **Form ID filter** when you have multiple forms and different workflows per form.
