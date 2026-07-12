// 'use client' の指定について：
// このページは useState でフェーズ（入力中／分析中／結果表示）を管理したり、
// ボタンクリックやfetch通信といった「ブラウザ上でのユーザー操作」に反応する必要がある。
// Next.jsのApp Routerではコンポーネントは既定でサーバー側で実行される（Server Component）が、
// useStateやonClickのようなインタラクティブな機能はブラウザ側でしか動かせないため、
// 明示的に「これはクライアント側で動くコンポーネントです」と宣言する必要がある。
"use client";

import { useState } from "react";
import ResultView from "@/components/ResultView";
import type { DiagnosisResult } from "@/lib/types";

// 画面には常にこの3つの状態のうちどれか一つだけが表示される。
// CLAUDE.mdの設計判断（2026-07-13）どおり、ページ遷移はせず
// 同一ページ内で表示を出し分けることで、待機演出から結果までを
// 一続きの体験として見せる。
type Phase = "input" | "analyzing" | "result";

export default function Home() {
  // 今どのフェーズにいるか。useStateで管理し、値が変わるたびに再描画される。
  const [phase, setPhase] = useState<Phase>("input");

  // textareaに入力中の悩みのテキスト
  const [concern, setConcern] = useState("");

  // API Routeから返ってきた診断結果。まだ結果が無いのでnullで初期化する。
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
        throw new Error("診断に失敗しました");
      }

      const data: DiagnosisResult = await response.json();
      setResult(data);
      setPhase("result");
    } catch (error) {
      // 通信エラー時は入力フェーズに戻し、簡単なメッセージを表示する
      console.error(error);
      setErrorMessage(
        "診断中にエラーが発生しました。もう一度お試しください。"
      );
      setPhase("input");
    }
  }

  // 「もう一度診断する」ボタンが押されたときの処理。
  // 入力内容・結果をリセットして最初のフェーズに戻す。
  function handleReset() {
    setConcern("");
    setResult(null);
    setErrorMessage(null);
    setPhase("input");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-6 py-16 text-center">
      {/* タイトルと説明文は、どのフェーズでも共通で表示する */}
      <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
        哲学診断
      </h1>
      <p className="mt-4 max-w-md text-base leading-7 text-zinc-600 sm:text-lg">
        悩みを入力すると、哲学者の視点からあなたの悩みの背景を映し出します。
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
            className="w-full resize-none rounded-md border border-zinc-300 bg-white p-4 text-sm text-zinc-800 shadow-sm focus:border-zinc-500 focus:outline-none"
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
            診断する
          </button>
        </div>
      )}

      {/* 分析中フェーズ：固定の待機文言＋控えめなアニメーション。
          animate-pulseはTailwind標準のクラスで、要素がゆっくり明滅する演出になる。 */}
      {phase === "analyzing" && (
        <div className="mt-16 animate-pulse text-zinc-600">
          <p className="text-base leading-7 sm:text-lg">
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
    </div>
  );
}
