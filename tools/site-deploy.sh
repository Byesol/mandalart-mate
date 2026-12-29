#!/usr/bin/env bash
# Puts the committed site/ on the `site` branch, which GitHub Pages serves at https://byesol.github.io/mandalart-mate/
set -euo pipefail
cd "$(dirname "$0")/.."
parent=$(git ls-remote origin refs/heads/site | cut -f1)
if [ -n "$parent" ]; then git fetch -q origin site; fi
export GIT_INDEX_FILE; GIT_INDEX_FILE=$(mktemp -u)
git read-tree HEAD:site
git update-index --add --cacheinfo "100644,$(git hash-object -w --stdin </dev/null),.nojekyll"
commit=$(git commit-tree "$(git write-tree)" ${parent:+-p "$parent"} -m "Website from $(git rev-parse --short HEAD)")
rm -f "$GIT_INDEX_FILE"
git push origin "$commit:refs/heads/site"
