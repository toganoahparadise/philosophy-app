// 「無門に至る門」ビジュアル素材の加工スクリプト。
//
// 何をするスクリプトか：
// 　assets/source-images/ に置かれた3枚の原本PNG（gate-closed / gate-inside / elder-silhouette）を、
// 　(1) 右下のウォーターマークが写らないようトリミングし、
// 　(2) gate-closed だけはさらに中央の亀裂で左右2枚に分割し、
// 　(3) 表示用に軽量なWebPへ変換する。
//
// なぜ再実行可能なスクリプトとして残すのか：
// 　「元のPNGは削除せず素材原本として残す」方針（趙雲への依頼）のため、
// 　トリミング量や画質を後で調整したくなったとき、このスクリプトを直すだけで
// 　いつでも同じ加工をやり直せるようにするため。
//
// 実行方法： node scripts/process-gate-images.mjs
// （事前に `npm install --save-dev sharp` が必要。本プロジェクトでは導入済み）
//
// なぜ .mjs（ES Modules）で書くのか：
// 　このプロジェクトのESLint設定（eslint-config-next）はrequire()によるimportを
// 　エラーにする。package.json全体を"type": "module"にはしていないため、
// 　拡張子を.mjsにすることでこのファイルだけをESM扱いにし、import文を使う。

import path from "node:path";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// 入力（原本）と出力（表示用WebP）でディレクトリを分ける。
//
// なぜ原本を public/ に置かないのか（司馬懿レビューでの指摘）：
// 　Next.jsの public/ 配下はそのまま静的ファイルとして公開されるため、
// 　ウォーターマーク入りの原本PNGを置くと、デプロイ後に誰でも
// 　https://<アプリ>/images/gate-closed.png のようなURLで直接見られてしまう。
// 　公開してよいのは加工済みWebPだけなので、原本は public/ の外に置く。
// 　（assets/source-images/ は .gitignore 対象。原本16MBをgit履歴に残さないため）
const SOURCE_DIR = path.join(__dirname, "..", "assets", "source-images");
const OUTPUT_DIR = path.join(__dirname, "..", "public", "images");

// --- ウォーターマーク回避のためのトリミング量 ---
//
// 3枚の原本（各2816×1536px）はいずれも右下に同じ位置・同じ大きさの
// ウォーターマーク（AI生成ツールのスパークル記号）が入っている。
// gate-closed.png のピクセルを実際に走査して測定したところ、
// ウォーターマークはおよそ x:[2528,2629] / y:[1248,1343]（原寸ピクセル）にあった。
//
// これを避けるため、画像の左右から均等な幅をトリミングする
// （左右で同じトリミング量にすることで、門が画面中央に来る左右対称の構図を保つ）。
// トリミング後の右端 x=2480 はウォーターマーク左端(x=2528)より手前なので、
// 十分な安全マージン（約48px）を確保できている。
// 门の亀裂（左右のドアの継ぎ目）はほぼ画像の水平中央（x≒1408）にあるため、
// 左右対称にトリミングすればトリミング後も中央＝亀裂の位置になる。
//
// 数値は「原寸2816pxに対する比率」として持たせておく。将来、解像度違いの
// 素材に差し替えても同じ考え方（中央対称・右端マージン確保）で機能するようにするため。
const CROP_LEFT_RATIO = 336 / 2816; // 左端から336px（原寸比）を切り落とす
const CROP_WIDTH_RATIO = 2144 / 2816; // トリミング後の幅（原寸比）
// 縦方向はウォーターマークが横方向のトリミングだけで完全に除外できるため、トリミングしない
// （実測でウォーターマークのx範囲がトリミング後の右端より外側にあることを確認済み）。

// --- 表示用にリサイズする際の幅 ---
// CLAUDE.mdの設計原則どおり、画像は「語りに従属する演出」であり主役ではないため、
// 表示に必要な範囲まで軽量化する。1920幅を基準にし、gate-left/gate-rightは
// 横に並べたときの合計幅がこれと揃うよう半分の960幅にする。
const FULL_WIDTH = 1920; // gate-inside / elder-silhouette の出力幅
const HALF_WIDTH = FULL_WIDTH / 2; // gate-left / gate-right の出力幅（960）

