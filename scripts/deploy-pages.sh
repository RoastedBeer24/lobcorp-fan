#!/usr/bin/env bash
# Build the game and publish game/dist to the gh-pages branch (GitHub Pages serves it).
# Site: https://roastedbeer24.github.io/lobcorp-fan/
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
remote="$(git -C "$root" remote get-url origin)"
(cd "$root/game" && npm ci --silent && npx vite build)
tmp="$(mktemp -d)"
cp -r "$root/game/dist/." "$tmp/"
(cd "$root/salvage" && npm ci --silent && npx vite build)   # 회수반: served from /salvage/
mkdir -p "$tmp/salvage" && cp -r "$root/salvage/dist/." "$tmp/salvage/"
touch "$tmp/.nojekyll"
cd "$tmp"
git init -q -b gh-pages
git add -A
git commit -qm "Deploy game build to GitHub Pages"
git push -q -f "$remote" gh-pages
echo "deployed: https://roastedbeer24.github.io/lobcorp-fan/ and /salvage/"
