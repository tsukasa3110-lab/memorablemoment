// 記事の一覧（/articles）。新しい記事が上（記事の部品一式 dojo-article-kit）
import type { Metadata } from "next";
import Link from "next/link";
import "./articles.css";
import { ARTICLES, SITE_URL, formatDate } from "./data";

export const metadata: Metadata = {
  title: "記事の一覧",
  description: "このサイトの記事の一覧です。",
  alternates: { canonical: `${SITE_URL}/articles` },
};

export default function ArticlesPage() {
  return (
    <div className="article-page">
      <nav className="article-crumbs" aria-label="現在地">
        <Link href="/">トップ</Link>
        <span aria-hidden="true">/</span>
        <span>記事の一覧</span>
      </nav>
      <h1 className="article-title">記事の一覧</h1>
      <ul className="article-list">
        {ARTICLES.map((a) => (
          <li key={a.slug}>
            <Link href={`/articles/${a.slug}`} className="article-card">
              <span className="article-card-title">{a.title}</span>
              <span className="article-card-desc">{a.description}</span>
              <span className="article-card-date">更新日 {formatDate(a.updated)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
