# tree-tips

主にApache Solr・MySQLのtipsを掲載するプログラミング情報サイトです。treeが仕事で得た知識をまとめています。

旧Google App Engine Standard Environment（Java/JSP）版の記事を、Cloudflare Workers上のTanStack Startで配信し直したものです。旧URL（例: `/mysql/useful/table_count/`）はそのまま維持しています。

## 技術構成

- フロントエンド: TanStack Start（React）+ TanStack Router
- UI: Tailwind CSS / Kumo UI
- 実行環境: Cloudflare Workers
- 開発環境: mise（Node.js LTS / pnpm）

## 開発

```bash
./setup.sh
pnpm dev
```

`./setup.sh` で開発ツール・git hook・VSCode拡張と、miseによるNode.js LTS・pnpmの導入と、pnpm依存のインストールを行います。

## 確認

```bash
pnpm lint
pnpm format
pnpm typecheck
pnpm test
pnpm run build
```

## デプロイ

GitHub Actions経由でデプロイします。PRを作成するとプレビューがデプロイされ（URLはPRにコメントされます）、`main` へのマージで本番へデプロイされます。必要なSecretsの設定は [デプロイとドメイン移行](./docs/design/deploy.md) を参照してください。

ローカルからは次でもデプロイできます（初回は `pnpm dlx cf auth login` でログインしてください）。

```bash
pnpm run deploy
```

## 記事データの生成

記事本文・タイトル・カテゴリは旧アプリ（`tree-tips.bk`）のJava/JSPから自動変換したものです。再生成は次で行います。

```bash
python3 tools/migration/convert_legacy.py ../tree-tips.bk .
```

移行しなかった旧機能（アクセス数ランキング・はてなブックマーク数・広告・メール送信など）は [デプロイとドメイン移行](./docs/design/deploy.md) にまとめています。
