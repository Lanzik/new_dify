#!/bin/sh
# Local web entrypoint: skip email verification UI for /signup only, then start web.
# IMPORTANT: only patch JS that navigates to signup/check-code.
# Do NOT rewrite JSON route manifests — that breaks client routing (e.g. /signin after logout).
set -eu

echo "[local] Patching signup JS to skip verification code page..."
# Limit to Next/vinext client+server JS; never touch *-manifest.json
grep -rl --include='*.js' 'signup/check-code' /app/targets 2>/dev/null \
  | while IFS= read -r f; do
      case "$f" in
        *manifest*) continue ;;
      esac
      sed -i 's|signup/check-code|signup/set-password|g' "$f" || true
    done
echo "[local] Signup patch applied."

exec /bin/sh /app/entrypoint.sh
