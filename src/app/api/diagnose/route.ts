// 悩みへの語りかけAPI（本実装）
//
// なぜAPI Routeに置くのか：
// 　CLAUDE.mdの方針どおり、AI呼び出し・DB接続はサーバー側（API Route）に
// 　閉じ込める。APIキーやDB接続情報をブラウザに渡さないための必須の分離。
//
// 処理の流れ（CLAUDE.md「2026-07-13：Claude API本実装とSupabase連携の設計」より）：
// 　1. リクエストボディの検証（concernの有無・文字数上限）
// 　2. 開発時のみの合言葉分岐（crisisテスト/cautionテスト）。本番ビルドでは到達不能
// 　3. 匿名Cookie(anon_id)の確認・発行
// 　4. 直近24時間の利用回数チェック（1日5回まで）。Claude呼び出し"前"に行う
// 　5. Claude API呼び出し
// 　6. 呼び出し成功時点でusage_logsに記録（crisisも含めてカウントする）
// 　7. crisisなら、診断を保存せず薄いCrisisResultを返す
// 　8. diagnosisなら、Supabaseに保存（失敗しても診断自体は返す）
// 　9. 数値を0〜100にclampしてレスポンス

import { NextRequest, NextResponse } from "next/server";
import type {
  DiagnoseApiResponse,
  DiagnoseErrorResponse,
  DiagnosisResult,
  CrisisResult,
  IllusionBreakdown,
} from "@/lib/types";
import { diagnoseWithClaude, ClaudeCallError } from "@/lib/claude";
import { countUsageLast24h, logUsage, saveDiagnosis } from "@/lib/supabase";

// 悩みの入力上限。「送信を文字数でブロックしない」という方針とは、
// 通常の悩みの分量では抵触しない範囲の安全弁（極端に長い入力によるコスト濫用対策）。
const MAX_CONCERN_LENGTH = 4000;

// 1日あたりの利用回数上限（ユーザー決定）。
const DAILY_USAGE_LIMIT = 5;

// 匿名Cookieの名前と有効期間（1年）。
const ANON_ID_COOKIE_NAME = "anon_id";
const ANON_ID_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

// 数値を0〜100の範囲に収める。
// Claudeが仕様どおりの範囲で値を返す前提だが、構造化出力はzodで型（整数であること）は
// 保証できても値の範囲（0〜100であること）までは保証できないため、
// レスポンスとして返す・DBに保存する前に必ずここを通す。
function clampTo0To100(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

// レスポンスに匿名Cookieを付与するヘルパー。
// 新規発行した場合だけSet-Cookieする（既存のCookieを毎回書き直す必要はない）。
function withAnonIdCookie(
  response: NextResponse,
  anonId: string,
  isNewlyIssued: boolean
): NextResponse {
  if (isNewlyIssued) {
    response.cookies.set(ANON_ID_COOKIE_NAME, anonId, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: ANON_ID_COOKIE_MAX_AGE_SECONDS,
    });
  }
  return response;
}

// エラーレスポンスを組み立てる小さなヘルパー。
// {error, code} という統一した形（CLAUDE.md参照）を毎回手書きしないためのもの。
function errorResponse(
  error: string,
  code: DiagnoseErrorResponse["code"],
  status: number
): NextResponse {
  return NextResponse.json<DiagnoseErrorResponse>({ error, code }, { status });
}

