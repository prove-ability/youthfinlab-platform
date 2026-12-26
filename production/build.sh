#!/usr/bin/env bash
set -euo pipefail
case "${1:-}:${YFL_PRODUCTION_WORKER:-}" in
  admin:yfl-admin-production)
    : "${NEXT_PUBLIC_STACK_PROJECT_ID:?Missing production Stack project}"
    : "${NEXT_PUBLIC_STACK_PUBLISHABLE_CLIENT_KEY:?Missing production Stack client key}"
    : "${NEXT_PUBLIC_FINANCE_SIM_APP_URL:?Missing finance URL}"
    [[ "${NEXT_PUBLIC_WEB_APP_URL%/}" == "https://invest-game.youthfinlab.com" ]]
    ;;
  finance-sim:yfl-finance-production)
    [[ "${NEXT_PUBLIC_FINANCE_SIM_APP_URL%/}" == "https://finance-sim.youthfinlab.com" ]]
    ;;
  metaverse:yfl-metaverse-production) ;;
  stock-sim:yfl-stock-production) ;;
  *) echo "Unexpected production Worker" >&2; exit 1 ;;
esac

# Production credentials live on Workers only, never in a build.
export HUSKY=0
node trial/prepare.mjs
pnpm install --frozen-lockfile
export DATABASE_URL=postgresql://build:build@build.invalid/build
export STACK_SECRET_SERVER_KEY=ssk_build_only
cd "apps/$1"
pnpm exec opennextjs-cloudflare build
git rev-parse HEAD > .open-next/assets/yfl-release.txt
