# デプロイとドメイン移行

## 現在の構成

- アプリはCloudflare Workers（`tree-tips`）で配信します。
- デプロイはGitHub Actions（`deploy.yml`）から行います。ローカルから `pnpm run deploy` でも行えます（ビルド後、`cf deploy --prebuilt` を実行します）。
- 初回だけ `pnpm dlx cf auth login` でCloudflareにログインします。
- 公開URLの基準として `src/lib/articles.ts` の `SITE_URL`（canonical・OGP・RSS・sitemap用）に `https://tree-tips.treeregist.workers.dev` を設定しています。独自ドメインを接続したらこの値を書き換え、記事データを再生成し直してください（`tools/migration/convert_legacy.py` の `site_url` も合わせます）。

## GitHub Actions経由のデプロイ

- PRを作成するとプレビューをデプロイし、URLをPRにコメントします。
- PRをマージして `main` へpushされると本番へデプロイします。
- 検査は `ci.yml`（lint・型チェック・テスト・ビルド）と `markdown.yml`（rumdl）で行います。
- Googleアナリティクスは本番ビルドでのみ有効化します（`VITE_GA_MEASUREMENT_ID` を設定したビルド。プレビューとローカルでは計測しません）。旧アプリのUA計測は廃止済みのため、新しい計測IDを設定するまで計測しません。
- デプロイにはリポジトリのSecrets `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` が必要です。
  - トークンはCloudflareダッシュボードで「Account > Workers Scripts > 編集」権限を持つカスタムトークンを作成します。
  - アカウントIDはCloudflareダッシュボードのアカウント概要に表示されます。

## 初期セットアップ（このリポジトリをGitHubへ登録するとき）

1. GitHubにリポジトリを作成し、`main` への直接pushを禁止するブランチ保護を設定します。
2. Secretsに `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` を登録します。
3. `feature/*` ブランチからPRを作成し、プレビューURLを確認します。
4. マージして本番デプロイを確認します。

## ドメイン移行の手順

1. 独自ドメインを用意し、Cloudflareにゾーンを作成します。
2. Workersのダッシュボードで `tree-tips` のカスタムドメインを追加します。
3. `src/lib/articles.ts` の `SITE_URL` を独自ドメインに書き換え、記事データを再生成します。
4. `https://<ドメイン>/` でトップ・各記事・canonical・RSSを確認します。
5. 確認できたら、旧Google App Engineのサービスを停止します。

## 旧構成と移行内容

- 旧アプリはGoogle App Engine Standard Environment（Java/JSP、Slim3）で `tree-tips.appspot.com` として配信していました。
- 記事本文・タイトル・説明・カテゴリ・旧URLは自動変換で移行しています。再生成は `tools/migration/convert_legacy.py` を参照してください。
- 次の旧機能は移行していません。
  - アクセス数の集計とランキング（旧Datastoreの閲覧数。ランキングのページも載せていません）
  - はてなブックマーク数の取得・ランキング・カウント表示
  - 広告（Google AdSense・Amazon・楽天・ninja）
  - お問い合わせページ（旧Google App Engineのメール送信）
  - Live Demoのページ
  - ジオコーディングと地図プロット（Google Maps APIキーが必要なため。案内文を表示します）
  - Disqus・zenback・SNS共有ボタン・サイト内検索（Googleサイト検索）
- 次のツールはブラウザ内で動作する形で再実装しています。
  - 文字コードの一括エンコード・デコード（SHIFT_JIS / EUC-JP / UTF-8 / Base64 / SHA1 / MD5）
  - MySQLキャッシュヒット率計算
