// トップページ（仮実装）
// フェーズBの時点では「入力→AI分析→結果表示」の機能はまだ実装しない。
// まずはアプリの世界観が伝わる最低限のタイトルと説明文だけを置き、
// 画面全体のレイアウト（中央寄せ）が機能することを確認する。
export default function Home() {
  return (
    // flex + items-center + justify-center で、画面の中央にコンテンツを配置する
    // min-h-screen で、コンテンツが少なくても画面の高さいっぱいを使うようにする
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-6 text-center">
      {/* アプリの仮タイトル。派手にせず、思想・内省をイメージした落ち着いた見た目にする */}
      <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
        哲学診断
      </h1>

      {/* アプリの一言説明。mt-4で見出しとの間に余白を空け、max-wで読みやすい幅に制限する */}
      <p className="mt-4 max-w-md text-base leading-7 text-zinc-600 sm:text-lg">
        悩みを入力すると、哲学者の視点からあなたの悩みの背景を映し出します。
      </p>
    </div>
  );
}
