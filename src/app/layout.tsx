import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
