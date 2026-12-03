import katex from "katex";
import { memo } from "react";

const parts = /(?<!\\)\$(?!\$)([^$\n]+)(?<!\\)\$(?!\$)/g;

export const FigureText = memo(function FigureText({ text }: { text: string }) {
  if (!text.includes("$")) return text;
  const fragments = [];
  let offset = 0;
  for (const match of text.matchAll(parts)) {
    const index = match.index;
    if (index > offset) fragments.push(text.slice(offset, index));
    const markup = katex.renderToString(match[1], { throwOnError: false, trust: false, maxExpand: 100, maxSize: 10 });
    fragments.push(<span key={index} dangerouslySetInnerHTML={{ __html: markup }} />);
    offset = index + match[0].length;
  }
  fragments.push(text.slice(offset));
  return fragments;
});
