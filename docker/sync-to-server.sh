#!/usr/bin/env bash
# ================================================================
# Sync local Dify project → offline/internal server
#
# Setup:
#   cp sync-to-server.conf.example sync-to-server.conf
#   edit SERVER_IP / SERVER_USER / SERVER_PASS / SERVER_PATH
#   ./sync-to-server.sh
#
# Options:
#   ./sync-to-server.sh --dry-run
#   ./sync-to-server.sh --files-only
#   ./sync-to-server.sh --db-only
#   ./sync-to-server.sh --with-images
# ================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOCAL_DOCKER="$SCRIPT_DIR"
LOCAL_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
CONF_FILE="${SYNC_CONF:-$SCRIPT_DIR/sync-to-server.conf}"
STAGING_DIR="${TMPDIR:-/tmp}/dify-sync-$$"
SSH_OPTS=(-o StrictHostKeyChecking=accept-new -o PreferredAuthentications=password -o PubkeyAuthentication=no)

SERVER_IP=""
SERVER_USER="root"
SERVER_PASS=""
SERVER_PATH="/home/fa.ghanbari/new_dify"
USE_SUDO=1
SYNC_FILES=1
SYNC_DB=1
SYNC_VOLUMES=1
SYNC_IMAGES=0
RESTART_SERVICES=1
DRY_RUN=0

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'
log()  { echo -e "${BLUE}[INFO]${NC} $*" >&2; }
ok()   { echo -e "${GREEN}[OK]${NC} $*" >&2; }
warn() { echo -e "${YELLOW}[WARN]${NC} $*" >&2; }
die()  { echo -e "${RED}[ERROR]${NC} $*" >&2; exit 1; }

usage() { sed -n '2,16p' "$0" | sed 's/^# \?//'; exit 0; }

[[ -f "$CONF_FILE" ]] || die "Missing $CONF_FILE"
# shellcheck disable=SC1090
source "$CONF_FILE"

# CLI flags override conf
while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run) DRY_RUN=1; shift ;;
    --files-only) SYNC_FILES=1; SYNC_DB=0; SYNC_VOLUMES=0; SYNC_IMAGES=0; shift ;;
    --db-only) SYNC_FILES=0; SYNC_DB=1; SYNC_VOLUMES=0; SYNC_IMAGES=0; shift ;;
    --with-images) SYNC_IMAGES=1; shift ;;
    -h|--help) usage ;;
    *) die "Unknown option: $1" ;;
  esac
done

[[ -n "$SERVER_IP" && -n "$SERVER_USER" && -n "$SERVER_PATH" ]] || die "SERVER_IP/USER/PATH required"
[[ -n "$SERVER_PASS" && "$SERVER_PASS" != "CHANGE_ME" ]] || die "Set SERVER_PASS in $CONF_FILE"
[[ "$SERVER_USER" == "root" ]] && USE_SUDO=0
USE_SUDO="${USE_SUDO:-1}"

command -v sshpass >/dev/null || die "sshpass required"
command -v rsync >/dev/null || die "rsync required"
command -v docker >/dev/null || die "docker required"

REMOTE="${SERVER_USER}@${SERVER_IP}"
REMOTE_DOCKER="${SERVER_PATH}/docker"
REMOTE_STAGE="${HOME_ON_SERVER:-/home/${SERVER_USER}}/dify-sync-staging"
export SSHPASS="$SERVER_PASS"
PUBLIC_URL="http://${SERVER_IP}"
PUBLIC_WS="ws://${SERVER_IP}"

ssh_cmd() { sshpass -e ssh "${SSH_OPTS[@]}" "$REMOTE" "$@"; }

# Always upload a script file and run it with sudo — never feed long scripts via bash -s stdin.
run_remote_script() {
  local local_script="$1"
  local remote_name="${2:-$(basename "$local_script")}"
  local rc
  sshpass -e scp "${SSH_OPTS[@]}" "$local_script" "$REMOTE:$REMOTE_STAGE/$remote_name"
  set +e
  if [[ "$USE_SUDO" -eq 1 ]]; then
    ( printf '%s\n' "$SERVER_PASS" ) \
      | sshpass -e ssh "${SSH_OPTS[@]}" "$REMOTE" \
        "sudo -S -p '' bash '$REMOTE_STAGE/$remote_name'"
    rc=$?
  else
    sshpass -e ssh "${SSH_OPTS[@]}" "$REMOTE" "bash '$REMOTE_STAGE/$remote_name'"
    rc=$?
  fi
  set -e
  if [[ $rc -ne 0 ]]; then
    die "Remote script failed ($rc): $remote_name"
  fi
  return 0
}

