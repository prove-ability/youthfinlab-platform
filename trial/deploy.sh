#!/usr/bin/env bash
set -euo pipefail
umask 077
dir=$(mktemp -d)
trap 'rm -f "$dir/bindings.json"; rmdir "$dir"' EXIT
node trial/bindings.mjs "$1" "$dir/bindings.json"
cd "apps/$1"
pnpm exec wrangler deploy --secrets-file "$dir/bindings.json"
