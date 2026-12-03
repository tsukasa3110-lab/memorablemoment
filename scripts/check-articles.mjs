// 記事の検査：docs/article-rules.md の決まりのうち、数えられるものを
// data/articles.json の全部の記事で確かめます（記事の部品一式 dojo-article-kit）。
//
// 使い方: node scripts/check-articles.mjs
// 外れたところがあれば理由を出し、終了コード 1 で終わります。全部通れば 0 です。
//
// 数えられない決まり（根拠があるか・最初の段落で言い切っているか）は、
// 数字の出てくる文を「参考」として並べるだけにして、人と別の担当が確かめます。

import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "data/articles.json");
const RULES_MD = join(ROOT, "docs/article-rules.md");
const HARNESS = join(ROOT, ".claude/harness.json");

/** docs/article-rules.md の数 */
const RULES = {
  titleMax: 32,
  descMin: 70,
  descMax: 120,
  sectionsMin: 5,
  sectionsMax: 7,
  tablesMin: 1,
  faqMin: 3,
  faqMax: 5,
  ctaCount: 1,
  ctaLabelMax: 10,
  bodyMin: 2500,
  bodyMax: 4000,
  takeawaysMin: 3,
  takeawaysMax: 4,
  pointsMin: 1,
  pointsMax: 3,
  markerPerSection: 1,
  cautionPerSection: 1,
  cautionTotal: 3,
  termPerSection: 3,
};