// WebP品質。ファイルサイズと画質のバランスを見て75〜85の範囲で選ぶ（依頼メモの指示どおり）。
// 素材は霧がかった滑らかなグラデーションが多く圧縮が効きやすいため、
// 画質を優先して82を採用する。
const WEBP_QUALITY = 82;

async function main() {
  const gateClosedPath = path.join(SOURCE_DIR, "gate-closed.png");
  const gateInsidePath = path.join(SOURCE_DIR, "gate-inside.png");
  const elderPath = path.join(SOURCE_DIR, "elder-silhouette.png");

  // 出力先が無い環境（クローン直後など）でも失敗しないよう作成しておく
  await mkdir(OUTPUT_DIR, { recursive: true });

  // 1. gate-closed.png：ウォーターマークを避けてトリミング→中央で左右分割→WebP化
  const closedMeta = await sharp(gateClosedPath).metadata();
  const cropLeft = Math.round(closedMeta.width * CROP_LEFT_RATIO);
  const cropWidth = Math.round(closedMeta.width * CROP_WIDTH_RATIO);
  const cropHeight = closedMeta.height; // 縦方向はトリミングしない

  // 亀裂はこのトリミング後の画像のちょうど中央に来る設計（対称トリミングのため）。
  // 左右のピクセル数が1px単位でずれないよう、floor/引き算で振り分ける。
  const leftHalfWidth = Math.floor(cropWidth / 2);
  const rightHalfWidth = cropWidth - leftHalfWidth;

  await sharp(gateClosedPath)
    .extract({ left: cropLeft, top: 0, width: leftHalfWidth, height: cropHeight })
    .resize({ width: HALF_WIDTH })
    .webp({ quality: WEBP_QUALITY })
    .toFile(path.join(OUTPUT_DIR, "gate-left.webp"));

  await sharp(gateClosedPath)
    .extract({
      left: cropLeft + leftHalfWidth,
      top: 0,
      width: rightHalfWidth,
      height: cropHeight,
    })
    .resize({ width: HALF_WIDTH })
    .webp({ quality: WEBP_QUALITY })
    .toFile(path.join(OUTPUT_DIR, "gate-right.webp"));

  // 2. gate-inside.png：同じトリミング範囲を適用してWebP化
  //    （gate-closedと同じ切り抜き位置にすることで、門が開いたときに
  //    　奥の空間が同じ画面位置に自然につながって見える）
  const insideMeta = await sharp(gateInsidePath).metadata();
  await sharp(gateInsidePath)
    .extract({
      left: Math.round(insideMeta.width * CROP_LEFT_RATIO),
      top: 0,
      width: Math.round(insideMeta.width * CROP_WIDTH_RATIO),
      height: insideMeta.height,
    })
    .resize({ width: FULL_WIDTH })
    .webp({ quality: WEBP_QUALITY })
    .toFile(path.join(OUTPUT_DIR, "gate-inside.webp"));

  // 3. elder-silhouette.png：同じトリミング範囲を適用してWebP化
  //    （老人の立ち位置がgate-insideとほぼ画面中央で揃うため、同じ切り抜きで
  //    　位置ズレなく重ね合わせられる）
  const elderMeta = await sharp(elderPath).metadata();
  await sharp(elderPath)
    .extract({
      left: Math.round(elderMeta.width * CROP_LEFT_RATIO),
      top: 0,
      width: Math.round(elderMeta.width * CROP_WIDTH_RATIO),
      height: elderMeta.height,
    })
    .resize({ width: FULL_WIDTH })
    .webp({ quality: WEBP_QUALITY })
    .toFile(path.join(OUTPUT_DIR, "elder-silhouette.webp"));

  console.log("画像の加工が完了しました。public/images/ 配下のWebPファイルを確認してください。");
}

main().catch((error) => {
  console.error("画像加工中にエラーが発生しました:", error);
  process.exitCode = 1;
});
