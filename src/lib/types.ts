// 診断結果に関する型定義をここに集約する。
// フロント（page.tsx / ResultView.tsx）とAPI Route（api/diagnose/route.ts）の
// 両方から同じ型をimportすることで、「AIから返ってくるJSONの形」を
// コード上の“契約”として固定する。将来Claude APIの実応答に差し替えても、
// この型さえ守れば表示側の実装は変えずに済む。

// 虚構支配度のカテゴリ別内訳。
// CLAUDE.mdの「機能フロー」に挙げられている代表的な虚構（お金・肩書き・SNS・法律や国家）を
// 数値（0〜100の目安）で表す。
export type IllusionBreakdown = {
  /** お金にまつわる執着・不安の度合い */
  money: number;
  /** 肩書き・社会的地位・比較競争にまつわる度合い */
  socialStatus: number;
  /** SNS・他者からの見え方にまつわる度合い */
  sns: number;
  /** 法律・国家・制度といった大きな枠組みにまつわる度合い */
  law_nation: number;
};

// 診断結果全体の型。
// CLAUDE.mdの「機能フロー」2.（AI分析）で定義されているフィールドをそのまま反映している。
//
// statusフィールドについて：
// 　このフィールドの値が "diagnosis" 固定であることを型に明示することで、
// 　下のCrisisResultと組み合わせて「判別可能ユニオン（discriminated union）」を作っている。
// 　判別可能ユニオンとは、複数の型を「見分けるための共通フィールド（ここではstatus）」を
// 　持たせてひとまとめにした型のこと。TypeScriptは if (data.status === "diagnosis") のように
// 　statusの値で分岐したコードの中では、そのブロックの中身が自動的に
// 　DiagnosisResult型として絞り込まれる（これを「ナローイング」と呼ぶ）。
// 　これにより「crisisのときは診断フィールドに一切アクセスできない」ことを
// 　コンパイラがチェックしてくれるようになる。
export type DiagnosisResult = {
  status: "diagnosis";

  // Supabase保存レコードのID（将来 /result/[id] 共有ページを作る際の布石）。
  // 今回はモックAPIのため固定値を返すが、型としては先に用意しておく。
  id: string;

  // 悩みに最も近い思想を持つ思想家・思想（参照リストから選ばれる想定）
  philosopher: string;

  // 「〇〇も同じような悩みを持っていました。△△という視点で答えを出しています」という共鳴コメント
  philosopherComment: string;

  // 悩みの背景にある欲求（承認欲求、比較・競争心、安定への執着など）
  underlyingDesire: string;

  // 本質的に向き合うべき現実（仏教・ストア派的な「事実」）
  realityToFace: string;

  // 虚構支配度の総合スコア（0〜100）
  illusionPercentage: number;

  // カテゴリ別内訳
  illusionBreakdown: IllusionBreakdown;

  // 虚構度が高い場合の、実体を伴う生活への提案
  suggestion: string;

  // 上記すべてを一つの語りとしてまとめた自然文。
  // 画面表示の主役はこのnarrativeであり、他のフィールドは
  // 将来的な構造化表示・分析用のデータという位置づけ。
  narrative: string;

  // CLAUDE.md「2026-07-13：メンタル不調検知時の分岐設計」のcaution判定に対応するフラグ。
  // trueの場合、診断内容（narrativeなど）はそのまま表示しつつ、
  // ResultView側で語りの後に相談窓口の案内を静かに添える。
  // 診断結果そのものはcaution/通常で変わらないため、独立したフィールドとして表現している。
  showSupportInfo: boolean;
};

// 危機時（crisis）のレスポンス型。
// CLAUDE.mdの方針どおり、「危機時は診断を生成しない」ことを型レベルで保証するため、
// DiagnosisResultのフィールドを一切持たない薄い型にしている。
// もしisCrisis: booleanのようなフラグ1つで表現してしまうと、
// 「isCrisis: trueなのにphilosopherも入っている」といった矛盾した値を
// 型が防げなくなってしまう。statusで型ごと分けることでその矛盾を構造的に防いでいる。
export type CrisisResult = {
  status: "crisis";
};

// APIレスポンス全体の型。DiagnosisResultとCrisisResultのどちらかになる。
// フロント側（page.tsx）はこの型を受け取り、
// data.status で分岐することでどちらの中身かをTypeScriptに絞り込ませる。
export type DiagnoseApiResponse = DiagnosisResult | CrisisResult;
