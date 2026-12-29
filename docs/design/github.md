# GitHub運用ルール

GitHub 上の PR・リリースに関するルールをまとめる。コミットメッセージやブランチ名など
Git の操作に関するルールは [Git運用ルール](./git.md) を参照する。

## ブランチ運用

- `main` への直接pushは禁止。必ず `feature/*` または `fix/*` ブランチから PR を作成する。
- `main` へは PR 経由でマージする。

## PR運用

- PRタイトルは Conventional Commits 形式にする（例: `feat: 文字数カウントを追加`）。
- PR作成前に [コードレビュー](./code-review.md) を実施する。対象はTS関連のみで、ドキュメントは不要。
- 必要に応じて [stacked pull requests](https://docs.github.com/en/pull-requests/get-started/about-stacked-prs) を使います。

## デプロイ

- PRでプレビューをデプロイし、`main` へのマージで本番へデプロイします（`deploy.yml`）。
- 検査は `ci.yml` と `markdown.yml` で行います。
- Secretsの設定と手順は [デプロイとドメイン移行](./deploy.md) を参照してください。

## プルリクエストは自分でマージする

- エージェントがPRを作成した場合、確認が成功したらマージする。
- マージが成功したら、ローカルの該当ブランチを削除し、mainブランチをpullして最新化する。
