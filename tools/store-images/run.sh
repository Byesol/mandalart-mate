#!/usr/bin/env bash
# Rebuilds every store picture. Needs `npm ci` in app-rn and in server, and Playwright with Chromium.
set -euo pipefail
cd "$(dirname "$0")/../.."
web=$(mktemp -d)
(cd app-rn && CI=1 npx expo export --platform web --output-dir "$web")
node tools/store-images/serve.mjs "$web" & site=$!
api=
trap 'kill $site $api 2>/dev/null || true' EXIT
for kind in play ios; do
  # A fresh preview server each time: it keeps the sample account in memory
  (cd app-rn && exec node tools/preview-server.mjs) & api=$!
  sleep 2
  node tools/store-images/make.cjs "$kind"
  kill $api; wait $api 2>/dev/null || true
done
