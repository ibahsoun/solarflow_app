#!/usr/bin/env bash
# One-command redeploy of SolarFlow to the Contabo server.
#   ./deploy.sh
# Rsyncs this repo to the server (preserving server-side .env files), then runs
# the server-side build+restart script (/usr/local/bin/solarflow-deploy).
set -euo pipefail

SERVER=root@213.199.54.61
REMOTE=/var/www/solarflow-app
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "==> Syncing source to $SERVER:$REMOTE"
rsync -az --delete \
  --exclude 'node_modules' \
  --exclude '.git' \
  --exclude 'dist' \
  --exclude 'stitch' \
  --exclude '.DS_Store' \
  --exclude '.env' \
  --exclude '.env.*' \
  --exclude 'deploy.sh' \
  "$HERE"/ "$SERVER:$REMOTE"/

echo "==> Running server-side deploy"
ssh "$SERVER" 'bash -lc solarflow-deploy'