export async function POST(request: NextRequest) {
  // --- 1. リクエストボディの検証 ---
  // request.json()はボディがJSONとして不正だと例外を投げるためtry/catchする。
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(
      "リクエストボディの形式が正しくありません",
      "invalid_request",
      400
    );
  }

  const concern: string =
    typeof (body as { concern?: unknown })?.concern === "string"
      ? (body as { concern: string }).concern
      : "";

  if (!concern.trim()) {
    return errorResponse("concernが空です", "invalid_request", 400);
  }

  if (concern.length > MAX_CONCERN_LENGTH) {
    return errorResponse(
      `入力は${MAX_CONCERN_LENGTH}字以内にしてください`,
      "invalid_request",
      400
    );
  }

  // --- 2. 開発時のみの合言葉分岐 ---
  // process.env.NODE_ENV === "development" のときだけ有効。
  // next buildで本番ビルドするとNODE_ENVは自動的に"production"になるため、
  // この分岐はビルドレベルで無効化される（本番コードパスには含まれない）。
  // Claude呼び出しもSupabase書き込みも行わない、フロント側の表示確認専用の分岐。
  if (process.env.NODE_ENV === "development") {
    if (concern.includes("crisisテスト")) {
      const crisisResult: CrisisResult = { status: "crisis" };
      return NextResponse.json<DiagnoseApiResponse>(crisisResult);
    }

    if (concern.includes("cautionテスト")) {
      const cautionMockResult: DiagnosisResult = {
        status: "diagnosis",
        id: null,
        isCaution: true,
        philosopherId: "epictetus",
        underlyingDesire: "（開発用モック）他者との比較による承認欲求・競争心",
        realityToFace:
          "（開発用モック）向き合うべき現実のサンプルテキストです。",
        illusionPercentage: 72,
        illusionBreakdown: { money: 20, socialStatus: 80, sns: 30, lawNation: 10 },
        deconstructionLayers: [3, 5],
        narrative:
          "これは開発環境専用のcautionテスト用モックです。窓口情報がResultViewに正しく表示されるかを確認するためのものです。",
      };
      return NextResponse.json<DiagnoseApiResponse>(cautionMockResult);
    }
  }

  // --- 3. 匿名Cookieの確認・発行 ---
  // Cookieの値は利用者側で改ざんできるため、UUID形式であることを検証してから使う。
  // 検証しないままDBに渡すと、Postgresのuuid型でエラーになり回数チェックが常に失敗
  // →fail-closedで常に503、しかもCookieは「既存あり」扱いで再発行されず、
  // その利用者が自己回復できなくなる（司馬懿レビューのWarning対応）。
  // 不正な値は「Cookieなし」として扱い、正しいUUIDを新規発行し直す。
  const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const rawAnonId = request.cookies.get(ANON_ID_COOKIE_NAME)?.value;
  const existingAnonId =
    rawAnonId && UUID_PATTERN.test(rawAnonId) ? rawAnonId : undefined;
  const anonId = existingAnonId ?? crypto.randomUUID();
  const isNewlyIssuedCookie = !existingAnonId;

  // --- 4. 直近24時間の利用回数チェック ---
  let usageCount: number;
  try {
    usageCount = await countUsageLast24h(anonId);
  } catch (err) {
    // Supabase自体が確認できない場合はfail-closed（通さない）。
    // 「回数が分からないなら通す」はコスト防衛の放棄になるため。
    console.error("利用回数の確認に失敗しました:", err);
    return withAnonIdCookie(
      errorResponse(
        "利用状況の確認に失敗しました。しばらくしてからお試しください。",
        "upstream_error",
        503
      ),
      anonId,
      isNewlyIssuedCookie
    );
  }

  if (usageCount >= DAILY_USAGE_LIMIT) {
    return withAnonIdCookie(
      errorResponse(
        "本日の利用回数の上限に達しました",
        "limit_reached",
        429
      ),
      anonId,
      isNewlyIssuedCookie
    );
  }

  // --- 5. Claude API呼び出し ---
  let claudeOutput;
  try {
    claudeOutput = await diagnoseWithClaude(concern);
  } catch (err) {
    if (err instanceof ClaudeCallError) {
      // codeごとに適したHTTPステータスを割り当てる。
      // フロント側は本文のerrorではなくcodeを見て文言を出し分けるため、
      // ここでのerror文言自体はログ・デバッグ用の意味合いが強い。
      // ClaudeCallErrorが実際に持ちうるcodeは rate_limited / timeout / upstream_error の
      // 3種類のみ（src/lib/claude.ts参照）だが、DiagnoseErrorCode型自体は
      // invalid_request / limit_reached も含むため、switchで網羅的に扱う。
      let status: number;
      switch (err.code) {
        case "rate_limited":
          status = 429;
          break;
        case "timeout":
          status = 504;
          break;
        default:
          status = 503;
          break;
      }
      return withAnonIdCookie(
        errorResponse(err.message, err.code, status),
        anonId,
        isNewlyIssuedCookie
      );
    }

    // ClaudeCallError以外の予期しない例外。
    console.error("Claude呼び出し中に予期しないエラーが発生しました:", err);
    return withAnonIdCookie(
      errorResponse(
        "予期しないエラーが発生しました",
        "upstream_error",
        503
      ),
      anonId,
      isNewlyIssuedCookie
    );
  }

  // --- 6. 呼び出し成功時点でusage_logsに記録 ---
  // crisisも含めてカウントする（ユーザー決定：コスト防衛優先）。
  // logUsage自身が失敗を握りつぶす設計なので、ここではawaitするだけでよい。
  await logUsage(anonId);

  // --- 7. crisisなら、診断を保存せず薄いCrisisResultを返す ---
  if (claudeOutput.status === "crisis") {
    const crisisResult: CrisisResult = { status: "crisis" };
    return withAnonIdCookie(
      NextResponse.json<DiagnoseApiResponse>(crisisResult),
      anonId,
      isNewlyIssuedCookie
    );
  }

  // --- 9(前半). 数値を0〜100にclamp ---
  // 保存前に行うことで、DBに保存される値自体も範囲内に収める。
  const illusionBreakdown: IllusionBreakdown = {
    money: clampTo0To100(claudeOutput.illusionBreakdown.money),
    socialStatus: clampTo0To100(claudeOutput.illusionBreakdown.socialStatus),
    sns: clampTo0To100(claudeOutput.illusionBreakdown.sns),
    lawNation: clampTo0To100(claudeOutput.illusionBreakdown.lawNation),
  };
  const illusionPercentage = clampTo0To100(claudeOutput.illusionPercentage);

  // idはこの時点ではまだ確定しない（保存した後でないと分からない）ため、
  // 一旦nullを入れたDiagnosisResultを作る。
  // saveDiagnosis()はこのresult.idフィールド自体は参照しないため、
  // プレースホルダーとして問題ない（型を満たすためだけに必要）。
  const diagnosisWithoutSavedId: DiagnosisResult = {
    status: "diagnosis",
    id: null,
    isCaution: claudeOutput.isCaution,
    underlyingDesire: claudeOutput.underlyingDesire,
    realityToFace: claudeOutput.realityToFace,
    illusionPercentage,
    illusionBreakdown,
    deconstructionLayers: claudeOutput.deconstructionLayers,
    philosopherId: claudeOutput.philosopherId,
    narrative: claudeOutput.narrative,
  };

  // --- 8. Supabaseに保存（失敗しても診断自体は返す） ---
  const savedId = await saveDiagnosis(anonId, diagnosisWithoutSavedId, concern.length);

  const finalResult: DiagnosisResult = {
    ...diagnosisWithoutSavedId,
    id: savedId,
  };

  return withAnonIdCookie(
    NextResponse.json<DiagnoseApiResponse>(finalResult),
    anonId,
    isNewlyIssuedCookie
  );
}
