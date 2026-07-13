// 語りかけ結果の表示コンポーネント。
//
// なぜpage.tsxに直接書かず、独立したコンポーネントに分けるのか：
// 　CLAUDE.mdの設計判断（2026-07-13）にあるとおり、
// 　今は同一ページ内の3フェーズ切り替えで結果を表示するが、
// 　将来「/result/[id]」のような結果共有ページを作る可能性がある。
// 　その際にこのResultViewをそのまま再利用できるよう、
// 　「DiagnosisResultを受け取って表示するだけ」の役割に閉じておく。

import type { DiagnosisResult } from "@/lib/types";
import { getPhilosopherById } from "@/lib/philosophers";
import { MORE_SUPPORT_INFO, SUPPORT_CONTACTS } from "@/lib/supportContacts";

type ResultViewProps = {
  result: DiagnosisResult;
  // 「もう一度、門を叩く」ボタンが押されたときの処理は、
  // フェーズ管理をしている親（page.tsx）側に任せる。
  // ResultView自身は「自分がinput/analyzing/resultのどのフェーズにいるか」を知らなくてよい。
  onReset: () => void;
};

export default function ResultView({ result, onReset }: ResultViewProps) {
  // philosopherIdから思想家の表示情報（名前・学派）を引く。
  // AIが返すidは必ずphilosophers.tsのリスト内のものである前提だが、
  // 万一リストに無いidが返ってきても画面が壊れないよう、
  // 見つからない場合のフォールバック文言を用意しておく。
  const philosopher = getPhilosopherById(result.philosopherId);

  return (
    // bg-white/85 backdrop-blur-sm：門が開いた奥の空間・老人のシルエット（GateScene）を
    // 背景に語りの文章を重ねて表示するため、板のような半透明の下地を敷いて可読性を確保する。
    // 完全な不透明にしないのは、背景の演出が透けて見えることで「その場で語りかけられている」
    // 一体感を残すため。
    <div className="w-full max-w-xl rounded-2xl bg-white/85 p-6 text-left shadow-sm backdrop-blur-sm sm:p-8">
      {/* 思想家名。誰の視点からの語りかけなのかを最初に示す */}
      <p className="text-sm font-medium tracking-wide text-zinc-500">
        {philosopher
          ? `${philosopher.name}（${philosopher.school}）の視点から`
          : "ある哲学者の視点から"}
      </p>

      {/* narrativeが表示の主役。段落ごとに改行されているので、
          whitespace-pre-line で改行をそのまま画面に反映させる。
          思想家の共鳴コメントや解放への示唆（旧philosopherComment・旧suggestion）も
          このnarrativeの中に一つの語りとして吸収されている。 */}
      <p className="mt-4 whitespace-pre-line text-base leading-8 text-zinc-800">
        {result.narrative}
      </p>

      {/* 虚構支配度。PROMPT_DESIGN.md §7の自己矛盾の引き受けと同じ考え方で、
          ％はあくまで語りが差し出す一つの方便であり、測定値ではない。
          そのため大きなメーターや円グラフのような「測定装置」的な見せ方は避け、
          テキスト中心の控えめな見せ方にとどめている。 */}
      <div className="mt-8 border-t border-zinc-200 pt-6">
        <p className="text-2xl font-medium text-zinc-700">
          虚構支配度 {result.illusionPercentage}%
        </p>

        {/* カテゴリ別内訳（PROMPT_DESIGN.md §10：UIに表示する対象）。
            deconstructionLayers（六つの解体のどれが効いているか）は内部データのみのため、
            ここでは表示しない。 */}
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
          <span>お金 {result.illusionBreakdown.money}%</span>
          <span>肩書き {result.illusionBreakdown.socialStatus}%</span>
          <span>SNS {result.illusionBreakdown.sns}%</span>
          <span>制度・世間 {result.illusionBreakdown.lawNation}%</span>
        </div>

        {/* CLAUDE.mdの安全面の配慮：この数字が厳密な測定ではないことを必ず明記する。
            「診断」という言葉は使わず、語りかけの世界観に沿った表現にする。 */}
        <p className="mt-3 text-xs leading-5 text-zinc-400">
          ※ この数字は測定値ではなく、気づきのきっかけです。
        </p>
      </div>

      {/* CLAUDE.md「2026-07-13：メンタル不調検知時の分岐設計」のcaution判定に対応する表示。
          isCautionがtrueのときだけ、語りの直後に相談窓口の案内を静かに添える。
          語りの内容自体を変えるわけではないので、目立たせすぎない控えめなトーンにしている。

          isCautionがfalseのとき（通常時）だけ、末尾に固定の一文「この門もまた、幻である。」を置く
          （PROMPT_DESIGN.md §7）。窓口案内という現実の助けの直後に、その確かさまで
          相対化して読めてしまう一文を並べないよう、caution時はこの一文を表示しない。 */}
      {result.isCaution ? (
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
      ) : (
        <p className="mt-8 text-center text-sm italic text-zinc-400">
          この門もまた、幻である。
        </p>
      )}

      {/* もう一度、門を叩くボタン。押されたら親（page.tsx）にリセットを依頼する */}
      <div className="mt-8 flex justify-center">
        <button
          type="button"
          onClick={onReset}
          className="rounded-md border border-zinc-300 px-5 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100"
        >
          もう一度、門を叩く
        </button>
      </div>
    </div>
  );
}
