#!/bin/sh
##################################################################
# プロジェクトのセットアップ
##################################################################
set -eu

cd "$(dirname "$0")"

# 依存パッケージのインストール
brew bundle install

# Node.js LTS と pnpm のインストール（mise）
if command -v mise >/dev/null 2>&1; then
    mise install
    pnpm install --frozen-lockfile
else
    echo "mise コマンドが見つからないため、Node.js LTS と pnpm のインストールをスキップします" >&2
fi

# git hooks のインストール
prek install

# VSCode Extension のインストール
if command -v code >/dev/null 2>&1; then
    extensions=$(jq -r '.recommendations[]' .vscode/extensions.json)
    for extension in $extensions; do
        code --install-extension "$extension"
    done
else
    echo "code コマンドが見つからないため、VSCode Extension のインストールをスキップします" >&2
fi
