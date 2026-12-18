#!/usr/bin/env bash
set -euo pipefail
case "${1:-}:${YFL_TRIAL_WORKER:-}" in
  admin:yfl-admin-trial)
    : "${NEXT_PUBLIC_STACK_PROJECT_ID:?Set the trial Stack project in Workers Builds}"
    : "${NEXT_PUBLIC_STACK_PUBLISHABLE_CLIENT_KEY:?Set the trial Stack client key}"
    ;;
  stock-sim:yfl-stock-trial) ;;
  *) echo "Unexpected trial Worker" >&2; exit 1 ;;
esac
unset TRIAL_DATABASE_URL TRIAL_STACK_SECRET_SERVER_KEY
export HUSKY=0
node trial/prepare.mjs
pnpm install --frozen-lockfile
# The real database and server key are supplied only to the deployed Worker.
export DATABASE_URL=postgresql://trial:trial@trial.invalid/stock_trial
export STACK_SECRET_SERVER_KEY=ssk_build_only
cd "apps/$1"
pnpm exec opennextjs-cloudflare build
