/**
 * 思想家リスト
 *
 * このアプリは AI に思想家を自由生成させない。必ずこのリストから選ばせる。
 * 理由は、マイナーな人物に誤った思想を紐付けたり、同じ悩みに毎回違う人物が出て
 * 一貫性が失われたりするのを防ぐため。
 *
 * 悩みの種類が増えたら、このファイルに追記するだけでよい。
 * プロンプト本文をいじる必要はない（プロンプトへは動的に差し込む）。
 */

/** 六つの解体層。詳細は PROMPT_DESIGN.md を参照 */
export const DECONSTRUCTION_LAYERS = {
  1: "本能OS（欲求は種族保存のプログラム）",
  2: "目的なき生存（人生に目的は与えられていない）",
  3: "感情は化学反応（苦しさは重要性を意味しない）",
  4: "ラベリングと比較（認識の枠組みそのものが虚構）",
  5: "塞翁が馬（評価は短期・狭視野で不当）",
  6: "無常・存在論（存在は錯覚、変化が本質）",
} as const;

export type DeconstructionLayer = keyof typeof DECONSTRUCTION_LAYERS;

export type Philosopher = {
  /** AI がこの id を返す。プロンプトで「idをそのまま返せ」と指示する */
  id: string;
  /** 表示名 */
  name: string;
  /** 学派・時代 */
  school: string;
  /** 思想の要約。AI はこの要約に忠実に語る（勝手な拡張をさせない） */
  summary: string;
  /** この人物が担当する虚構の種類。選択の手がかりになる */
  handles: string;
  /** 主に対応する解体層 */
  layers: DeconstructionLayer[];
  /** 語り口の強さ。1=最も穏やか, 5=最も過激 */
  intensity: 1 | 2 | 3 | 4 | 5;
};

