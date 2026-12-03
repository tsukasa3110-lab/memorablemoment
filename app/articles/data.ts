// 記事のデータ（data/articles.json）を読み込み、型を付けて渡す（記事の部品一式 dojo-article-kit）。
// 記事の決まりは docs/article-rules.md。形は scripts/check-articles.mjs で検査している。
import articlesJson from "@/data/articles.json";

/** 公開しているアドレス（https:// から。最後の / は付けない）。入れるときに __SITE_URL__ を書き換える */
export const SITE_URL = "https://memorablemoment.vercel.app";

export type Block =
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "table"; caption: string; head: string[]; rows: string[][] }
  | { type: "point"; title: string; text: string };

export interface Section {
  heading: string;
  blocks: Block[];
}

export interface Faq {
  q: string;
  a: string;
}

export interface Article {
  slug: string;
  keyword: string;
  title: string;
  description: string;
  published: string;
  updated: string;
  conclusion: string;
  takeaways: string[];
  sections: Section[];
  faq: Faq[];
  cta: { lead: string; label: string; href: string };
  basis: string;
}

/** 新しい記事が上（公開日の新しい順） */
export const ARTICLES: Article[] = (articlesJson as unknown as Article[])
  .slice()
  .sort((a, b) => b.published.localeCompare(a.published));

export function findArticle(slug: string): Article | undefined {
  return ARTICLES.find((a) => a.slug === slug);
}

export const FAQ_ID = "faq";

export function sectionId(index: number): string {
  return `s${index + 1}`;
}

/** 見出しの番号（01・02…） */
export function sectionNo(index: number): string {
  return String(index + 1).padStart(2, "0");
}

/** 2026-12-03 → 2026年12月3日 */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${y}年${m}月${d}日`;
}

/** 強調の印（==・__・**）を外した文字 */
export function plain(text: string): string {
  return text.replace(/==|__|\*\*/g, "");
}

/** 読む時間のめやす（1分に500字） */
export function readingMinutes(a: Article): number {
  const parts = [a.conclusion, ...a.takeaways];
  for (const s of a.sections) {
    parts.push(s.heading);
    for (const b of s.blocks) {
      if (b.type === "p") parts.push(b.text);
      else if (b.type === "ul" || b.type === "ol") parts.push(...b.items);
      else if (b.type === "table") parts.push(b.caption, ...b.head, ...b.rows.flat());
      else parts.push(b.title, b.text);
    }
  }
  for (const f of a.faq) parts.push(f.q, f.a);
  const chars = plain(parts.join("")).replace(/\s/g, "").length;
  return Math.max(1, Math.round(chars / 500));
}
