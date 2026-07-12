// 相談窓口の連絡先データ。
//
// なぜこのファイルを分けているのか：
// 　CrisisView（危機時の専用画面）と ResultView（caution時に語りの後へ静かに添える窓口情報）の
// 　両方から同じデータをimportして使う。窓口情報はCrisisViewとResultViewの2箇所で
// 　バラバラに書いてしまうと更新漏れが起きるため、ここ一箇所にまとめておく。
//
// 重要：窓口情報はAIに生成させず、ここで固定管理する。
// 　電話番号や受付時間は将来変わる可能性があるため、更新する際は必ず
// 　厚生労働省「まもろうよ こころ」等の公式サイトで最新情報を確認してから書き換えること。
// 　（2026年7月時点で確認済みの内容を掲載している）

export type SupportContact = {
  // 窓口の名前
  name: string;
  // 電話番号（LINE・チャット相談など電話番号が無い窓口もあるのでoptional）
  phone?: string;
  // 受付時間・料金などの補足情報
  hours: string;
};

export const SUPPORT_CONTACTS: SupportContact[] = [
  {
    name: "#いのちSOS",
    phone: "0120-061-338",
    hours: "24時間・年中無休（無料）",
  },
  {
    name: "よりそいホットライン",
    phone: "0120-279-338",
    hours: "24時間・年中無休（無料）",
  },
  {
    name: "いのちの電話（ナビダイヤル）",
    phone: "0570-783-556",
    hours: "毎日10:00〜22:00（通話料がかかります）",
  },
  {
    name: "生きづらびっと（LINE・チャット相談）",
    // 曜日によって受付時間が変わるため、ここでは時間を固定で書かず案内のみにする
    hours: "受付時間は公式サイトで確認してください",
  },
];

// 上記以外の窓口をまとめて確認できる公式ページ
export const MORE_SUPPORT_INFO = {
  label: "その他の窓口：厚生労働省「まもろうよ こころ」",
  url: "https://www.mhlw.go.jp/mamorouyokokoro/",
};
