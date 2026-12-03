# データ入力・管理

実記録は本人の指定内容だけを追記します。UTF-8（BOM可）、カンマ区切り。カンマ・引用符・改行を含む値は二重引用符で囲み、内部の引用符は二重にします。
本人の指定と出典・公開条件の確認後に追記します。自動検証は形式を調べるもので、掲載許可を保証しません。

## problems.csv

| 列 | ルール |
| --- | --- |
| problem_id | 永続ID。英大文字・数字・ハイフン・下線、最大80文字。再利用しない |
| version | 初版1。訂正は同じIDの全列を新しい行にコピーし2、3…と追記 |
| learning_source | 学習出典・資格名。制限時は問題を特定できない表記 |
| platform | サービス／提供者名。非該当は独自学習等 |
| source_type | original / official_public / restricted_concept |
| official_url | ヒントのない公開可能な公式HTTPS URL。なければ空欄 |
| concepts | 一般概念。複数は縦棒区切り。空要素・重複不可 |
| difficulty | beginner / intermediate / advanced。未合意は空欄 |
| target_seconds | 現在の目標。正の整数秒、未指定は空欄 |
| registration_basis | user_wrong / user_weak（本人が指定した誤答／弱点） |
| publication_status | originalはoriginal、official_publicはallowed、restricted_conceptはmetadata_only |
| rights_checked_on | 公開条件を実際に確認した日 YYYY-MM-DD |
| rights_note | 確認条件・掲載範囲。問題の制限情報や答えは書かない |

originalには公式問題の転載でない独立自作であることを明記します。
official_publicは公式公開問題への参照区分で、転載許可ではありません。安全な公式URLが必須です。
問題固有URLがヒントを含むならCSVには安全な公式トップページ等を、固有URLはsources.mdに記載します。
restricted_conceptは一般概念のみ。原文・解答・制限された識別情報はどのファイルにも保存しません。

## review_log.csv

| 列 | ルール |
| --- | --- |
| record_id | 一意の記録ID。問題IDと同じ文字ルール |
| supersedes_id | 通常は空欄。入力訂正は置き換える最新の記録ID |
| problem_id | 台帳に存在するID |
| round | 初回0、再試行1、2…連番。解説後の再作成も含むが独立復習とは限らない |
| solved_on | 実際の実施日 YYYY-MM-DD。問題ごとに回数順で日付を戻さない |
| target_seconds | その回の目標。正の整数秒、未指定は空欄。過去値を変更しない |
| elapsed_seconds | 実測した正の整数秒。未計測は空欄。0は使わない |
| correct | true / false / unknown |
| hint_used | true / false / unknown。解説を見た再実装もtrue |
| next_review_on | 本人の指定日。未指定は空欄、実施日より前は不可 |

初回誤答の後に解説を見て解けた場合、falseをtrueに変更せず次の回数へ追記します。
入力誤りのみ、新record_idとsupersedes_idで同じ問題・同じ回数の訂正行を追記します。
訂正の訂正は直前の有効IDを参照。分岐は禁止。集計は末端のみを採用し、古い行は保持します。
回数の欠番や別問題への付け替えは自動修正せず、原因を確認して本人に相談します。
次回日付だけ変更するときも最新試行の訂正行を追記します。

## 日々の運用

受け取る項目はID、日付、目標秒数、実測秒数、正誤、ヒント使用、次回予定です。
既知IDと次の回数はCSVで確認し、未提供の実測値や日付を推測しません。
Markdownには原因・改善点だけを記載し、初回日付を含む数値履歴を複製しません。

```text
npm test
npm run build
npm run check:append -- BASE_SHA
```

最後はGitチェックアウトで変更前SHAを指定します。PRのCIもbaseと比較し、旧行の削除・上書き・並べ替えを拒否します。
管理者は保護ブランチで「Validate learning dashboard / check」を必須にできます。
秘密を誤って公開した場合は通常の訂正をせず、公開停止・履歴削除の判断を本人に求めます。

## 支援を受けた試行

解説後の再作成は correct=true / hint_used=true。初回のヒント有無が不明ならunknown。独立再試行はround>0かつhint_used=false、独立再試行成功はさらにcorrect=trueのときだけです。時間の合計は各段階の秒数を加算し、合計行を追加しません。
CSVの列順・列名と既存IDは維持しています。空の目標を0秒として描画・判定しません。rights_checked_onは確認作業の日であり、転載許可が得られた日とは限りません。
