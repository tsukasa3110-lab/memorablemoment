// 記事の本文の強調（記事の部品一式 dojo-article-kit）。決まりは docs/article-rules.md の4章。
//   ==大事な1文==  → 蛍光ペンの帯と太字（見出しごとに1つ）
//   __読み落とすと困る注意__ → 太い下線と濃い色（見出しごとに1つまで）
//   **覚えてほしい言葉** → 太字
// 色だけに頼らず、太字・面・下線を役割ごとに使い分ける。
import { Fragment } from "react";

const TOKEN = /(==[^=\n]+?==|__[^_\n]+?__|\*\*[^*\n]+?\*\*)/g;

export function RichText({ text }: { text: string }) {
  const parts = text.split(TOKEN);
  return (
    <>
      {parts.map((part, i) => {
        if (part.length > 4 && part.startsWith("==") && part.endsWith("==")) {
          return (
            <mark key={i} className="article-marker">
              {part.slice(2, -2)}
            </mark>
          );
        }
        if (part.length > 4 && part.startsWith("__") && part.endsWith("__")) {
          return (
            <strong key={i} className="article-caution">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={i} className="article-term">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}
