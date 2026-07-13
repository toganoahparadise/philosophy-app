-- 「無門に至る門」データベーススキーマ
--
-- このファイルをSupabaseプロジェクトのSQL Editorで実行してテーブルを作成する。
-- 手順はsupabase/README.mdを参照。
--
-- 設計方針（CLAUDE.md「2026-07-13：Claude API本実装とSupabase連携の設計」より）：
-- 　・悩みの本文（concern）は一切保存しない。「持たないデータは漏れない」という思想を優先する
-- 　・危機（crisis）判定された入力は保存しない。usage_logsにもcrisisか否かの区別を持たせない
-- 　・全テーブルでRLS（Row Level Security）を有効化し、ポリシーは一切作らない。
-- 　　これにより、anon key（ブラウザに渡りうる鍵）経由でのアクセスは常に拒否される。
-- 　　サーバー側のservice role keyだけがRLSを無視してアクセスできる

-- gen_random_uuid()を使うために必要な拡張機能（Supabaseでは通常デフォルトで有効）
create extension if not exists "pgcrypto";

-- usage_logs：Claude API呼び出し1回につき1行を記録するテーブル。
-- 「1日5回まで」という利用回数制限を、専用のカウンタ変数ではなく
-- この行数を直近24時間分だけ数える方式で判定する（カウンタと実績がズレない設計）。
create table if not exists usage_logs (
  id uuid primary key default gen_random_uuid(),
  -- 匿名Cookie(anon_id)の値。ユーザーを識別する個人情報ではなく、
  -- ブラウザ単位で発行されるランダムなUUIDにすぎない
  user_id uuid not null,
  created_at timestamptz not null default now()
  -- 意図的にこれ以外の列を持たせない。
  -- 「crisisかどうか」の区別（kind列など）も持たせないことで、
  -- 「この利用者が危機判定された」という事実そのものを記録に残さない
);

-- 直近24時間の回数集計（user_id + created_at の絞り込み）が高速に行えるよう、
-- 複合インデックスを張っておく
create index if not exists usage_logs_user_id_created_at_idx
  on usage_logs (user_id, created_at);

alter table usage_logs enable row level security;
-- ポリシーを意図的に作らない：RLSが有効な状態でポリシーが0件だと、
-- anon key経由の全アクセス（SELECT/INSERTを含む）が拒否される。
-- service role keyはRLSそのものをバイパスするため、サーバー側からの読み書きには影響しない。


-- diagnoses：語りかけの結果を保存するテーブル。
-- 悩みの本文(concern)は保存せず、長さ(concern_length)だけを残す
-- （品質検証が必要になった場合も、本文なしでどこまで見えるかで判断する）。
create table if not exists diagnoses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  created_at timestamptz not null default now(),

  -- CLAUDE.mdのcaution判定フラグ。trueの場合、語りの後に窓口情報を添えて表示している
  is_caution boolean not null,

  -- 悩みの背景にある欲求（PROMPT_DESIGN.md §8のunderlyingDesireに対応）
  underlying_desire text not null,

  -- 向き合うべき現実（同realityToFace）
  reality_to_face text not null,

  -- 虚構支配度の総合スコア（0〜100）
  illusion_percentage int not null,

  -- カテゴリ別内訳（money / socialStatus / sns / lawNation）。
  -- 列を4つに分けず、構造ごとjsonbで保存する
  -- （将来カテゴリが増減してもマイグレーション不要にするため）
  illusion_breakdown jsonb not null,

  -- 「六つの解体」のうち効いていた層の番号配列（例: {3,5}）。内部データのみでUIには出さない
  deconstruction_layers int[] not null,

  -- 選ばれた思想家のid（src/lib/philosophers.tsのidと対応する）
  philosopher_id text not null,

  -- 一つの語りとしてまとめた本文
  narrative text not null,

  -- 悩み本文は保存しないが、長さだけは記録しておく
  -- （「浅い入力に対する語りの質」を、本文なしでも文字数との対応関係で見られるようにするため）
  concern_length int not null
);

-- 将来「このユーザーが過去に何回利用したか」等の集計を行う場合に備えたインデックス
create index if not exists diagnoses_user_id_created_at_idx
  on diagnoses (user_id, created_at);

alter table diagnoses enable row level security;
-- こちらもusage_logsと同様、ポリシーを意図的に作らない


-- service_roleへのテーブル権限（GRANT）
--
-- RLSとGRANTは別レイヤーの仕組みで、service role keyはRLSをバイパスできても、
-- テーブルへの基本権限（GRANT）が無ければ "permission denied"(42501) で弾かれる。
-- 通常はSupabaseのデフォルト権限設定によりテーブル作成時に自動付与されるが、
-- このプロジェクトでは付与されておらず、実際に42501エラーが発生した（2026-07-14の障害）。
-- 環境差に依存しないよう、明示的に付与しておく。
--
-- アプリのコードが現在使うのはselectとinsertだけだが、障害対応などで
-- ダッシュボードから手動で行を修正・削除する運用に備えて、あえて4権限を付与している
-- （service_roleはもともとRLSをバイパスする管理用の鍵であり、権限を絞る意味が薄い）。
grant select, insert, update, delete on usage_logs to service_role;
grant select, insert, update, delete on diagnoses to service_role;

-- 今後このスキーマにテーブルを追加したときも、同じ権限が自動で付くようにしておく
-- （新テーブルのたびにGRANT文を書き忘れて同じ障害を繰り返さないための予防策）。
--
-- 注意（司馬懿レビューより）：ALTER DEFAULT PRIVILEGESは「指定したロールが今後作成する
-- テーブル」にしか効かない。このプロジェクトはSQL Editor（postgresロール）でSQLを流す
-- 運用なので `for role postgres` を明示している。将来Supabase CLIのマイグレーション等、
-- 別ロールでテーブルを作る経路に切り替えた場合はこの一文が効かないため、
-- そのロール向けに同様の設定（または都度の個別GRANT）が必要になる。
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to service_role;
