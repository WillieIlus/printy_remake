#!/usr/bin/env bash
#
# Apply printy_nuxt/deploy/digitalocean-app.yaml to the Printy DigitalOcean App
# Platform app ("printy-remake") and wait for the deployment to become ACTIVE.
#
# Works two ways:
#   * CI: digitalocean/action-doctl has already authenticated doctl.
#   * Local: export DIGITALOCEAN_TOKEN (or run `doctl auth init`) then
#       bash printy_nuxt/deploy/deploy-do.sh
#
# Optional environment:
#   DO_APP_ID                     App id; otherwise resolved by APP_NAME.
#   APP_NAME                      Defaults to printy-remake.
#   SPEC_PATH                     Defaults to printy_nuxt/deploy/digitalocean-app.yaml.
#   DEPLOY_TIMEOUT_SECONDS        Defaults to 600.
#
# The script is idempotent: updating an app to the same spec is safe, and a
# deployment already in progress is watched instead of duplicated.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

SPEC_PATH="${SPEC_PATH:-printy_nuxt/deploy/digitalocean-app.yaml}"
APP_NAME="${APP_NAME:-printy-remake}"
# Known live app id (visible in the DO app URL). Used only as a last-resort
# fallback so the script updates the real app rather than creating a duplicate.
KNOWN_APP_ID="c8d0ede3-1496-473f-bb55-cbd090f9b742"
APP_ID="${DO_APP_ID:-}"
DEPLOY_TIMEOUT_SECONDS="${DEPLOY_TIMEOUT_SECONDS:-600}"

if ! command -v doctl >/dev/null 2>&1; then
  echo "error: doctl is not installed. https://docs.digitalocean.com/reference/doctl/how-to/install/" >&2
  exit 127
fi

# Local convenience: a raw token may be supplied directly.
if [ -n "${DIGITALOCEAN_TOKEN:-}" ]; then
  doctl auth init --access-token "$DIGITALOCEAN_TOKEN" >/dev/null
fi

if [ ! -f "$SPEC_PATH" ]; then
  echo "error: spec not found at $SPEC_PATH (cwd $(pwd))" >&2
  exit 1
fi

newest_deployment_id() {
  # Deployments are returned newest-first; the first row's first field is the id.
  doctl apps list-deployments "$APP_ID" --no-header --format ID,Phase 2>/dev/null \
    | awk 'NF { print $1; exit }'
}

phase_of() {
  doctl apps get-deployment "$APP_ID" "$1" --no-header --format Phase 2>/dev/null \
    | tr -d '[:space:]'
}

# --- Resolve the existing app (update-only; never auto-create) -------------
if [ -z "$APP_ID" ]; then
  echo "Resolving DigitalOcean app named '$APP_NAME'..."
  APP_ID="$(doctl apps list --no-header --format ID,Name 2>/dev/null \
    | awk -v name="$APP_NAME" '$2 == name { print $1; exit }' || true)"
fi
if [ -z "$APP_ID" ]; then
  echo "Name lookup failed; falling back to known app id $KNOWN_APP_ID"
  APP_ID="$KNOWN_APP_ID"
fi

# Verify access/existence before mutating anything.
if ! doctl apps get "$APP_ID" >/dev/null 2>&1; then
  echo "error: cannot access app $APP_ID. Check DIGITALOCEAN_TOKEN/DO_APP_ID." >&2
  echo "       This script updates the existing printy-remake app; create a new" >&2
  echo "       app in the dashboard first if this is a new environment." >&2
  exit 1
fi

echo "Target app '$APP_NAME' = $APP_ID"
echo "Current spec highlights (for sanity):"
doctl apps get "$APP_ID" -o json 2>/dev/null \
  | grep -E '"(name|source_dir|output_dir|build_command|catchall_document)"' | head -20 || true
echo "Applying spec $SPEC_PATH ..."
doctl apps update "$APP_ID" --spec "$SPEC_PATH" >/dev/null
echo "Spec applied."

# --- Ensure a deployment exists for the newest commit ----------------------
DEP_ID=""
ERR_FILE="$(mktemp)"
if CREATE_OUT="$(doctl apps create-deployment "$APP_ID" --no-header --format ID 2>"$ERR_FILE")"; then
  DEP_ID="$(printf '%s' "$CREATE_OUT" | tail -n1 | tr -d '[:space:]')"
  echo "Triggered deployment $DEP_ID"
else
  echo "create-deployment did not start a new one (a deployment is likely already running):"
  sed 's/^/  /' "$ERR_FILE" || true
fi
rm -f "$ERR_FILE"

if [ -z "$DEP_ID" ]; then
  DEP_ID="$(newest_deployment_id)"
fi
if [ -z "$DEP_ID" ]; then
  echo "error: could not determine a deployment id for app $APP_ID" >&2
  exit 1
fi
echo "Watching deployment $DEP_ID ..."

# --- Wait for a terminal state ---------------------------------------------
DEADLINE=$(( $(date +%s) + DEPLOY_TIMEOUT_SECONDS ))
while :; do
  PHASE="$(phase_of "$DEP_ID" || echo UNKNOWN)"
  echo "  $(date +%H:%M:%S) phase=${PHASE:-UNKNOWN}"
  case "$PHASE" in
    ACTIVE)
      echo "Deployment $DEP_ID is ACTIVE."
      break
      ;;
    ERROR)
      echo "Deployment $DEP_ID failed. Inspect build logs in the DO dashboard or with:" >&2
      echo "  doctl apps list-deployments $APP_ID" >&2
      exit 1
      ;;
    CANCELED|SUPERSEDED)
      # A newer push may have replaced this deployment; follow the newest one.
      NEW_ID="$(newest_deployment_id)"
      if [ -n "$NEW_ID" ] && [ "$NEW_ID" != "$DEP_ID" ]; then
        echo "Deployment $DEP_ID was $PHASE; following newest deployment $NEW_ID"
        DEP_ID="$NEW_ID"
      fi
      ;;
  esac
  if [ "$(date +%s)" -ge "$DEADLINE" ]; then
    echo "Timed out waiting for deployment $DEP_ID after ${DEPLOY_TIMEOUT_SECONDS}s." >&2
    exit 124
  fi
  sleep 10
done

APP_URL="$(doctl apps get "$APP_ID" --no-header --format DefaultIngress 2>/dev/null | tail -n1 | tr -d '[:space:]' || true)"
echo "App URL: ${APP_URL:-https://printy.ke}"

# Best-effort origin smoke check (hits the DO ingress directly, not Cloudflare).
if [ -n "$APP_URL" ] && command -v curl >/dev/null 2>&1; then
  echo "Smoke-checking origin $APP_URL ..."
  if curl -fsS --max-time 30 "$APP_URL/" -o /tmp/printy-index.html; then
    if grep -q 'id="__nuxt"' /tmp/printy-index.html; then
      echo "OK: Nuxt shell served by the origin."
    else
      echo "warning: origin responded but the Nuxt marker was not found."
    fi
  else
    echo "warning: origin smoke request failed (the deployment is ACTIVE; check the domain)."
  fi
fi

echo "Done. Verify https://printy.ke after the Cloudflare edge cache refreshes (or purge it)."
