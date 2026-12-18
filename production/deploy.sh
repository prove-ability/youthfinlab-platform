#!/usr/bin/env bash
set -euo pipefail
node production/check.mjs "$1"
cd "apps/$1"
pnpm exec wrangler deploy --keep-vars