const BLOCK_TYPES = ["p", "ul", "ol", "table", "point"];
/** 強調の印（docs/article-rules.md 4章） */
const MARKER_RE = /==[^=\n]+?==/g;
const CAUTION_RE = /__[^_\n]+?__/g;
const TERM_RE = /\*\*[^*\n]+?\*\*/g;
const countOf = (s, re) => (String(s ?? "").match(re) ?? []).length;
/** 正しく閉じた強調を外したあとに残る印（閉じ忘れ） */
const strayMarks = (s) => /==|__|\*\*/.test(String(s ?? "").replace(MARKER_RE, "").replace(CAUTION_RE, "").replace(TERM_RE, ""));
const stripMarks = (s) => String(s ?? "").replace(/==|__|\*\*/g, "");
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const IMAGE_RE = /<img|!\[|\.(?:png|jpe?g|gif|webp|svg|avif)\b/i;
const LINK_RE = /<a\s|<button|\]\(|https?:\/\//i;

function readJson(path) {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8"));
}

/** docs/article-rules.md 3章の「- 使わない言葉: A、B、C」の行から言葉を取る */
function wordsFromRules() {
  if (!existsSync(RULES_MD)) return [];
  const line = readFileSync(RULES_MD, "utf8").match(/^-\s*使わない言葉[:：](.*)$/m);
  if (!line) return [];
  return line[1]
    .replace(/[*`]/g, "")
    .replace(/[（(][^）)]*[）)]/g, "")
    .split(/[、,，・／/]/)
    .map((w) => w.trim())
    .filter((w) => w && w.length <= 20);
}

/** 使わない言葉：せかす言葉と仮説の印 ＋ 記事の決まり3章 ＋ .claude/harness.json の「使わない言葉」 */
const NG_WORDS = [
  ...new Set(["今すぐ", "絶対", "限定", "🔮", ...wordsFromRules(), ...(readJson(HARNESS)?.["使わない言葉"] ?? [])]),
];

/** 字数（絵文字や記号も1字として数える） */
const count = (s) => [...String(s ?? "")].length;
/** 空白を除いた字数 */
const countNoSpace = (s) => count(String(s ?? "").replace(/\s/g, ""));
const noSpace = (s) => String(s ?? "").replace(/\s/g, "");

function blockText(b) {
  if (b.type === "p") return b.text ?? "";
  if (b.type === "ul" || b.type === "ol") return (b.items ?? []).join("\n");
  if (b.type === "table") return [b.caption ?? "", ...(b.head ?? []), ...(b.rows ?? []).flat()].join("\n");
  if (b.type === "point") return [b.title ?? "", b.text ?? ""].join("\n");
  return JSON.stringify(b);
}

/** 本文 = 結論の1文 ＋ 見出し ＋ 見出しごとの本文 ＋ よくある質問（題・説明文・ボタン・根拠は含めない） */
function bodyText(a) {
  const parts = [a.conclusion ?? ""];
  for (const s of a.sections ?? []) {
    parts.push(s.heading ?? "");
    for (const b of s.blocks ?? []) parts.push(blockText(b));
  }
  for (const f of a.faq ?? []) parts.push(f.q ?? "", f.a ?? "");
  return parts.join("\n");
}

function checkArticle(a, slugs) {
  const results = []; // [ok, 項目, 中身]
  const add = (ok, label, detail) => results.push([ok, label, detail]);

  // アドレス
  add(SLUG_RE.test(a.slug ?? ""), "アドレス", `/articles/${a.slug}（小文字・数字・ハイフンだけ）`);
  add(slugs.filter((x) => x === a.slug).length === 1, "アドレスの重なり", "ほかの記事と重なっていない");

  // 題
  const titleLen = count(a.title);
  add(titleLen > 0 && titleLen <= RULES.titleMax, "題の字数", `${titleLen}字（${RULES.titleMax}字まで）`);
  add(
    Boolean(a.keyword) && noSpace(a.title).startsWith(noSpace(a.keyword)),
    "題の頭にキーワード",
    `キーワード「${a.keyword}」${noSpace(a.title).startsWith(noSpace(a.keyword)) ? "が題の頭にある" : "が題の頭に無い"}`,
  );

  // 説明文
  const descLen = count(a.description);
  add(
    descLen >= RULES.descMin && descLen <= RULES.descMax,
    "説明文の字数",
    `${descLen}字（${RULES.descMin}〜${RULES.descMax}字）`,
  );

  // 結論の1文
  const c = String(a.conclusion ?? "").trim();
  const inner = c.replace(/[。！？]$/, "");
  add(c.length > 0 && !/[。！？]/.test(inner), "結論が1文", c ? "句点は文の終わりの1つだけ" : "結論が空");

  // 見出し
  const sections = a.sections ?? [];
  add(
    sections.length >= RULES.sectionsMin && sections.length <= RULES.sectionsMax,
    "見出しの数",
    `${sections.length}個（${RULES.sectionsMin}〜${RULES.sectionsMax}個）`,
  );
  const emptyHead = sections.filter((s) => !s.heading || !(s.blocks ?? []).length).length;
  add(emptyHead === 0, "見出しの中身", emptyHead ? `${emptyHead}個の見出しに題か本文が無い` : "どの見出しにも本文がある");

  // 表
  const blocks = sections.flatMap((s) => s.blocks ?? []);
  const tables = blocks.filter((b) => b.type === "table");
  add(tables.length >= RULES.tablesMin, "表の数", `${tables.length}個（${RULES.tablesMin}個以上）`);
  const brokenTables = tables.filter(
    (t) => !(t.head ?? []).length || (t.rows ?? []).some((r) => r.length !== t.head.length),
  ).length;
  add(brokenTables === 0, "表の形", brokenTables ? `${brokenTables}個の表で列の数がそろっていない` : "列の数がそろっている");

  // よくある質問
  const faq = a.faq ?? [];
  add(faq.length >= RULES.faqMin && faq.length <= RULES.faqMax, "よくある質問の数", `${faq.length}個（${RULES.faqMin}〜${RULES.faqMax}個）`);

  // ボタン（cta の数 ＋ 本文の中に置いたリンク・ボタン）
  const ctas = Array.isArray(a.cta) ? a.cta : a.cta ? [a.cta] : [];
  const linksInBody = (bodyText(a).match(new RegExp(LINK_RE.source, "gi")) ?? []).length;
  const buttons = ctas.length + linksInBody;
  add(
    buttons === RULES.ctaCount,
    "ボタンの数",
    `${buttons}個（記事の最後に${RULES.ctaCount}個だけ${linksInBody ? `。本文の中にリンク・ボタンが${linksInBody}個ある` : ""}）`,
  );
  const cta = ctas[0] ?? {};
  add(Boolean(cta.lead), "ボタンの前の1文", cta.lead ? "ある" : "無い");
  add(
    Boolean(cta.label) && count(cta.label) <= RULES.ctaLabelMax,
    "ボタンの文字",
    `「${cta.label ?? ""}」${count(cta.label)}字（${RULES.ctaLabelMax}字まで）`,
  );
  add(Boolean(cta.href), "ボタンの行き先", cta.href ? cta.href : "無い");

  // 画像を使わない
  const badTypes = blocks.filter((b) => !BLOCK_TYPES.includes(b.type)).map((b) => b.type);
  const all = [a.title, a.description, bodyText(a), cta.lead, a.basis].join("\n");
  add(
    badTypes.length === 0 && !IMAGE_RE.test(all),
    "画像を使わない",
    badTypes.length ? `使えない型: ${badTypes.join("・")}（p・ul・ol・table だけ）` : IMAGE_RE.test(all) ? "画像らしきものがある" : "文字と表だけ",
  );

  // この記事でわかること
  const takeaways = a.takeaways ?? [];
  add(
    takeaways.length >= RULES.takeawaysMin && takeaways.length <= RULES.takeawaysMax,
    "わかることの数",
    `${takeaways.length}個（${RULES.takeawaysMin}〜${RULES.takeawaysMax}個）`,
  );

  // ポイントの囲み
  const points = blocks.filter((b) => b.type === "point");
  add(
    points.length >= RULES.pointsMin && points.length <= RULES.pointsMax,
    "ポイントの囲み",
    `${points.length}個（${RULES.pointsMin}〜${RULES.pointsMax}個）`,
  );

  // 強調：見出しごとに 蛍光ペン1つ・下線1つまで・太字3つまで。記事全体で下線3つまで
  const sectionMarks = sections.map((s, i) => {
    const t = (s.blocks ?? []).filter((b) => b.type !== "table").map(blockText).join("\n");
    return { no: i + 1, marker: countOf(t, MARKER_RE), caution: countOf(t, CAUTION_RE), term: countOf(t, TERM_RE) };
  });
  const badMarker = sectionMarks.filter((m) => m.marker !== RULES.markerPerSection);
  add(
    badMarker.length === 0,
    "蛍光ペン",
    badMarker.length
      ? badMarker.map((m) => `${m.no}番目の見出しに${m.marker}個`).join("・") + `（見出しごとに${RULES.markerPerSection}つ）`
      : `どの見出しにも${RULES.markerPerSection}つ`,
  );
  const cautionTotal = sectionMarks.reduce((n, m) => n + m.caution, 0) + countOf(a.conclusion, CAUTION_RE);
  const badCaution = sectionMarks.filter((m) => m.caution > RULES.cautionPerSection);
  add(
    badCaution.length === 0 && cautionTotal <= RULES.cautionTotal,
    "下線",
    `全体で${cautionTotal}個（見出しごとに${RULES.cautionPerSection}つまで・全体で${RULES.cautionTotal}つまで）` +
      (badCaution.length ? `。多い見出し: ${badCaution.map((m) => `${m.no}番目に${m.caution}個`).join("・")}` : ""),
  );
  const badTerm = sectionMarks.filter((m) => m.term > RULES.termPerSection);
  add(
    badTerm.length === 0,
    "太字",
    badTerm.length
      ? badTerm.map((m) => `${m.no}番目の見出しに${m.term}個`).join("・") + `（見出しごとに${RULES.termPerSection}つまで）`
      : `見出しごとに${RULES.termPerSection}つまで`,
  );
  // 強調を使ってはいけない所・閉じ忘れ
  const noMarkFields = [
    ["題", a.title],
    ["説明文", a.description],
    ["ボタン", [cta.lead, cta.label].join("\n")],
    ["根拠", a.basis],
    ...sections.map((s, i) => [`${i + 1}番目の見出し`, s.heading]),
    ...tables.map((t, i) => [`${i + 1}つ目の表`, blockText(t)]),
  ];
  const marked = noMarkFields.filter(([, v]) => /==|__|\*\*/.test(String(v ?? ""))).map(([k]) => k);
  add(marked.length === 0, "強調を使わない所", marked.length ? `${marked.join("・")}に強調の印がある` : "題・説明文・見出し・表・ボタン・根拠に印が無い");
  const strayIn = [a.conclusion, ...takeaways, bodyText(a)].some(strayMarks);
  add(!strayIn, "強調の閉じ忘れ", strayIn ? "==・__・** のどれかが閉じていない" : "全部閉じている");

  // 本文の字数（強調の印は数えない）
  const bodyLen = countNoSpace(stripMarks(bodyText(a)));
  add(
    bodyLen >= RULES.bodyMin && bodyLen <= RULES.bodyMax,
    "本文の字数",
    `${bodyLen}字（${RULES.bodyMin.toLocaleString()}〜${RULES.bodyMax.toLocaleString()}字・空白を除く）`,
  );

  // 根拠（小さい字で1行に収まるよう、1文で書く）
  const basisInner = String(a.basis ?? "").trim().replace(/[。！？]$/, "");
  add(
    Boolean(a.basis) && !/[。！？]/.test(basisInner),
    "根拠が1文",
    a.basis ? (/[。！？]/.test(basisInner) ? "2文以上ある" : "1文") : "無い",
  );

  // 日付
  add(DATE_RE.test(a.published ?? "") && DATE_RE.test(a.updated ?? ""), "日付", `${a.published} / ${a.updated}（YYYY-MM-DD）`);

  // 使わない言葉
  const hits = NG_WORDS.filter((w) => w && all.includes(w));
  add(hits.length === 0, "使わない言葉", hits.length ? `「${hits.join("」「")}」がある` : "無い");

  // 参考：数字が出てくる文（根拠を人が確かめる）
  const numbered = [a.title, a.description, bodyText(a), cta.lead, a.basis]
    .join("\n")
    .split(/(?<=[。？！])|\n/)
    .map((x) => x.trim())
    .filter((x) => /[0-9０-９]/.test(x));

  return { results, numbered };
}

if (!existsSync(DATA)) {
  console.log("まだ記事がありません（data/articles.json が無い）。1本目を入れてから、もう一度動かしてください。");
  process.exit(1);
}
const articles = readJson(DATA);
if (!Array.isArray(articles)) {
  console.error("data/articles.json が配列になっていません。[ {記事1}, {記事2} ] の形にしてください。");
  process.exit(1);
}

const slugs = articles.map((a) => a.slug);
let failed = 0;

console.log(`記事の検査（docs/article-rules.md）: ${articles.length}本\n`);

for (const a of articles) {
  const { results, numbered } = checkArticle(a, slugs);
  const ng = results.filter(([ok]) => !ok);
  failed += ng.length;

  console.log(`■ /articles/${a.slug}「${a.title}」`);
  for (const [ok, label, detail] of results) {
    console.log(`  ${ok ? "OK" : "NG"}  ${label.padEnd(10, "　")} ${detail}`);
  }
  if (numbered.length) {
    console.log("  参考：数字が出てくる文（根拠があるかを人が確かめる）");
    for (const s of numbered) console.log(`    - ${s}`);
  }
  console.log("");
}

if (failed) {
  console.log(`結果: ${failed}個の決まりから外れています。上の NG を直してください。`);
  process.exit(1);
}
console.log("結果: 全部の記事が、数えられる決まりを全部通りました。");
