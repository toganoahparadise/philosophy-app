import type { Metadata } from "next";
import { Geist, Geist_Mono, Shippori_Mincho } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// 「声＝しっぽり明朝、道具＝ゴシック」（CLAUDE.md「2026-07-14：結果画面のデザイン見直し」）。
// アプリタイトルや語り本文など「哲学者の声」にあたる部分にだけ明朝体を当て、
// ボタン・注記といった「道具」はGeist（ゴシック、上のgeistSans）のまま残す。
// この対比自体が「語りとUIの区別」として機能する、というのが狙い。
//
// - weight: ["500", "700"]：本文はMedium(500)、強調したい短い一文はBold(700)を
//   想定して2ウェイトだけ読み込む。使わないウェイトまで読み込むと通信量が増えるため絞る
// - subsets: ["latin"]：next/font/googleが配布する日本語フォントは
//   「japanese」のようなサブセット指定に対応していない（フォント自体が
//   ラテン文字用のメタデータしか持たず、日本語グリフは常に全部含まれる形で
//   配布されているため）。指定できる最小限のsubsetsを渡しておけば十分で、
//   画面に表示される日本語の文字には影響しない
// - preload: false：ページの初回描画に必須なフォントではない（body全体ではなく
//   一部の要素にしか使わない）ため、強制的な先読みはせず、実際に使われる
//   タイミングで読み込ませる
// - display: "swap"：読み込みが終わるまでは代替フォントで表示し、
//   完了し次第しっぽり明朝に差し替える。これにより文字が見えない空白時間（FOIT）を避ける
const shipporiMincho = Shippori_Mincho({
  variable: "--font-shippori",
  weight: ["500", "700"],
  subsets: ["latin"],
  preload: false,
  display: "swap",
});

// アプリ名は「無門に至る門」（禅の公案集『無門関』の「大道無門」に由来。CLAUDE.md参照）。
// タブのタイトルや検索結果の説明文にもこの世界観を反映させる。
export const metadata: Metadata = {
  title: "無門に至る門",
  description:
    "悩みを入力すると、一人の哲学者があなたに語りかけます。悩みの奥にある欲求と、向き合うべき現実を静かに映し出す場所。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ja"
      // shipporiMincho.variable：CSS変数 --font-shippori をhtml要素に公開する。
      // これ自体はまだフォントを「適用」しない（適用はglobals.cssの--font-minchoトークン経由で
      // className="font-mincho" を指定した要素だけに効く）。ここではあくまで変数を
      // ページ全体から参照できるようにするだけ。
      className={`${geistSans.variable} ${geistMono.variable} ${shipporiMincho.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
