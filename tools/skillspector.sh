#!/bin/sh
#####################################################################
# skillspector 実行ラッパー
#####################################################################
set -eu

EXPECTED_VERSION="2.14.0"

# 導入先が標準と異なる場合は環境変数で明示できる。
BIN=""
if [ -n "${SKILLSPECTOR_BIN:-}" ]; then
    BIN="$SKILLSPECTOR_BIN"
elif command -v skillspector >/dev/null 2>&1; then
    # ターミナルから実行した場合は PATH に載っている方を優先する。
    BIN="$(command -v skillspector)"
else
    # GUI 起動時は PATH が最小構成なので、よくあるインストール先を直接探す。
    for candidate in \
        /opt/homebrew/bin/skillspector \
        /usr/local/bin/skillspector \
        "$HOME/.local/bin/skillspector"
    do
        if [ -x "$candidate" ]; then
            BIN="$candidate"
            break
        fi
    done
fi

if [ -z "$BIN" ]; then
    echo "skillspector が見つかりません。'./setup.sh'（または 'brew install skillspector'）で導入してください" >&2
    exit 127
fi

# CIの固定版（pipx）と版を揃え、ベースラインの判定を再現可能にする。
actual_version="$("$BIN" --version 2>/dev/null | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -n 1)"
if [ "$actual_version" != "$EXPECTED_VERSION" ]; then
    echo "skillspector の版が $EXPECTED_VERSION ではありません（実際: ${actual_version:-不明}）。CIの固定版と揃えてください。" >&2
    exit 1
fi

exec "$BIN" "$@"