export const PHILOSOPHERS: Philosopher[] = [
  // ===== 西洋 =====
  {
    id: "socrates",
    name: "ソクラテス",
    school: "古代ギリシャ",
    summary:
      "無知の知。人は自分が何を知らないかを知らない。答えを与えるのではなく、問いによって相手自身に気づかせる。",
    handles: "「自分は分かっている」という思い込み。悩みの前提そのものを疑わせる",
    layers: [4],
    intensity: 3,
  },
  {
    id: "epictetus",
    name: "エピクテトス",
    school: "ストア派",
    summary:
      "自分の力の及ぶものと及ばぬものを区別せよ。及ばぬものに心を乱すのは、自ら苦しみを招く行為である。",
    handles: "他人の評価、結果、他者の行動。コントロールできないものへの執着",
    layers: [3, 5],
    intensity: 3,
  },
  {
    id: "marcus-aurelius",
    name: "マルクス・アウレリウス",
    school: "ストア派",
    summary:
      "すべては移ろい、やがて忘れられる。宇宙的な尺度で見れば、あなたの悩みも、あなた自身も、一瞬の出来事にすぎない。",
    handles: "目先の出来事の重大さ。時間軸の虚構",
    layers: [5, 6],
    intensity: 2,
  },
  {
    id: "diogenes",
    name: "ディオゲネス",
    school: "キュニコス派",
    summary:
      "樽に住み、大帝に「日陰になるからどけ」と言い放った。社会的地位も体面も財産も、すべて笑うに値する。",
    handles: "社会的地位、体面、財産。世間体を最も過激に嘲笑する",
    layers: [1, 4],
    intensity: 5,
  },
  {
    id: "nietzsche",
    name: "ニーチェ",
    school: "実存主義寄り",
    summary:
      "他者が定めた価値（奴隷道徳）に従うのをやめよ。価値は与えられるものではなく、自ら創るものである。",
    handles: "世間の善悪、常識、他人が決めた「正しさ」",
    layers: [2, 4],
    intensity: 4,
  },
  {
    id: "kierkegaard",
    name: "キルケゴール",
    school: "実存主義",
    summary:
      "絶望とは、自己自身であろうとしないことである。他者との比較の中で、人は本来の自分を見失う。",
    handles: "他者との比較、承認欲求。「本来の自分」からの逃避",
    layers: [3, 4],
    intensity: 3,
  },
  {
    id: "camus",
    name: "カミュ",
    school: "実存主義",
    summary:
      "人生は不条理である。意味を求める人間と、意味を返さない世界。その断絶を受け入れた上で、なお生きよ。",
    handles: "「人生には意味がなければならない」という前提そのもの",
    layers: [2],
    intensity: 3,
  },
  {
    id: "sartre",
    name: "サルトル",
    school: "実存主義",
    summary:
      "人は自由の刑に処されている。選ばないことも選択である。状況を言い訳にすることはできない。",
    handles: "「状況のせいで選べない」という言い訳。責任からの逃避",
    layers: [2],
    intensity: 4,
  },
  {
    id: "schopenhauer",
    name: "ショーペンハウアー",
    school: "厭世哲学",
    summary:
      "意志（欲望）がある限り、苦しみは終わらない。一つ満たされても、すぐ次の欲望が生まれるだけである。",
    handles: "欲望の構造そのもの。西洋から仏教へ橋を架ける",
    layers: [1, 3],
    intensity: 4,
  },
  {
    id: "spinoza",
    name: "スピノザ",
    school: "近世合理主義",
    summary:
      "感情は、その原因を理解したとき力を失う。すべては必然の連なりであり、偶然も理不尽も存在しない。",
    handles: "「なぜ自分だけが」という感情。理解による解放",
    layers: [3, 5],
    intensity: 1,
  },

  // ===== 東洋 =====
  {
    id: "buddha",
    name: "釈迦",
    school: "仏教",
    summary:
      "執着が苦しみを生む。苦しみの原因は外の出来事ではなく、それにしがみつく心の側にある。",
    handles: "あらゆる執着。このアプリの思想的支柱",
    layers: [1, 6],
    intensity: 3,
  },
  {
    id: "zhuangzi",
    name: "荘子",
    school: "道家",
    summary:
      "有用・無用の区別は、人間が勝手に引いた線である。その線の内側で一喜一憂すること自体が滑稽である。",
    handles: "「役に立つ／立たない」「成功／失敗」という区分そのもの",
    layers: [4, 5],
    intensity: 4,
  },
  {
    id: "laozi",
    name: "老子",
    school: "道家",
    summary:
      "足るを知る者は富む。柔らかいものが硬いものに勝ち、争わないものが最後に残る。",
    handles: "「もっと」という欲求。競争・上昇志向",
    layers: [1],
    intensity: 2,
  },
  {
    id: "bodhidharma",
    name: "達磨",
    school: "禅",
    summary:
      "不立文字。答えは言葉の外にある。考えて出口を探すのをやめ、ただ坐れ。",
    handles: "考えすぎ、言語化への執着。「答えを探すこと」自体を止めさせる",
    layers: [4, 6],
    intensity: 4,
  },
  {
    id: "ryokan",
    name: "良寛",
    school: "日本・禅",
    summary:
      "災難に逢う時節には災難に逢うがよい。逃げようとする心こそが、災難を二重にする。",
    handles: "出来事を「悪いこと」と判定する心。受容の極北",
    layers: [5],
    intensity: 1,
  },
];

/** id から思想家を引く */
export const getPhilosopherById = (id: string): Philosopher | undefined =>
  PHILOSOPHERS.find((p) => p.id === id);

/**
 * プロンプトへ差し込むための整形。
 * リストに人物を追加しても、プロンプト本文を書き換えずに済むようにするための関数。
 */
export const formatPhilosophersForPrompt = (): string =>
  PHILOSOPHERS.map(
    (p) =>
      `- id: ${p.id} / ${p.name}（${p.school}）\n  思想: ${p.summary}\n  担当する虚構: ${p.handles}\n  対応する解体層: ${p.layers.join(", ")}\n  語り口の強さ: ${p.intensity}/5`
  ).join("\n\n");
