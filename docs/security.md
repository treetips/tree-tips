# セキュリティ

## 基本方針

- 記事中のツール（文字コード変換・キャッシュヒット率計算）への入力はブラウザ内で処理し、サーバーへ送信しません。
- アプリはシークレットを必要としません。`.env` ファイルは使いません。
- デプロイ用の権限は `pnpm dlx cf auth login` のログインに置き、リポジトリには置きません。

## 記事本文の配信

- 記事本文は旧JSPアプリの自サイトのコンテンツを変換したものです。変換時にスクリプト・iframe・イベントハンドラ属性は除去します。
- 変換後の本文はテスト（`src/lib/articles.test.ts`）でスクリプト等の残存を検査します。

## 機密情報の混入チェック

- commit時に `prek` のhookが Betterleaks でステージ済みの差分をチェックします。
- 全体を調べたいときは `tools/betterleaks.sh git .` を手動で実行します。
- 導入は `./setup.sh`（`Brewfile` 経由）です。

## 依存パッケージ

- 依存は `pnpm-lock.yaml` で固定します。
- 更新時は `pnpm run build` と `pnpm test` で動作を確認します。

## HTTPセキュリティヘッダー

- 全レスポンスに、Content-Security-Policy（外部スクリプトはGoogleアナリティクス向けoriginのみ許可）、X-Frame-Options: DENY、X-Content-Type-Options: nosniff、Referrer-Policy、Permissions-Policy、Strict-Transport-Security、Cross-Origin-Opener-Policy / Cross-Origin-Resource-Policy を付与します。
- ローカル開発（`localhost`）ではCSPをReport-Onlyとして出力し、開発体験を壊さずに違反を確認できるようにします。
- 静的アセットの配信には付与されず、SSRのHTMLレスポンスが対象です。

## 外部ツールによるスキャン

- GitHub Actionsで Semgrep（静的解析）と Trivy（脆弱性・シークレット・設定ミス）を、PRと `main` へのpushで実行します（`.github/workflows/security.yml`）。
- OWASP ZAPのベースラインスキャンを週次で実行し、レポートをArtifactに保存します（`.github/workflows/zap.yml`）。対象はCI内で起動したローカルアプリで、デプロイ済みURLはCloudflareのbot対策でスキャンが遮断される場合があるため使いません。

## スキルの安全性チェック

- スキル（`.opencode/skills` と `skills-lock.json`）を変更するcommitのときに、SkillSpectorで安全性をチェックします（`prek` のhook）。
- GitHub Actionsでも、スキルを変更するPRと `main` へのpushで同じチェックを実行します（`.github/workflows/skills-security.yml`）。
- 現在の所見はスキルごとのベースライン（`tools/skillspector/*.yaml`）で許容し、新規の所見だけを失敗とします。スキルを更新して所見が増えたら、内容を確認したうえでベースラインを再生成して差分をレビューします。
- 手動実行は `scripts/check-skills.sh` です。導入は `./setup.sh`（`Brewfile` 経由）です。
