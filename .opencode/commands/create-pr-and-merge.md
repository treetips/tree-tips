---
description: PRを作成＋マージしてデプロイする
agent: build
model: opencode-go/muse-ember-1.1#minimal
subagent: false
---
これは、ユーザーからの指示が有った場合のみ実行し、エージェントの独断で実行してはいけないコマンドです。
Git差分を全てcommitしてPRを作成し、CIの成功を確認したらマージしてください。
ワークフロー等のセキュリティ診断で問題が検出されたら対応してください。
