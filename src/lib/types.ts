// 悩みへの語りかけ結果に関する型定義をここに集約する。
// フロント（page.tsx / ResultView.tsx）とAPI Route（api/diagnose/route.ts）の
// 両方から同じ型をimportすることで、「AIから返ってくるJSONの形」を
// コード上の“契約”として固定する。将来Claude APIの実応答に差し替えても、
// この型さえ守れば表示側の実装は変えずに済む。
//
// JSON契約の正はPROMPT_DESIGN.md §8（2026-07-13、ユーザー判断）。
//
// 【命名についての注記】
// 　CLAUDE.md「2026-07-13：『無門に至る門』への転換」の設計判断により、
// 　ユーザーの目に触れるUI・語りの上ではこのアプリは「診断」という言葉を使わない
// 　（測定ではなく「一人の哲学者の語りかけ」として提示するため）。
// 　一方で、コード内部の識別子（DiagnosisResult、api/diagnose、status:"diagnosis"など）は
// 　あえてリネームせず据え置いている。全域リネームは学習コストとgit履歴ノイズに見合わないため。
// 　つまり「コードの中では diagnosis という語を使うが、UI・語りの上では『診断』と呼ばない」。

import type { DeconstructionLayer } from "@/lib/philosophers";

// 虚構支配度のカテゴリ別内訳。
// PROMPT_DESIGN.md §3・§8で定義されているカテゴリをそのまま反映している。
// キーはキャメルケースで統一する（lawNation。旧law_nationのようなスネークケースは廃止）。
export type IllusionBreakdown = {
  /** お金にまつわる執着・不安の度合い */
  money: number;
  /** 肩書き・社会的地位・比較競争にまつわる度合い */
  socialStatus: number;
  /** SNS・他者からの見え方にまつわる度合い */
  sns: number;
  /** 法律・国家・制度といった大きな枠組みにまつわる度合い */
  lawNation: number;
};

// 語りかけ結果全体の型。
// PROMPT_DESIGN.md §8のJSON契約に合わせたフィールド構成。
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
  // 「保存失敗時も語りかけ自体は返す」という設計（CLAUDE.md参照）のため、
  // 保存に失敗した場合はnullになりうる。呼び出し側（ResultView等）は
  // idがnullの可能性を型で意識させられる。
  id: string | null;

  // CLAUDE.md「2026-07-13：メンタル不調検知時の分岐設計」のcaution判定に対応するフラグ。
  // trueの場合、語り（narrativeなど）はそのまま表示しつつ、
  // ResultView側で語りの後に相談窓口の案内を静かに添える。
  // 語りの内容自体はcaution/通常で構成が変わらないため、独立したフィールドとして表現している
  // （PROMPT_DESIGN.md §6のとおり、caution時は語り口自体を最も穏やかにする指示をAIに与えるが、
  // 　フィールド構成としては1つのフラグで十分表現できる）。
  isCaution: boolean;

  // 悩みの背景にある欲求（承認欲求、比較・競争心、安定への執着など）
  underlyingDesire: string;

  // 本質的に向き合うべき現実（仏教・ストア派的な「事実」）
  realityToFace: string;

  // 虚構支配度の総合スコア（0〜100）
  illusionPercentage: number;

  // カテゴリ別内訳。UIに表示する（PROMPT_DESIGN.md §10の決定事項）。
  illusionBreakdown: IllusionBreakdown;

  // 「六つの解体」（PROMPT_DESIGN.md §2）のうち、効いている層の番号配列。
  // 内部データのみで、UIには表示しない（PROMPT_DESIGN.md §10の決定事項）。
  deconstructionLayers: DeconstructionLayer[];

  // 悩みに最も近い思想を持つ思想家のid（src/lib/philosophers.ts の参照リストから選ばれる）。
  // 表示側（ResultView）ではこのidを getPhilosopherById() に渡して、
  // 名前・学派などの表示用情報を引く。
  philosopherId: string;

  // 上記すべてを一つの語りとしてまとめた自然文。
  // 画面表示の主役はこのnarrativeであり、思想家の共鳴コメントや
  // 実体を伴う生活への提案（旧philosopherComment・旧suggestion）もここに吸収されている。
  // 他のフィールドは、将来的な構造化表示・分析用のデータという位置づけ。
  narrative: string;
};

// 危機時（crisis）のレスポンス型。
// CLAUDE.mdの方針どおり、「危機時は診断を生成しない」ことを型レベルで保証するため、
// DiagnosisResultのフィールドを一切持たない薄い型にしている。
// もしisCrisis: booleanのようなフラグ1つで表現してしまうと、
// 「isCrisis: trueなのにphilosopherIdも入っている」といった矛盾した値を
// 型が防げなくなってしまう。statusで型ごと分けることでその矛盾を構造的に防いでいる。
export type CrisisResult = {
  status: "crisis";
};

// APIレスポンス全体の型。DiagnosisResultとCrisisResultのどちらかになる。
// フロント側（page.tsx）はこの型を受け取り、
// data.status で分岐することでどちらの中身かをTypeScriptに絞り込ませる。
export type DiagnoseApiResponse = DiagnosisResult | CrisisResult;

// api/diagnose がエラー時に返すレスポンスのcodeの種類。
// フロント（page.tsx）はこのcodeで文言を出し分けるため、
// フロントとAPI Routeの両方からこの型をimportして使う。
//
// - invalid_request：リクエストボディの形式不正・concern空・文字数超過など
// - limit_reached：1日あたりの利用回数上限（5回）に達した
// - rate_limited：Anthropic API側のレート制限に引っかかった
// - timeout：Anthropic APIへの接続がタイムアウトした
// - upstream_error：上記以外のAnthropic API側のエラー、またはSupabase接続不可などのサーバー内部エラー
export type DiagnoseErrorCode =
  | "invalid_request"
  | "limit_reached"
  | "rate_limited"
  | "timeout"
  | "upstream_error";

// api/diagnose がエラー時に返すレスポンス全体の型。
export type DiagnoseErrorResponse = {
  error: string;
  code: DiagnoseErrorCode;
};
