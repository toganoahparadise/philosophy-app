// 危機時（crisis）専用の画面。
//
// なぜAIの生成物を一切表示しないのか：
// 　CLAUDE.mdの方針どおり、危機時のメッセージは完全固定文にする。
// 　希死念慮など深刻な兆候が疑われる場面でAIに文章を生成させると、
// 　内容の品質を保証できず、リスクが利益を上回るため。
//
// なぜトーンに気をつけるのか：
// 　拒絶や説教に感じられると、かえって相談から遠ざけてしまう可能性がある。
// 　短く寄り添う言葉で、専門の窓口につなぐことだけを目的にする。

import { MORE_SUPPORT_INFO, SUPPORT_CONTACTS } from "@/lib/supportContacts";

type CrisisViewProps = {
  // 「入力画面に戻る」ボタンが押されたときの処理。
  // 再診断を煽らないよう、ボタンの文言も控えめにする。
  onReset: () => void;
};

export default function CrisisView({ onReset }: CrisisViewProps) {
  return (
    <div className="w-full max-w-md text-left">
      {/* 完全固定文のメッセージ。診断結果やAIが生成した文章は一切含まない。 */}
      <p className="text-base leading-8 text-zinc-800">
        いま書いてくださった言葉は、哲学の視点で語ってよいものではないと感じました。診断よりも先に、あなたの安全を大切にしてほしいです。ひとりで抱えず、下の窓口で話してみてください。
      </p>

      {/* 相談窓口の一覧。SUPPORT_CONTACTSはsrc/lib/supportContacts.tsで固定管理しているデータ。 */}
      <div className="mt-6 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
        <ul className="space-y-3">
          {SUPPORT_CONTACTS.map((contact) => (
            <li key={contact.name}>
              <p className="text-sm font-medium text-zinc-900">
                {contact.name}
              </p>
              {contact.phone && (
                <p className="text-sm text-zinc-700">{contact.phone}</p>
              )}
              <p className="text-xs text-zinc-500">{contact.hours}</p>
            </li>
          ))}
        </ul>

        <p className="mt-4 border-t border-zinc-200 pt-3 text-xs text-zinc-500">
          {MORE_SUPPORT_INFO.label}
          <br />
          <a
            href={MORE_SUPPORT_INFO.url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-zinc-700"
          >
            {MORE_SUPPORT_INFO.url}
          </a>
        </p>
      </div>

      {/* 再診断を煽る文言（「もう一度診断する」等）にはせず、
          あくまで入力画面へ戻るだけの控えめなボタンにする。 */}
      <div className="mt-8 flex justify-center">
        <button
          type="button"
          onClick={onReset}
          className="rounded-md border border-zinc-300 px-5 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100"
        >
          入力画面に戻る
        </button>
      </div>
    </div>
  );
}
