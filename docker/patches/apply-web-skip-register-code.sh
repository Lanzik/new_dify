#!/usr/bin/env bash
# Rewrite prebuilt web bundles so signup skips /signup/check-code and goes to
# /signup/set-password. Safe to re-run. Requires the web container to be up.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "Patching web container signup route (check-code -> set-password)..."
docker compose -f docker-compose.yaml -f docker-compose.mailpit.yaml exec -T web sh -c '
set -e
find /app/targets -type f \( -name "*.js" -o -name "*.json" \) -print0 2>/dev/null \
  | xargs -0 grep -l "signup/check-code" 2>/dev/null \
  | while IFS= read -r f; do
      sed -i "s|signup/check-code|signup/set-password|g" "$f"
      echo "patched $f"
    done
'
echo "Done. Hard-refresh the browser (Ctrl+Shift+R) so it loads the new JS."
