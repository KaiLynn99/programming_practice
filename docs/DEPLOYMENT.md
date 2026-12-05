# GitHub Pages 設定・運用

## 初回（ユーザーレビュー後）

1. PR #1の差分とチェックを確認。自動マージは行いません。
2. Settings → Pages → Build and deployment → Sourceを **GitHub Actions** に設定。
3. 必要ならSettings → Environments → github-pagesで配信ブランチをmainに限定。
4. レビュー後にmainへマージ。pages.ymlが検証・ビルド・配信します。手動実行もmainのみ。
5. Actionsの「Deploy learning dashboard」成功とpage_urlを確認。想定URLは https://KaiLynn99.github.io/programming_practice/ ですが、成功までは公開済みと扱いません。

PRブランチでは検証だけを行います。この作業では設定変更・初回公開・マージは実施しません。

## 配信と更新

Node.js 22以上、外部npm依存なし。npm run buildで_siteに画面と2つのCSV、登録済みの問題専用ページを生成します。
問題ページはdocs/problem-links.jsに登録したproblems.mdの該当ID節のみです。HTMLはテキストとしてエスケープします。
解答・出典文書・テストは配信しません。生成物はGitに保存せず毎回再構築します。
CSV追記 → PR → レビュー → mainへマージ → 配信成功 → ページ再読み込みで更新します。
画面の再読込ボタンも利用可能。CSVはcache:no-storeで取得。グラフの手作業は不要ですが、開いた画面へ自動プッシュはしません。

## ローカル確認

```text
npm test
npm run build
python -m http.server 8000 --directory _site
```

http://localhost:8000/ を開きます。file://ではCSVとWorkerが動きません。
合成データはtests/fixturesで生成し、別の一時プレビューだけで使います。data/にはコピーしません。

## エラー対応

- CSVエラー：表示されたIDと項目を確認。旧行を変更せず訂正手順へ。
- 404：Pages Sourceと配信成功を確認。docsからのブランチ配信ではなくActionsを使用。
- Workerエラー：HTTP(S)、JSのMIME型、モジュールWorker対応ブラウザーを確認。
- 権限エラー：deployにpages:write、id-token:write、github-pages環境が必要。
- 更新されない：main更新、Actions成功、画面再読込を順に確認。

[GitHub公式のカスタムワークフロー](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)と[公開元の設定](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)を2026-12-03に確認。

## Python 実習のローカル確認

`npm run build` は従来のダッシュボードをルートに、実習用の許可ファイルだけを `_site/practice/` に配置します。実習の入口は `./practice/` です。個人教材、バックアップ、端末で実行する非公開テストをリポジトリに追加しないでください。公開デモには専用の DEMO- ID を使用します。

実習のPythonは配布したPyodideを使い、毎回新しいWorkerで実行します。親ページが固定のランタイム資産を読み込み、allow-scriptsのみのsandboxフレームへ渡します。ビルドはブローカーのハッシュを含むCSP付きHTMLを生成します。Workerに渡す利用者データは、その回の提出コードと標準入力だけです。実習からGitHub APIへの書き込みはありません。

端末への記録保持は明示的な選択が必要です。同一オリジンの他のページとlocalStorageを共有するため、共有端末ではタブ内で扱い、必要な記録だけを終了前にJSONで保管してください。公開統計に反映する場合はこれまで通り本人が公開用CSVを確認し、ID・round・訂正履歴を照合します。公開済みのroundから続けるための開始値はビルド時に生成し、個人の学習日・成績には数えません。
