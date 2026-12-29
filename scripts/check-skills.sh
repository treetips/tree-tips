#!/bin/sh
##################################################################
# スキル（.opencode/skills）の安全性チェック
# 各スキルを個別にスキャンし、ベースライン外の新規所見があれば失敗する。
##################################################################
set -eu

cd "$(dirname "$0")/.."

if ! command -v jq >/dev/null 2>&1; then
    echo "::error::jq が見つかりません。'./setup.sh'（Brewfile の jq）で導入してください" >&2
    exit 127
fi

# skills-lock.json のエントリ名とディスク上のスキル名・ベースライン名が一致するか検証する
lock_names=$(jq -r '.skills | keys[]' skills-lock.json 2>/dev/null | sort)
dir_names=$(for dir in .opencode/skills/*/; do basename "$dir"; done | sort)
base_names=$(for f in tools/skillspector/*.yaml; do basename "$f" .yaml; done | sort)
if [ "$lock_names" != "$dir_names" ] || [ "$dir_names" != "$base_names" ]; then
    echo "::error::skills-lock.json / .opencode/skills / tools/skillspector の一覧が一致しません" >&2
    echo "--- skills-lock.json" >&2
    printf '%s\n' "$lock_names" >&2
    echo "--- .opencode/skills" >&2
    printf '%s\n' "$dir_names" >&2
    echo "--- tools/skillspector" >&2
    printf '%s\n' "$base_names" >&2
    exit 1
fi

failed=0
for dir in .opencode/skills/*/; do
    name=$(basename "$dir")
    baseline="tools/skillspector/$name.yaml"
    if [ ! -f "$baseline" ]; then
        echo "::error::ベースライン未作成: $baseline（skillspector baseline $dir -o $baseline --no-llm で生成してください）" >&2
        failed=1
        continue
    fi
    echo "== $name"
    if ! tools/skillspector.sh scan "$dir" --no-llm --baseline "$baseline" --fail-on-findings; then
        failed=1
    fi
done

exit "$failed"
