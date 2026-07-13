// 'use client' の指定について：
// このページは useState でフェーズ（入力中／分析中／結果表示）を管理したり、
// ボタンクリックやfetch通信といった「ブラウザ上でのユーザー操作」に反応する必要がある。
// Next.jsのApp Routerではコンポーネントは既定でサーバー側で実行される（Server Component）が、
// useStateやonClickのようなインタラクティブな機能はブラウザ側でしか動かせないため、
// 明示的に「これはクライアント側で動くコンポーネントです」と宣言する必要がある。
"use client";

import { useState } from "react";
import ResultView from "@/components/ResultView";
import CrisisView from "@/components/CrisisView";
import GateScene from "@/components/GateScene";
import type {
  DiagnosisResult,
  DiagnoseApiResponse,
  DiagnoseErrorResponse,
} from "@/lib/types";

// api/diagnoseがエラー時に返すcodeごとの文言。
// 世界観（門の比喩）に沿った表現にすることで、通信エラーの場面でも
// 「診断」という無機質な言葉が出ないようにしている（zhuge-liangの指示）。
// invalid_requestだけはAPIのerror文言をそのまま表示する
// （入力側の問題を具体的に伝える必要があるため）。
function messageForErrorCode(body: DiagnoseErrorResponse | null): string {
  if (!body) {
    // ボディがJSONとして読めなかった場合のフォールバック
    return "門の向こうで何かが起きたようです。もう一度お試しください。";
  }

  switch (body.code) {
    case "limit_reached":
      return "今日はもう、門は開かないようです。また明日、訪ねてきてください。";
    case "rate_limited":
      return "今は門の前が混み合っているようです。少し時間を置いて、もう一度叩いてみてください。";
    case "timeout":
      return "奥からの声が届く前に、霧が濃くなってしまいました。もう一度叩いてみてください。";
    case "invalid_request":
      return body.error;
    case "upstream_error":
    default:
      return "門の向こうで何かが起きたようです。もう一度お試しください。";
  }
}

// 画面には常にこの4つの状態のうちどれか一つだけが表示される。
// CLAUDE.mdの設計判断（2026-07-13）どおり、ページ遷移はせず
// 同一ページ内で表示を出し分けることで、待機演出から結果までを
// 一続きの体験として見せる。
// "crisis" は、CLAUDE.md「2026-07-13：メンタル不調検知時の分岐設計」で追加された
// 第4のフェーズ。希死念慮など深刻な兆候が疑われる入力のときだけこのフェーズになる。
type Phase = "input" | "analyzing" | "result" | "crisis";

