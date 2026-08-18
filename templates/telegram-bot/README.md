# Telegram Echo Bot

Pure echo: whatever text you send in Telegram is sent back. No AI model.

## Import (replace your old app)

1. Studio → **Create** → **Import DSL**
2. Select `templates/telegram-bot/telegram-bot.yml`
3. Open **Telegram Echo Bot**

## Setup

1. ENV → set `TELEGRAM_BOT_TOKEN` (BotFather token), **or** put the token in the Send node URL:
   `https://api.telegram.org/bot<TOKEN>/sendMessage`
2. Open **Telegram Webhook** → copy webhook URL
3. **Publish**
4. **Local (no public URL):** keep Dify webhook as `http://localhost/triggers/webhook/...`
   and run the poller (recommended for local):

```bash
export TELEGRAM_BOT_TOKEN='<BOT_TOKEN>'
export DIFY_WEBHOOK_URL='http://localhost/triggers/webhook/<YOUR_ID>'
python3 templates/telegram-bot/local-poll.py
```

   Leave that terminal running, then message the bot.

5. **Public deploy only:** use `set-webhook.sh` with an HTTPS URL (Telegram cannot call localhost).

## Flow

```
Telegram getUpdates (local-poll.py) → Dify webhook → Parse → Echo → sendMessage
```
