// 悩みへの語りかけAPI（現在はモック）
//
// 【現状】Claude APIは呼び出さず、固定のモックデータを返す。
// 　　　　目的は「フロント（入力→分析中→結果表示）の3フェーズの流れ」を
// 　　　　先に組み立てて動作確認できるようにすること。
// 【今後】API実装フェーズで、この関数の中身をClaude API呼び出し＋
// 　　　　Supabaseへの保存処理に置き換える。フロント側（page.tsx）は
// 　　　　「POSTしてJSONを受け取る」という形を変えないので、
// 　　　　差し替えの影響を受けない設計になっている。
//
// なぜAPI Routeに置くのか：
// 　CLAUDE.mdの方針どおり、AI呼び出し・DB接続はサーバー側（API Route）に
// 　閉じ込める。APIキーやDB接続情報をブラウザに渡さないための必須の分離。

import { NextRequest, NextResponse } from "next/server";
import type { DiagnoseApiResponse, DiagnosisResult, CrisisResult } from "@/lib/types";

// 指定ミリ秒だけ処理を止めるヘルパー。
// 実際のClaude APIは応答に数秒かかることが多いため、
// 待機演出（analyzingフェーズのアニメーション）が正しく見えるかを
// 開発中に確認できるよう、あえて人工的な遅延を入れている。
function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function POST(request: NextRequest) {
  // リクエストボディから悩みのテキストを取り出す。
  // 今はモックなので実際にはconcernの中身を分析には使わないが、
  // 将来Claude APIに渡すプロンプトの材料になるため、型だけ先に決めておく。
  //
  // request.json()はボディがJSONとして不正（空文字や壊れた形式など）だと
  // 例外を投げる。クライアントが必ず正しいJSONを送ってくる保証はないため、
  // ここでtry/catchして、フロントが期待するJSON形式のエラーとして返す。
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "リクエストボディの形式が正しくありません" },
      { status: 400 }
    );
  }
  const concern: string =
    typeof (body as { concern?: unknown })?.concern === "string"
      ? (body as { concern: string }).concern
      : "";

  // 空文字の場合はエラーを返す（フロント側でも送信前にチェックする想定だが、
  // API側でも最低限のバリデーションをしておくのが安全）。
  if (!concern.trim()) {
    return NextResponse.json(
      { error: "concernが空です" },
      { status: 400 }
    );
  }

  // AI応答の待ち時間を模した人工的な遅延（2〜3秒）。
  await sleep(2000 + Math.random() * 1000);

  // ここから下は、CLAUDE.md「2026-07-13：メンタル不調検知時の分岐設計」の
  // フロント分岐（入力→crisis/caution/通常の3パターンで正しく表示が切り替わるか）を
  // 動作確認するための合言葉判定。
  // 実際の判定はClaude API実装フェーズで、プロンプトによる
  // 「安全判定セクション→語りかけ生成セクション」の三段階判定（crisis/caution/通常）に
  // 置き換える。今はまだAI本体を呼んでいないため、文字列に含まれる合言葉で代用している。
  if (concern.includes("crisisテスト")) {
    // crisis判定：diagnosis（語りかけ）フィールドを一切持たない薄いレスポンスを返す。
    // CLAUDE.mdの方針どおり、危機時の入力はSupabaseにも保存しない
    // （このモックではまだSupabase保存自体を実装していないが、
    // 将来実装する際もこの分岐の中では保存処理を呼ばないようにする）。
    const crisisResult: CrisisResult = { status: "crisis" };
    return NextResponse.json<DiagnoseApiResponse>(crisisResult);
  }

  const isCautionTest = concern.includes("cautionテスト");

  // 固定のモックデータ。
  // 「同期が昇進して、自分だけ取り残されている気がする」といった
  // 承認欲求・比較競争がテーマの悩みを想定したサンプル。
  // narrativeはPROMPT_DESIGN.md §5の語りの構成
  // （欲求の指摘→虚構の指摘と%→思想家の共鳴→向き合うべき現実→解放への示唆）
  // に沿って組み立てている。
  // philosopherIdはsrc/lib/philosophers.tsに実在するidを指定する（AIに自由生成させないのと同じ理由で、
  // モックでも架空のidを作らずリストの実物を使う）。
  const mockResult: DiagnosisResult = {
    status: "diagnosis",
    // cautionテストの合言葉が含まれる場合だけ、窓口情報を語りの後に添えるフラグを立てる。
    isCaution: isCautionTest,
    id: "mock-result-id",
    philosopherId: "epictetus",
    underlyingDesire: "他者との比較による承認欲求・競争心",
    realityToFace:
      "同期の昇進はあなたの価値を決めるものではなく、あなたがコントロールできない出来事です。焦りの正体は「劣っていること」ではなく「比較をやめられないこと」にあります。",
    // 総合スコア（72）は内訳の平均ではなくAIが独立して判定する設計（PROMPT_DESIGN.md §3）。
    // ただし内訳と矛盾しないこと、というルールがあるため、モックでも
    // 主因のsocialStatusを総合スコアより高めにして整合を取っている。
    illusionPercentage: 72,
    illusionBreakdown: {
      money: 20,
      socialStatus: 80,
      sns: 30,
      lawNation: 10,
    },
    // エピクテトスがprimaryに担当する層は[3, 5]（philosophers.ts参照）。
    // モックなのでこの悩みに効いていそうな層をそのまま採用している。
    deconstructionLayers: [3, 5],
    narrative: `あなたのこの悩みの奥には、「他者と比較されずにはいられない」という承認欲求が静かに横たわっているようです。同期の昇進というニュースが、まるで自分自身の価値を測る物差しであるかのように感じられてしまう。

その様子をよく見ると、悩みの約72%が「社会的地位」や「肩書き」といった、人間が作り出した虚構によって支配されていると見えてきます。特に、他者からの評価や序列という虚構への依存が強く表れています。

エピクテトスも同じところを見ていました。「自分の力の及ぶものと及ばないものを分けよ」という視点です。同期の昇進や、それに伴う評価はあなたの力の及ばない出来事であり、心を乱す必要のないものだと説きます。

向き合うべき現実は、シンプルです。同期の昇進はあなたの価値を決めるものではありません。焦りの正体は「劣っていること」ではなく、「比較をやめられないこと」そのものにあります。

もしよければ、一度評価という虚構から離れてみてください。身体を動かす時間や、肩書き抜きで話せる相手との対話を増やすことで、比較の外側にある実感が、少しずつあなたを焦りから解放してくれるはずです。`,
  };

  return NextResponse.json<DiagnoseApiResponse>(mockResult);
}
