// Google 用の目次（/sitemap.xml）。トップページ・記事の一覧・全部の記事を載せる（記事の部品一式 dojo-article-kit）
import type { MetadataRoute } from "next";
import { ARTICLES, SITE_URL } from "./articles/data";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/articles`, changeFrequency: "weekly", priority: 0.8 },
    ...ARTICLES.map((a) => ({
      url: `${SITE_URL}/articles/${a.slug}`,
      lastModified: a.updated,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
