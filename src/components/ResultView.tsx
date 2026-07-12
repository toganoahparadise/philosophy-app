// 診断結果の表示コンポーネント。
//
// なぜpage.tsxに直接書かず、独立したコンポーネントに分けるのか：
// 　CLAUDE.mdの設計判断（2026-07-13）にあるとおり、
// 　今は同一ページ内の3フェーズ切り替えで結果を表示するが、
// 　将来「/result/[id]」のような結果共有ページを作る可能性がある。
// 　その際にこのResultViewをそのまま再利用できるよう、
// 　「DiagnosisResultを受け取って表示するだけ」の役割に閉じておく。

import type { DiagnosisResult } from "@/lib/types";
import { MORE_SUPPORT_INFO, SUPPORT_CONTACTS } from "@/lib/supportContacts";

type ResultViewProps = {
  result: DiagnosisResult;
  // 「もう一度診断する」ボタンが押されたときの処理は、
  // フェーズ管理をしている親（page.tsx）側に任せる。
  // ResultView自身は「自分がinput/analyzing/resultのどのフェーズにいるか」を知らなくてよい。
  onReset: () => void;
};

export default function ResultView({ result, onReset }: ResultViewProps) {
  return (
    <div className="w-full max-w-xl text-left">
      {/* 思想家名。誰の視点からの診断なのかを最初に示す */}
      <p className="text-sm font-medium tracking-wide text-zinc-500">
        {result.philosopher} の視点から
      </p>

      {/* narrativeが表示の主役。段落ごとに改行されているので、
          whitespace-pre-line で改行をそのまま画面に反映させる。 */}
      <p className="mt-4 whitespace-pre-line text-base leading-8 text-zinc-800">
        {result.narrative}
      </p>

      {/* CLAUDE.md「2026-07-13：メンタル不調検知時の分岐設計」のcaution判定に対応する表示。
          showSupportInfoがtrueのときだけ、語りの直後に相談窓口の案内を静かに添える。
          診断そのものを変えるわけではないので、目立たせすぎない控えめなトーンにしている。 */}
      {result.showSupportInfo && (
        <div className="mt-6 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-xs leading-5 text-zinc-500">
            もしつらい気持ちが続いているなら、ひとりで抱えず話してみませんか。
          </p>
          <ul className="mt-2 space-y-1">
            {SUPPORT_CONTACTS.map((contact) => (
              <li key={contact.name} className="text-xs text-zinc-500">
                {contact.name}
                {contact.phone ? `：${contact.phone}` : ""}
                （{contact.hours}）
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-zinc-400">
            {MORE_SUPPORT_INFO.label}：
            <a
              href={MORE_SUPPORT_INFO.url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-zinc-600"
            >
              {MORE_SUPPORT_INFO.url}
            </a>
          </p>
        </div>
      )}

      {/* 虚構支配度。数値＋シンプルなバーで視覚的に見せる。
          凝ったグラフは仕様上不要なので、divの幅で表現するだけにとどめる。 */}
      <div className="mt-8 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-medium text-zinc-600">虚構支配度</span>
          <span className="text-2xl font-semibold text-zinc-900">
            {result.illusionPercentage}%
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-200">
          <div
            className="h-full rounded-full bg-zinc-700"
            style={{ width: `${result.illusionPercentage}%` }}
          />
        </div>
      </div>

      {/* CLAUDE.mdの安全面の配慮：虚構度％は厳密な診断ではないことを必ず明記する */}
      <p className="mt-3 text-xs leading-5 text-zinc-400">
        ※
        この虚構度は厳密な診断ではなく、気づきのきっかけとして提示しています。
      </p>

      {/* もう一度診断するボタン。押されたら親（page.tsx）にリセットを依頼する */}
      <div className="mt-8 flex justify-center">
        <button
          type="button"
          onClick={onReset}
          className="rounded-md border border-zinc-300 px-5 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100"
        >
          もう一度診断する
        </button>
      </div>
    </div>
  );
}
