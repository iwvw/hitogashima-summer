#!/usr/bin/env bash
# 构建并发布到 GitHub Pages（仓库 public，Pages 从 main 的 /docs 目录提供）。
set -euo pipefail
cd "$(dirname "$0")/.."

REPO="iwvw/hitogashima-summer"
URL="https://iwvw.github.io/hitogashima-summer/"

npm run fonts
npm run build:min
mkdir -p docs
cp dist/index.html docs/index.html
printf '' > docs/.nojekyll

if ! gh repo view "$REPO" >/dev/null 2>&1; then
  gh repo create "$REPO" --public --description "盛夏離島・日都ヶ島 — a procedural three.js summer island diorama in a single HTML file" --source=. --remote=origin
fi

git add -A
git commit -m "Release: 盛夏離島・日都ヶ島 single-file diorama" || true
git branch -M main
git remote set-url origin "https://github.com/${REPO}.git" >/dev/null 2>&1 || git remote add origin "https://github.com/${REPO}.git"
git push -u origin main

# 启用/更新 Pages：main 分支 /docs 目录
if gh api "repos/${REPO}/pages" >/dev/null 2>&1; then
  gh api -X PUT "repos/${REPO}/pages" -f 'source[branch]=main' -f 'source[path]=/docs' >/dev/null
else
  gh api -X POST "repos/${REPO}/pages" -f 'source[branch]=main' -f 'source[path]=/docs' >/dev/null
fi

echo "Pages configured: ${URL}"