export default function Home() {
  // 今どのフェーズにいるか。useStateで管理し、値が変わるたびに再描画される。
  const [phase, setPhase] = useState<Phase>("input");

  // textareaに入力中の悩みのテキスト
  const [concern, setConcern] = useState("");

  // API Routeから返ってきた語りかけの結果。まだ結果が無いのでnullで初期化する。
  const [result, setResult] = useState<DiagnosisResult | null>(null);

  // 通信エラーが起きたときのメッセージ。無ければnull。
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // 送信処理：入力フェーズ→分析中フェーズ→結果フェーズ（またはエラーで入力に戻る）
  async function handleSubmit() {
    // 空文字だけは送信不可にする（文字数による制限はしない、というCLAUDE.mdの方針どおり）
    if (!concern.trim()) {
      return;
    }

    setErrorMessage(null);
    setPhase("analyzing");

    try {
      // フロントからは直接Claude APIやSupabaseを呼ばず、
      // 必ず自前のAPI Route（/api/diagnose）を経由する。
      // これによりAPIキーやDB接続情報がブラウザに露出しない。
      const response = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ concern }),
      });

      if (!response.ok) {
        // エラー時のボディは { error, code } の形（src/lib/types.ts参照）。
        // ボディがJSONとして読めない可能性もゼロではないため、
        // ここでも念のためtry/catchして、読めなくても画面が落ちないようにする。
        let errorBody: DiagnoseErrorResponse | null = null;
        try {
          errorBody = await response.json();
        } catch {
          errorBody = null;
        }
        setErrorMessage(messageForErrorCode(errorBody));
        setPhase("input");
        return;
      }

      // レスポンスは判別可能ユニオン（DiagnosisResult | CrisisResult）。
      // data.status で分岐することで、TypeScriptがブロックごとに
      // 中身の型を自動的に絞り込んでくれる（ナローイングについては
      // src/lib/types.ts のコメントを参照）。
      const data: DiagnoseApiResponse = await response.json();

      if (data.status === "crisis") {
        // 危機時は語りかけの結果を一切保持せず、専用フェーズに切り替えるだけにする。
        setPhase("crisis");
        return;
      }

      setResult(data);
      setPhase("result");
    } catch (error) {
      // fetch自体が失敗した場合（ネットワーク断など）のフォールバック
      console.error(error);
      setErrorMessage(
        "門の向こうで何かが起きたようです。もう一度お試しください。"
      );
      setPhase("input");
    }
  }

  // 「もう一度、門を叩く」ボタンが押されたときの処理。
  // 入力内容・結果をリセットして最初のフェーズに戻す。
  function handleReset() {
    setConcern("");
    setResult(null);
    setErrorMessage(null);
    setPhase("input");
  }

  return (
    // relative + overflow-hidden：GateSceneが絶対配置(inset-0)で全体を覆う背景なので、
    // この要素を「基準となる箱」にしておく（そうしないと画面全体や別の位置基準に
    // 対して配置されてしまう）。bg-zinc-50は、crisisフェーズなどGateSceneを
    // 描画しないときのフォールバック背景色として引き続き機能する。
    // isolate：GateSceneの子は負のz-index（-z-10）で文字より奥に沈めているため、
    // この要素自身でスタッキングコンテキストを作り、負のz-indexの比較基準を
    // ここに固定する（親の背景色より奥に潜ってしまうCSSの落とし穴への対策）。
    <div className="relative isolate flex min-h-screen flex-col items-center justify-center overflow-hidden bg-zinc-50 px-6 py-16 text-center">
      {/* 門の背景演出：危機フェーズ(crisis)では意図的に描画しない。
          依頼メモの方針どおり、門が開いて老人が現れる劇的な演出はcrisis画面に
          持ち込まず、安全側の簡素な表示（既存のbg-zinc-50のまま）に倒す。 */}
      {phase !== "crisis" && <GateScene phase={phase} />}

      {/* タイトルと説明文は、どのフェーズでも共通で表示する。
          アプリ名「無門に至る門」は禅の公案集『無門関』の「大道無門」に由来する（CLAUDE.md参照）。
          GateSceneの門の画像（石の亀裂・苔など）が背後に来ても文字が読めるよう、
          白いにじみ（text-shadow）を薄く添えて可読性を確保している。 */}
      <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 [text-shadow:0_0_12px_rgba(255,255,255,0.8)] sm:text-4xl">
        無門に至る門
      </h1>
      <p className="mt-4 max-w-md text-base leading-7 text-zinc-600 [text-shadow:0_0_10px_rgba(255,255,255,0.8)] sm:text-lg">
        悩みを入力すると、一人の哲学者があなたに語りかけます。
      </p>

      {/* 入力フェーズ：自由記述のtextarea一つだけを置く。
          補助的な選択項目やフォーム分割は仕様上あえて置かない。 */}
      {phase === "input" && (
        <div className="mt-10 w-full max-w-md">
          <textarea
            value={concern}
            onChange={(event) => setConcern(event.target.value)}
            placeholder="同期が昇進して、自分だけ取り残されている気がして眠れない"
            rows={5}
            // stone-tablet：石板風の質感（globals.css参照）。可読性最優先のため
            // ノイズはごく薄く、文字色(text-zinc-800)とのコントラストは十分に確保している。
            className="stone-tablet w-full resize-none rounded-md border border-zinc-400/40 p-4 text-sm text-zinc-800 focus:border-zinc-500 focus:outline-none"
          />

          {errorMessage && (
            <p className="mt-3 text-sm text-red-600">{errorMessage}</p>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={!concern.trim()}
            className="mt-4 w-full rounded-md bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:bg-zinc-300"
          >
            門を叩く
          </button>
        </div>
      )}

      {/* 分析中フェーズ：固定の待機文言＋控えめなアニメーション。
          animate-pulseはTailwind標準のクラスで、要素がゆっくり明滅する演出になる。 */}
      {phase === "analyzing" && (
        <div className="mt-16 animate-pulse text-zinc-600">
          <p className="text-base leading-7 [text-shadow:0_0_10px_rgba(255,255,255,0.8)] sm:text-lg">
            あなたの悩みに、思想家たちが耳を傾けています…
          </p>
        </div>
      )}

      {/* 結果フェーズ：ResultViewに表示を任せる。
          resultはnullではない前提だが、型上はnull許容なのでここでガードする。 */}
      {phase === "result" && result && (
        <div className="mt-10 flex w-full justify-center">
          <ResultView result={result} onReset={handleReset} />
        </div>
      )}

      {/* 危機フェーズ：CrisisViewに表示を任せる。
          語りかけの結果（result）は使わず、完全固定文と相談窓口だけを表示する。 */}
      {phase === "crisis" && (
        <div className="mt-10 flex w-full justify-center">
          <CrisisView onReset={handleReset} />
        </div>
      )}
    </div>
  );
}
