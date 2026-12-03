// 記事の型（/articles/{slug}）：data/articles.json の1件から1ページを作る（記事の部品一式 dojo-article-kit）。
// 上から：題／結論の囲み／この記事でわかること／目次／見出しごとの本文（表・ポイントの囲み）／よくある質問／ボタン／根拠
// 並び・強調・囲みは全部の記事で同じ。色と文字は app/globals.css の変数（articles.css）から取る。
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../articles.css";
import {
  ARTICLES,
  FAQ_ID,
  SITE_URL,
  findArticle,
  formatDate,
  plain,
  readingMinutes,
  sectionId,
  sectionNo,
  type Block,
} from "../data";
import { RichText } from "../rich-text";

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

// data/articles.json に無いアドレスは「見つかりません」にする
export const dynamicParams = false;

export function generateStaticParams() {
  return ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = findArticle(slug);
  if (!article) return {};
  const url = `${SITE_URL}/articles/${article.slug}`;
  return {
    // ブラウザのタブに出る題名＝題、検索結果に出る説明＝説明文
    title: article.title,
    description: article.description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      title: article.title,
      description: article.description,
      publishedTime: article.published,
      modifiedTime: article.updated,
    },
  };
}

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case "p":
      return (
        <p className="article-p">
          <RichText text={block.text} />
        </p>
      );
    case "ul":
      return (
        <ul className="article-ul">
          {block.items.map((item) => (
            <li key={item}>
              <RichText text={item} />
            </li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol className="article-ol">
          {block.items.map((item) => (
            <li key={item}>
              <RichText text={item} />
            </li>
          ))}
        </ol>
      );
    case "table":
      return (
        <figure className="article-table">
          <figcaption>{block.caption}</figcaption>
          <div className="article-table-scroll">
            <table>
              <thead>
                <tr>
                  {block.head.map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, c) =>
                      c === 0 ? (
                        <th key={c} scope="row">
                          {cell}
                        </th>
                      ) : (
                        <td key={c}>{cell}</td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </figure>
      );
    case "point":
      return (
        <aside className="article-point">
          <p className="article-point-title">{block.title}</p>
          <p>
            <RichText text={block.text} />
          </p>
        </aside>
      );
  }
}

export default async function ArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const article = findArticle(slug);
  if (!article) notFound();

  const toc = [
    ...article.sections.map((s, i) => ({ id: sectionId(i), no: sectionNo(i), label: s.heading })),
    { id: FAQ_ID, no: "Q", label: "よくある質問" },
  ];
  const url = `${SITE_URL}/articles/${article.slug}`;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: article.title,
      description: article.description,
      datePublished: article.published,
      dateModified: article.updated,
      mainEntityOfPage: url,
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: article.faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: plain(f.a) },
      })),
    },
  ];

  return (
    <div className="article-page">
      <nav className="article-crumbs" aria-label="現在地">
        <Link href="/">トップ</Link>
        <span aria-hidden="true">/</span>
        <Link href="/articles">記事の一覧</Link>
      </nav>

      <article className="article">
        <header className="article-header">
          <h1 className="article-title">{article.title}</h1>
          <dl className="article-meta">
            <div>
              <dt>公開日</dt>
              <dd>
                <time dateTime={article.published}>{formatDate(article.published)}</time>
              </dd>
            </div>
            <div>
              <dt>更新日</dt>
              <dd>
                <time dateTime={article.updated}>{formatDate(article.updated)}</time>
              </dd>
            </div>
            <div>
              <dt>読む時間</dt>
              <dd>約{readingMinutes(article)}分</dd>
            </div>
          </dl>
        </header>

        <section className="article-conclusion" aria-labelledby="article-conclusion-label">
          <p id="article-conclusion-label" className="article-label">
            この記事の結論
          </p>
          <p className="article-conclusion-text">
            <RichText text={article.conclusion} />
          </p>
        </section>

        <section className="article-takeaways" aria-labelledby="article-takeaways-label">
          <p id="article-takeaways-label" className="article-label">
            この記事でわかること
          </p>
          <ul>
            {article.takeaways.map((t) => (
              <li key={t}>
                <RichText text={t} />
              </li>
            ))}
          </ul>
        </section>

        <nav className="article-toc" aria-labelledby="article-toc-title">
          <p id="article-toc-title" className="article-toc-title">
            この記事の目次
          </p>
          <ol>
            {toc.map((t) => (
              <li key={t.id}>
                <a href={`#${t.id}`}>
                  <span className="article-toc-no">{t.no}</span>
                  <span>{t.label}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {article.sections.map((s, i) => (
          <section key={s.heading} id={sectionId(i)} className="article-section" aria-labelledby={`${sectionId(i)}-h`}>
            <h2 id={`${sectionId(i)}-h`} className="article-h2">
              <span className="article-h2-no" aria-hidden="true">
                {sectionNo(i)}
              </span>
              <span>{s.heading}</span>
            </h2>
            {s.blocks.map((b, j) => (
              <BlockView key={j} block={b} />
            ))}
          </section>
        ))}

        <section id={FAQ_ID} className="article-section" aria-labelledby={`${FAQ_ID}-h`}>
          <h2 id={`${FAQ_ID}-h`} className="article-h2">
            <span className="article-h2-no" aria-hidden="true">
              Q
            </span>
            <span>よくある質問</span>
          </h2>
          <dl className="article-faq">
            {article.faq.map((f) => (
              <div key={f.q} className="article-faq-item">
                <dt>
                  <span className="article-faq-mark" aria-hidden="true">
                    Q
                  </span>
                  <span>{f.q}</span>
                </dt>
                <dd>
                  <span className="article-faq-mark is-answer" aria-hidden="true">
                    A
                  </span>
                  <span>
                    <RichText text={f.a} />
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <aside className="article-cta" aria-label="次にすること">
          <p className="article-cta-lead">{article.cta.lead}</p>
          <a className="article-cta-button" href={article.cta.href}>
            {article.cta.label}
          </a>
        </aside>

        <p className="article-basis">{article.basis}</p>
      </article>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </div>
  );
}
