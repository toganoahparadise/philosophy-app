// 「無門に至る門」の背景演出コンポーネント。
//
// 何をするコンポーネントか：
// 　page.tsx の3フェーズ（入力中／分析中／結果表示）に合わせて、
// 　閉じた石の門が左右に開き、奥の空間と老人のシルエットが現れる、という
// 　一連のビジュアルを背景として描画する。
//
// なぜ page.tsx に直接書かず、独立コンポーネントに分けるのか：
// 　ResultView / CrisisView と同じ考え方で、「見た目の演出」と
// 　「フェーズ管理のロジック」を分離しておくと、後で演出だけを調整したいときに
// 　page.tsx を触らずに済む。
//
// なぜ crisis フェーズを受け取らないのか（型に含めていない）：
// 　依頼メモの方針どおり、危機時にはこの劇的な演出（門が開き、老人が現れる）を
// 　一切見せない。page.tsx 側で「phaseがcrisisのときはこのコンポーネント自体を
// 　描画しない」という制御をすることで、「crisisのときは演出を引き継がない」ことを
// 　型のレベルでも表現している（そもそもcrisisという値を渡せない）。
"use client";

import Image from "next/image";

export type GateScenePhase = "input" | "analyzing" | "result";

type GateSceneProps = {
  phase: GateScenePhase;
};

// 3枚の素材はすべて同じトリミング範囲（scripts/process-gate-images.js参照）から
// 書き出しているため、幅・高さの比率が揃っている。ここで揃えておくことで、
// 門が開いたときに奥の空間・老人の位置がズレて見えるのを防いでいる。
const HALF_WIDTH = 960;
const FULL_WIDTH = 1920;
const IMAGE_HEIGHT = 1376;

export default function GateScene({ phase }: GateSceneProps) {
  // 「入力中」以外はすべて門が開いた状態として扱う
  const isOpen = phase !== "input";
  // 奥の空間（gate-inside）は、門が開き始める分析中の時点から薄く見えてよい
  const showInside = phase !== "input";
  // 老人のシルエットは、結果が出そろう結果フェーズになってから現れる
  const showElder = phase === "result";

  return (
    // aria-hidden：あくまで演出のための背景画像であり、内容を伝える要素ではないため、
    // スクリーンリーダーには読み上げさせない（実際の内容はh1やResultViewの文章が担う）。
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-zinc-200"
    >
      {/* 一番奥のレイヤー：門の向こう側の空間。
          常にDOM上には置いておき、opacityだけで見え隠れさせる
          （表示・非表示をdisplay:noneで切り替えるとフェードが効かなくなるため）。 */}
      <div
        className={`absolute inset-0 transition-opacity duration-[1500ms] ease-in-out motion-reduce:transition-none ${
          showInside ? "opacity-100" : "opacity-0"
        }`}
      >
        <Image
          src="/images/gate-inside.webp"
          alt=""
          width={FULL_WIDTH}
          height={IMAGE_HEIGHT}
          className="h-full w-full object-cover"
        />
      </div>

      {/* 老人のシルエット。奥の空間より手前・門の扉より奥に置く。 */}
      <div
        className={`absolute inset-0 transition-opacity duration-[2000ms] ease-in-out motion-reduce:transition-none ${
          showElder ? "opacity-100" : "opacity-0"
        }`}
      >
        <Image
          src="/images/elder-silhouette.webp"
          alt=""
          width={FULL_WIDTH}
          height={IMAGE_HEIGHT}
          className="h-full w-full object-cover"
        />
      </div>

      {/* 一番手前のレイヤー：閉じた門（左右2枚）。
          transform（translate）だけで開閉を表現する。
          width/leftなどレイアウトに影響するプロパティは使わない
          （ブラウザの再レイアウト計算が走らず、GPU合成だけで動くため滑らかで軽い）。 */}
      <div className="absolute inset-0 flex">
        <div
          className={`relative h-full w-1/2 transition-transform duration-[2500ms] ease-in-out motion-reduce:transition-none ${
            isOpen ? "-translate-x-full" : "translate-x-0"
          }`}
        >
          <Image
            src="/images/gate-left.webp"
            alt=""
            width={HALF_WIDTH}
            height={IMAGE_HEIGHT}
            // 門は最初に必ず見える要素（LCP候補）なので優先読み込みにする
            priority
            className="h-full w-full object-cover object-right"
          />
        </div>
        <div
          className={`relative h-full w-1/2 transition-transform duration-[2500ms] ease-in-out motion-reduce:transition-none ${
            isOpen ? "translate-x-full" : "translate-x-0"
          }`}
        >
          <Image
            src="/images/gate-right.webp"
            alt=""
            width={HALF_WIDTH}
            height={IMAGE_HEIGHT}
            priority
            className="h-full w-full object-cover object-left"
          />
        </div>
      </div>
    </div>
  );
}
