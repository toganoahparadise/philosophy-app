# Supabaseセットアップ手順

このアプリは、利用回数の管理（`usage_logs`）と語りかけ結果の保存（`diagnoses`）に
Supabase（PostgreSQL）を使う。以下の手順で準備する。

## 1. Supabaseプロジェクトを作成する

1. https://supabase.com/ にアクセスし、アカウント作成・ログインする
2. 「New project」から新しいプロジェクトを作成する（リージョンは Tokyo (Northeast Asia) がおすすめ）

## 2. テーブルを作成する

1. 作成したプロジェクトのダッシュボードで、左メニューから「SQL Editor」を開く
2. 「New query」を選び、このリポジトリの `supabase/schema.sql` の中身をすべてコピーして貼り付ける
3. 「Run」で実行する（`usage_logs` と `diagnoses` の2テーブルが作成される）

`schema.sql` は再実行しても安全（冪等）なので、すでにテーブルを作成済みのプロジェクトで
権限エラー（`permission denied for table ...` / code 42501）が出る場合は、
ファイル全体をもう一度実行すれば末尾のGRANT文だけが効いて解消する。

## 3. 接続情報を`.env.local`に設定する

1. ダッシュボードの「Project Settings」→「API」を開く
2. 「Project URL」をコピーし、`.env.local` の `SUPABASE_URL` に設定する
3. 「Project API keys」の中の「service_role」キーをコピーし、
   `.env.local` の `SUPABASE_SERVICE_ROLE_KEY` に設定する
   - **anon key ではなく service_role key を使うこと**（このアプリはブラウザから直接
     Supabaseへアクセスさせず、必ずサーバー側のAPI Route経由でアクセスする設計のため）
   - service_role key は強い権限を持つ秘密鍵なので、絶対にリポジトリにコミットしない
     （`.gitignore` で `.env*` は除外済み）

`.env.local` が無ければ、`.env.example` をコピーして作成する。

## 4. 動作確認

上記を設定した状態でアプリを起動し、悩みを送信してみる。
`usage_logs` テーブルに1行、通常の語りかけであれば `diagnoses` テーブルにも1行、
それぞれ増えていればSupabase連携は成功している。

危機（crisis）判定の場合、悩みの内容・診断結果は一切保存されない（`diagnoses` に行は増えない）。
ただし**利用回数の記録（`usage_logs`）には crisis でも1行追加される**（回数にカウントする、
というユーザー決定。CLAUDE.md参照）。`usage_logs` の行には本文も「crisisだったか」の区別も
含まれないため、この記録から危機判定の事実を辿ることはできない。

## 補足（プライバシーと開発時の注意）

- `diagnoses` の `narrative`（AIが生成した語り）には、悩みの内容が間接的に反映される。
  「悩み本文（concern）は保存しない」設計だが、**narrative から悩みの内容がある程度推測できる**
  ことは意識しておくこと（「本文を保存していないから完全に匿名」ではない）
- 匿名Cookie（anon_id）は `secure: true` 属性付きのため、`localhost` 以外のホスト名や
  IPアドレスでHTTP接続して開発すると Cookie が保存されず、毎回新規発行になる場合がある。
  ローカル開発は `http://localhost:3000` で行うこと（localhostは主要ブラウザがsecureの例外扱い）
