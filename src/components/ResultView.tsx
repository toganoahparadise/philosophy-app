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
    // bg-white/70 backdrop-blur-md：CLAUDE.md「2026-07-14：結果画面のデザイン見直し」の決定により、
    // 以前の bg-white/85 backdrop-blur-sm から透過度を上げた。ただし老人のシルエットが見える主因は
    // 透過度そのものではなく「カードの配置が老人のちょうど真上に来ていたこと」だったため、
    // 本命の対策はカード開始位置を下げること（page.tsx側でmt-[42vh]相当を指定）であり、
    // ここでの透過強化はあくまで補助的な調整。
    // 　カード上端に透明→白のグラデーションを重ねるのは、GateSceneの背景とカードの境界を
    // 　ぱきっとした直線ではなく滲むように見せ、「奥の空間から語りが立ち上がってくる」印象を出すため。
    <div className="relative w-full max-w-xl overflow-hidden rounded-2xl bg-white/70 p-6 text-left shadow-sm backdrop-blur-md sm:p-8">
      {/* カード上端のグラデーション。pointer-events-noneでクリック等の操作を妨げないようにする。
          absoluteで独立させているのでカード内のスクロールやレイアウトには影響しない。 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-white/80 to-transparent"
      />

      {/* 思想家名。誰の視点からの語りかけなのかを最初に示す。
          wrap-phrase：短い一文なので、行のバランスを取りつつ文節単位で折り返す
          （globals.css参照。対応ブラウザのみ効果があるプログレッシブエンハンスメント）。 */}
      <p className="wrap-phrase text-sm font-medium tracking-wide text-zinc-600">
        {philosopher
          ? `${philosopher.name}（${philosopher.school}）の視点から`
          : "ある哲学者の視点から"}
      </p>

      {/* narrativeが表示の主役。段落ごとに改行されているので、
          whitespace-pre-line で改行をそのまま画面に反映させる。
          思想家の共鳴コメントや解放への示唆（旧philosopherComment・旧suggestion）も
          このnarrativeの中に一つの語りとして吸収されている。
          font-mincho：「声＝しっぽり明朝」（CLAUDE.md参照）。ここが哲学者の語りそのものにあたるため、
          道具（ボタン等）と区別してしっぽり明朝を当てる。
          font-medium：「本文はMediumウェイト（500）で表示する」という決定を明示する
          （司馬懿レビュー対応。指定なしだとブラウザのウェイト解決任せになり、
          読み込みウェイト構成を将来変えたときに意図せず細く/太くなりうる）。
          wrap-body：長文向けの折り返し調整（globals.css参照）。 */}
      <p className="font-mincho wrap-body mt-4 whitespace-pre-line text-base font-medium leading-8 text-zinc-800">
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
            ここでは表示しない。
            text-zinc-500→600：CLAUDE.md「2026-07-14」の決定により、カード背景を
            bg-white/70まで透過させた分、薄い文字色のままだと背景が透けて読みにくくなるため
            一段濃くしてコントラストを補っている。 */}
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600">
          <span>お金 {result.illusionBreakdown.money}%</span>
          <span>肩書き {result.illusionBreakdown.socialStatus}%</span>
          <span>SNS {result.illusionBreakdown.sns}%</span>
          <span>制度・世間 {result.illusionBreakdown.lawNation}%</span>
        </div>

        {/* CLAUDE.mdの安全面の配慮：この数字が厳密な測定ではないことを必ず明記する。
            「診断」という言葉は使わず、語りかけの世界観に沿った表現にする。
            text-zinc-400→500：上記と同じ理由（カード透過に伴うコントラスト調整）。 */}
        <p className="mt-3 text-xs leading-5 text-zinc-500">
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
            {/* wrap-anywhere（Tailwind標準ユーティリティ）：overflow-wrap: anywhereを指定する。
                URLは単語区切りが無く長く続く文字列なので、これが無いとスマホ幅などで
                カードからはみ出してレイアウトが崩れることがある。 */}
            <a
              href={MORE_SUPPORT_INFO.url}
              target="_blank"
              rel="noopener noreferrer"
              className="wrap-anywhere underline hover:text-zinc-600"
            >
              {MORE_SUPPORT_INFO.url}
            </a>
          </p>
        </div>
      ) : (
        // font-mincho：世界観文言（「声」）としてしっぽり明朝を当てる（CLAUDE.md参照）。
        // wrap-phrase：短い一文なので文節単位で折り返す。
        // text-zinc-500：カード透過に伴うコントラスト調整（400のままだと薄すぎるため一段濃くした）。
        // italicは使わない（司馬懿レビュー対応）：しっぽり明朝はイタリック体を持たず、
        // ブラウザが機械的に傾けた「合成斜体」になって和文では不自然に見えるため、
        // 強調は字間（tracking-wider）に委ねる。
        <p className="font-mincho wrap-phrase mt-8 text-center text-sm tracking-wider text-zinc-500">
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