rsync_to_stage() {
  local src="$1" rel="$2"; shift 2
  ssh_cmd "mkdir -p '$REMOTE_STAGE/$(dirname "$rel")'"
  set +e
  sshpass -e rsync -az --info=progress2 --no-owner --no-group --omit-dir-times \
    -e "ssh ${SSH_OPTS[*]}" "$@" "$src" "$REMOTE:$REMOTE_STAGE/$rel"
  local rc=$?
  set -e
  if [[ $rc -ne 0 && $rc -ne 23 ]]; then
    die "rsync failed ($rc): $src"
  fi
  if [[ $rc -eq 23 ]]; then
    warn "rsync partial (23): $src"
  fi
  return 0
}

install_tree() {
  # install_tree [--delete] <stage_rel> <remote_abs> [extra rsync args for remote]
  local del=0
  [[ "${1:-}" == "--delete" ]] && { del=1; shift; }
  local rel="$1" dest="$2"
  shift 2
  local script="$STAGING_DIR/install-$(echo "$rel" | tr '/' '_').sh"
  if [[ "$del" -eq 1 ]]; then
    cat > "$script" <<EOF
#!/bin/bash
set -euo pipefail
mkdir -p '$dest'
rsync -a --delete --no-owner --no-group $* '$REMOTE_STAGE/$rel/' '$dest/'
EOF
  else
    cat > "$script" <<EOF
#!/bin/bash
set -euo pipefail
mkdir -p '$dest'
rsync -a --no-owner --no-group --filter 'P volumes/' $* '$REMOTE_STAGE/$rel/' '$dest/'
EOF
  fi
  run_remote_script "$script"
}

prepare_local_dir() {
  local src="$1"
  local unreadable
  unreadable="$(find "$src" ! -readable 2>/dev/null | head -1 || true)"
  [[ -z "$unreadable" ]] && { printf '%s' "$src"; return; }

  local name out uid gid
  name="$(basename "$src")"
  out="$STAGING_DIR/local-vol-$name"
  uid="$(id -u)"; gid="$(id -g)"
  if [[ -d "$out" ]]; then
    docker run --rm -v "$(dirname "$out"):/parent" busybox:latest \
      rm -rf "/parent/$(basename "$out")" >/dev/null 2>&1 || true
  fi
  mkdir -p "$out"
  log "Copying root-owned $src via Docker..."
  docker run --rm \
    -v "$(cd "$src" && pwd):/data:ro" -v "$out:/out" busybox:latest \
    sh -c "cp -a /data/. /out/ && rm -rf /out/cwd/.uv-cache /out/.uv-cache && chown -R ${uid}:${gid} /out"
  printf '%s' "$out"
}

cleanup_staging() {
  local dir="${1:-$STAGING_DIR}"
  [[ -d "$dir" ]] || return 0
  rm -rf "$dir" 2>/dev/null && return 0
  docker run --rm -v "$(dirname "$dir"):/parent" busybox:latest \
    rm -rf "/parent/$(basename "$dir")" >/dev/null 2>&1 || true
}
trap 'cleanup_staging "$STAGING_DIR"' EXIT

mkdir -p "$STAGING_DIR"
ssh_cmd "mkdir -p '$REMOTE_STAGE' '$REMOTE_DOCKER' '$SERVER_PATH/api'"
log "Local:  $LOCAL_ROOT"
log "Remote: $REMOTE:$SERVER_PATH (USE_SUDO=$USE_SUDO)"
[[ "$DRY_RUN" -eq 1 ]] && warn "DRY RUN"

