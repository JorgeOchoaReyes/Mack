// TeX in chat messages, typeset with KaTeX. KaTeX builds the markup itself from
// the TeX (with `trust` off it allows no links, classes, styles or raw HTML), so
// model text still cannot inject markup of its own; a formula KaTeX cannot parse
// is shown as its source, in red.

import katex from "katex";
import "katex/dist/katex.min.css";
import { memo } from "react";

/** Typeset formulas, so a long chat's math is built once, not on every render. */
const cache = new Map<string, string>();
const CACHE_LIMIT = 5000;

export function texHtml(tex: string, display: boolean): string {
  const key = `${display ? "D" : "I"}${tex}`;
  let html = cache.get(key);
  if (html === undefined) {
    html = katex.renderToString(tex, { displayMode: display, throwOnError: false, trust: false, strict: "ignore", maxExpand: 500, maxSize: 20, output: "html" });
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value!);
    cache.set(key, html);
  }
  return html;
}

export const TeX = memo(function TeX({ tex, display = false }: { tex: string; display?: boolean }) {
  // eslint-disable-next-line react/no-danger -- KaTeX's own output, built with trust off.
  return <span className={display ? "md-math md-math-display" : "md-math"} title={tex} dangerouslySetInnerHTML={{ __html: texHtml(tex, display) }} />;
});
