// Supabase（PostgreSQL）へのアクセスをここに閉じ込める。
//
// なぜここに閉じ込めるのか：
// 　CLAUDE.mdの方針どおり、DB接続はAPI Route（サーバー側）でしか行わない。
// 　接続情報（SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY）は"NEXT_PUBLIC_"を
// 　付けない環境変数として保持しており、これによりNext.jsはこの値をブラウザ向けの
// 　バンドルに含めない（サーバー専用の環境変数として扱われる）。
//
// なぜservice role keyを使うのか：
// 　匿名ユーザーのブラウザから直接Supabaseを叩かせない設計のため、
// 　anon keyではなくservice role key（RLSを無視して全アクセスできる強い鍵）を使う。
// 　その代わり、Supabase側の全テーブルでRLSを有効化しポリシーを一切作らないことで
// 　（supabase/schema.sql参照）、万一anon key経由でアクセスされても弾かれる構えにしている。

import { createClient } from "@supabase/supabase-js";
import type { PostgrestError } from "@supabase/supabase-js";
import type { DiagnosisResult } from "@/lib/types";

// 直近24時間の利用回数をカウントする際のウィンドウ（ミリ秒）。
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Supabaseクライアントを都度生成する。
 *
 * なぜモジュール読み込み時（トップレベル）でクライアントを作らないのか：
 * 　トップレベルで`createClient(...)`を呼ぶと、環境変数が未設定の場合に
 * 　このファイルがimportされた瞬間（＝ビルド時のモジュール解決時）にエラーが
 * 　発生しうる。Supabase未設定でもアプリのビルド自体は通したい
 * 　（zhuge-liangの指示）ため、実際にDBへアクセスする関数が呼ばれたタイミング
 * 　でだけ環境変数をチェックし、無ければ明確なエラーを投げる（fail-closed）。
 */
function getSupabaseClient() {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Supabaseの環境変数(SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)が設定されていません"
    );
  }

  return createClient(url, serviceRoleKey);
}

/**
 * Supabase(PostgREST)のエラーを、ログで原因を切り分けられる形の文字列にする。
 *
 * message以外も含めるのは2026-07-14の障害調査の教訓：
 * 　権限エラー(42501)ではhintに「GRANT ... を実行せよ」という対処方法そのものが
 * 　入っていたのに、messageしかログに出していなかったため切り分けに時間がかかった。
 * 　code（Postgresのエラーコード）とhintを併記しておけば、次からはログを見た瞬間に
 * 　エラーの種類と対処が分かる。
 *
 * error.detailsは意図的に含めていない（司馬懿レビューより）：
 * 　detailsには制約違反時などに「実際に挿入しようとした値」が入ることがあり、
 * 　将来テーブルに本文系の列が増えた場合、ログへの個人情報漏えい経路になりうるため。
 * 　「もっと情報が欲しい」となってもdetailsは足さないこと。
 */
function describePostgrestError(error: PostgrestError): string {
  const parts = [error.message];
  if (error.code) parts.push(`code: ${error.code}`);
  if (error.hint) parts.push(`hint: ${error.hint}`);
  return parts.join(" / ");
}

/**
 * 直近24時間にこの匿名ユーザー(user_id)が何回Claudeを呼び出したかを数える。
 * 1日5回の利用回数制限（CLAUDE.md参照）の判定に使う。
 *
 * この関数は例外を投げうる（Supabase接続不可・環境変数未設定など）。
 * route.ts側はこれをcatchして503 + upstream_errorに変換する。
 * 「回数が確認できないなら、確認できるまで通さない」というfail-closedの方針のため、
 * ここでエラーを握りつぶして0件扱いにする、といったことはしない。
 */
export async function countUsageLast24h(userId: string): Promise<number> {
  const supabase = getSupabaseClient();
  const since = new Date(Date.now() - ONE_DAY_MS).toISOString();

  // count: "exact", head: true にすると、行のデータ本体は取得せず
  // 件数だけを数えてくれる（通信量が少なく済む）。
  const { count, error } = await supabase
    .from("usage_logs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since);

  if (error) {
    throw new Error(
      `usage_logsの件数取得に失敗しました: ${describePostgrestError(error)}`
    );
  }

  return count ?? 0;
}

/**
 * usage_logsに1行追加し、「Claudeを1回呼び出した」という事実だけを記録する。
 * crisisの場合もこの関数を呼ぶ（回数制限のカウント対象にする、というユーザー決定）。
 *
 * 失敗してもレスポンス自体は妨げない方針（zhuge-liangの指示）のため、
 * ここでは例外を外に投げず、失敗をconsole.errorに記録するだけにとどめる。
 */
export async function logUsage(userId: string): Promise<void> {
  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase.from("usage_logs").insert({ user_id: userId });
    if (error) {
      console.error("usage_logsへの記録に失敗しました:", describePostgrestError(error));
    }
  } catch (err) {
    console.error("usage_logsへの記録中に例外が発生しました:", err);
  }
}

/**
 * 語りかけの結果をdiagnosesテーブルへ保存する。
 *
 * 引数の型をDiagnosisResultのみに絞っている点が重要（zhuge-liangの指示）：
 * 　CrisisResult型の値を渡そうとするとTypeScriptのコンパイルエラーになる。
 * 　これにより「危機時の入力は保存しない」という方針を、コメントや実装者の注意力に
 * 　頼らず、型システムのレベルで担保している。
 *
 * 保存に失敗しても診断結果自体は呼び出し元に返す設計のため、
 * 失敗時は例外を投げずnullを返す（呼び出し元はidをnullのまま表示すればよい）。
 */
export async function saveDiagnosis(
  userId: string,
  result: DiagnosisResult,
  concernLength: number
): Promise<string | null> {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("diagnoses")
      .insert({
        user_id: userId,
        is_caution: result.isCaution,
        underlying_desire: result.underlyingDesire,
        reality_to_face: result.realityToFace,
        illusion_percentage: result.illusionPercentage,
        illusion_breakdown: result.illusionBreakdown,
        deconstruction_layers: result.deconstructionLayers,
        philosopher_id: result.philosopherId,
        narrative: result.narrative,
        concern_length: concernLength,
      })
      .select("id")
      .single();

    if (error || !data) {
      console.error(
        "diagnosesへの保存に失敗しました:",
        error ? describePostgrestError(error) : "レスポンスにデータがありません"
      );
      return null;
    }

    return data.id as string;
  } catch (err) {
    console.error("diagnosesへの保存中に例外が発生しました:", err);
    return null;
  }
}