# ----------------------------------------------------------------
# 1) Files (never touch volumes/; never sync .env as-is)
# ----------------------------------------------------------------
if [[ "$SYNC_FILES" -eq 1 && "$DRY_RUN" -eq 0 ]]; then
  log "Syncing docker/ project files..."
  rsync_to_stage "$LOCAL_DOCKER/" "docker-tree/" \
    --exclude 'volumes/' \
    --exclude '.env' \
    --exclude '*.tar' --exclude '*.dump' \
    --exclude 'sync-to-server.conf' --exclude 'sync-to-server.sh' \
    --exclude '.tmp-*' --exclude '.pytest_cache/' --exclude '__pycache__/'
  install_tree "docker-tree" "$REMOTE_DOCKER"

  # Build server .env from local, forcing public URLs to SERVER_IP
  if [[ -f "$LOCAL_DOCKER/.env" ]]; then
    log "Installing server .env with public URL $PUBLIC_URL ..."
    cp "$LOCAL_DOCKER/.env" "$STAGING_DIR/server.env"
    sed -i "s|^CONSOLE_WEB_URL=.*|CONSOLE_WEB_URL=${PUBLIC_URL}|" "$STAGING_DIR/server.env"
    sed -i "s|^TRIGGER_URL=.*|TRIGGER_URL=${PUBLIC_URL}|" "$STAGING_DIR/server.env"
    sed -i "s|^FILES_URL=.*|FILES_URL=${PUBLIC_URL}|" "$STAGING_DIR/server.env"
    sed -i "s|^APP_WEB_URL=.*|APP_WEB_URL=${PUBLIC_URL}|" "$STAGING_DIR/server.env"
    sed -i "s|^NEXT_PUBLIC_SOCKET_URL=.*|NEXT_PUBLIC_SOCKET_URL=${PUBLIC_WS}|" "$STAGING_DIR/server.env"
    # empty API URLs = same-origin via nginx (correct for http://SERVER_IP/)
    sed -i "s|^CONSOLE_API_URL=.*|CONSOLE_API_URL=|" "$STAGING_DIR/server.env"
    sed -i "s|^APP_API_URL=.*|APP_API_URL=|" "$STAGING_DIR/server.env"
    sshpass -e scp "${SSH_OPTS[@]}" "$STAGING_DIR/server.env" "$REMOTE:$REMOTE_STAGE/server.env"
    cat > "$STAGING_DIR/install-env.sh" <<EOF
#!/bin/bash
set -euo pipefail
cp -f '$REMOTE_STAGE/server.env' '$REMOTE_DOCKER/.env'
chmod 644 '$REMOTE_DOCKER/.env'
EOF
    run_remote_script "$STAGING_DIR/install-env.sh"
  fi

  log "Syncing bind-mounted API files..."
  for rel in \
    api/controllers/console/app/app.py \
    api/services/app_service.py \
    api/core/tools/tool_manager.py \
    api/core/workflow/human_input_adapter.py
  do
    [[ -f "$LOCAL_ROOT/$rel" ]] || { warn "skip missing $rel"; continue; }
    rsync_to_stage "$LOCAL_ROOT/$rel" "api-files/$(basename "$rel")"
    cat > "$STAGING_DIR/install-api-file.sh" <<EOF
#!/bin/bash
set -euo pipefail
mkdir -p '$SERVER_PATH/$(dirname "$rel")'
cp -a '$REMOTE_STAGE/api-files/$(basename "$rel")' '$SERVER_PATH/$rel'
EOF
    run_remote_script "$STAGING_DIR/install-api-file.sh" "install-api-$(basename "$rel").sh"
  done
  ok "Files synced"
fi

# ----------------------------------------------------------------
# 2) Volumes
# ----------------------------------------------------------------
if [[ "$SYNC_VOLUMES" -eq 1 && "$DRY_RUN" -eq 0 ]]; then
  log "Syncing volumes..."
  for vol in app/storage plugin_daemon weaviate; do
    [[ -d "$LOCAL_DOCKER/volumes/$vol" ]] || continue
    src="$(prepare_local_dir "$LOCAL_DOCKER/volumes/$vol")"
    rsync_to_stage "$src/" "vol-$(echo "$vol" | tr '/' '_')/" \
      --exclude '.uv-cache/' --exclude 'cwd/.uv-cache/' --exclude '__pycache__/'
    install_tree --delete "vol-$(echo "$vol" | tr '/' '_')" "$REMOTE_DOCKER/volumes/$vol"
  done
  ok "Volumes synced"
fi

# ----------------------------------------------------------------
# 3) Database
# ----------------------------------------------------------------
if [[ "$SYNC_DB" -eq 1 && "$DRY_RUN" -eq 0 ]]; then
  log "Dumping local PostgreSQL..."
  cd "$LOCAL_DOCKER"
  docker compose ps --status running --services 2>/dev/null | grep -qx db_postgres \
    || die "Start local db: docker compose up -d db_postgres"
  docker compose exec -T db_postgres pg_dump -U postgres -d dify -Fc > "$STAGING_DIR/dify.dump"
  docker compose exec -T db_postgres pg_dump -U postgres -d dify_plugin -Fc > "$STAGING_DIR/dify_plugin.dump"
  ok "Dumps ready"
  sshpass -e scp "${SSH_OPTS[@]}" \
    "$STAGING_DIR/dify.dump" "$STAGING_DIR/dify_plugin.dump" "$REMOTE:$REMOTE_STAGE/"

  cat > "$STAGING_DIR/remote-db-restore.sh" <<EOF
#!/bin/bash
set -euo pipefail
cd '$REMOTE_DOCKER'
docker compose up -d db_postgres
for i in \$(seq 1 60); do
  docker compose exec -T db_postgres pg_isready -U postgres >/dev/null 2>&1 && break
  sleep 2
done
docker compose stop api worker worker_beat api_websocket plugin_daemon 2>/dev/null || true
docker compose exec -T db_postgres psql -U postgres -c \\
  "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN ('dify','dify_plugin') AND pid <> pg_backend_pid();" \\
  >/dev/null 2>&1 || true
docker compose exec -T db_postgres psql -U postgres -c "DROP DATABASE IF EXISTS dify;"
docker compose exec -T db_postgres psql -U postgres -c "DROP DATABASE IF EXISTS dify_plugin;"
docker compose exec -T db_postgres psql -U postgres -c "CREATE DATABASE dify OWNER postgres;"
docker compose exec -T db_postgres psql -U postgres -c "CREATE DATABASE dify_plugin OWNER postgres;"
cp -f '$REMOTE_STAGE/dify.dump' '$REMOTE_STAGE/dify_plugin.dump' /tmp/
set +e
docker compose exec -T db_postgres pg_restore -U postgres -d dify --no-owner < /tmp/dify.dump
echo "pg_restore dify=\$?"
docker compose exec -T db_postgres pg_restore -U postgres -d dify_plugin --no-owner < /tmp/dify_plugin.dump
echo "pg_restore plugin=\$?"
set -e
COUNT=\$(docker compose exec -T db_postgres psql -U postgres -d dify -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';")
echo "tables=\$COUNT"
[[ "\$COUNT" -ge 10 ]] || { echo "DB restore failed"; exit 1; }
docker compose exec -T db_postgres psql -U postgres -d dify -c "SELECT count(*) AS accounts FROM accounts;"
rm -f /tmp/dify.dump /tmp/dify_plugin.dump
EOF
  log "Restoring DB on server..."
  run_remote_script "$STAGING_DIR/remote-db-restore.sh"
  ok "Database restored"
fi

# ----------------------------------------------------------------
# 4) Optional images
# ----------------------------------------------------------------
if [[ "$SYNC_IMAGES" -eq 1 && "$DRY_RUN" -eq 0 ]]; then
  IMAGE_DIR="${TMPDIR:-/var/tmp}/dify-offline-images"
  mkdir -p "$IMAGE_DIR"; export TMPDIR="$IMAGE_DIR"
  log "Saving images..."
  docker save -o "$IMAGE_DIR/dify-core.tar" \
    langgenius/dify-api:1.16.1 dify-web-local:1.16.1 \
    langgenius/dify-sandbox:0.2.15 langgenius/dify-plugin-daemon:0.6.3-local \
    langgenius/dify-agent-backend:1.16.1 langgenius/dify-agent-local-sandbox:1.16.1
  docker save -o "$IMAGE_DIR/dify-infra.tar" \
    postgres:15-alpine redis:6-alpine nginx:latest busybox:latest \
    ubuntu/squid:latest semitechnologies/weaviate:1.27.0 axllent/mailpit:v1.27
  sshpass -e scp "${SSH_OPTS[@]}" "$IMAGE_DIR/dify-core.tar" "$IMAGE_DIR/dify-infra.tar" "$REMOTE:$REMOTE_STAGE/"
  cat > "$STAGING_DIR/load-images.sh" <<EOF
#!/bin/bash
set -euo pipefail
docker load -i '$REMOTE_STAGE/dify-core.tar'
docker load -i '$REMOTE_STAGE/dify-infra.tar'
rm -f '$REMOTE_STAGE/dify-core.tar' '$REMOTE_STAGE/dify-infra.tar'
EOF
  run_remote_script "$STAGING_DIR/load-images.sh"
  ok "Images loaded"
fi

# ----------------------------------------------------------------
# 5) Finalize: redis + stack + force-recreate nginx + VERIFY signin API
# ----------------------------------------------------------------
if [[ "$DRY_RUN" -eq 0 ]]; then
  log "Finalizing server (redis, stack, nginx, health check)..."
  cat > "$STAGING_DIR/finalize.sh" <<EOF
#!/bin/bash
set -euo pipefail
cd '$REMOTE_DOCKER'

# Public URLs (always)
if [[ -f .env ]]; then
  sed -i 's|^CONSOLE_WEB_URL=.*|CONSOLE_WEB_URL=$PUBLIC_URL|' .env
  sed -i 's|^TRIGGER_URL=.*|TRIGGER_URL=$PUBLIC_URL|' .env
  sed -i 's|^FILES_URL=.*|FILES_URL=$PUBLIC_URL|' .env
  sed -i 's|^APP_WEB_URL=.*|APP_WEB_URL=$PUBLIC_URL|' .env
  sed -i 's|^NEXT_PUBLIC_SOCKET_URL=.*|NEXT_PUBLIC_SOCKET_URL=$PUBLIC_WS|' .env
fi

# Healthy Redis mount (stop first so bind mount is not stale)
docker compose stop redis 2>/dev/null || true
docker compose rm -f redis 2>/dev/null || true
mkdir -p volumes/redis/data
chown -R 999:999 volumes/redis/data 2>/dev/null || true
chmod 777 volumes/redis/data

# API runs as uid 1001 — sync via sudo often leaves storage root-owned (breaks triggers)
mkdir -p volumes/app/storage/triggers
chown -R 1001:1001 volumes/app/storage 2>/dev/null || true
chmod -R u+rwX volumes/app/storage

docker compose up -d --pull never redis

# Bring stack up
docker compose up -d --pull never

# Wait until API answers from INSIDE its container
echo "Waiting for API..."
for i in \$(seq 1 60); do
  if docker compose exec -T api curl -sf http://127.0.0.1:5001/health >/dev/null 2>&1; then
    echo "API healthy (try \$i)"
    break
  fi
  sleep 3
done
docker compose exec -T api curl -sf http://127.0.0.1:5001/health >/dev/null \
  || { echo "API failed to become healthy"; docker compose logs api --tail 40; exit 1; }

# CRITICAL: force-recreate nginx so it re-resolves api/web IPs (plain restart is not enough after recreate)
docker compose up -d --pull never --force-recreate --no-deps nginx
sleep 2

# Verify through nginx (what the browser uses)
echo "Verifying /console/api/setup via nginx..."
OK=0
for i in \$(seq 1 30); do
  BODY=\$(curl -sS -m 5 http://127.0.0.1/console/api/setup 2>/dev/null || true)
  CODE=\$(curl -sS -m 5 -o /dev/null -w '%{http_code}' http://127.0.0.1/console/api/setup 2>/dev/null || echo 000)
  echo "try \$i: HTTP \$CODE body=\$BODY"
  if echo "\$BODY" | grep -q '"step":"finished"'; then
    OK=1
    break
  fi
  # If 502, recreate nginx again (upstream still stale)
  if [[ "\$CODE" == "502" ]]; then
    docker compose up -d --pull never --force-recreate --no-deps nginx
    sleep 2
  fi
  sleep 3
done

PROFILE=\$(curl -sS -m 5 -o /dev/null -w '%{http_code}' http://127.0.0.1/console/api/account/profile || echo 000)
echo "profile_http=\$PROFILE"

if [[ "\$OK" -ne 1 ]]; then
  echo "ERROR: signin API not healthy after sync" >&2
  docker compose ps
  docker compose logs nginx --tail 20
  docker compose logs api --tail 20
  exit 1
fi

# profile should be 401 (not logged in) or 200 — never 502/500
if [[ "\$PROFILE" == "502" || "\$PROFILE" == "500" ]]; then
  echo "ERROR: profile endpoint broken (\$PROFILE)" >&2
  exit 1
fi

echo "FINALIZE_OK"
docker compose ps redis api web nginx --format 'table {{.Service}}\t{{.Status}}'
EOF
  run_remote_script "$STAGING_DIR/finalize.sh"
  ok "Server verified healthy"
fi

ssh_cmd "rm -rf '$REMOTE_STAGE'" 2>/dev/null || true
ok "Sync complete → $REMOTE:$SERVER_PATH"
warn "Keep sync-to-server.conf private."
