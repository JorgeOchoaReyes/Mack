import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { blocks, Markdown } from "../src/components/chat/Markdown";

const html = (text: string) => renderToStaticMarkup(createElement(Markdown, { text, projectId: "p" }));
const formulas = (h: string) => (h.match(/class="md-math( md-math-display)?"/g) ?? []).length;

describe("math in chat messages", () => {
  it("typesets inline and display TeX, and keeps _ and * inside it out of italics", () => {
    const h = html("set $$m := 2 A K + r$$ so $m^2 = A t + B$ with $t_0 \\ge 1$ and $\\gcd(r, A) = 1$.");
    expect(formulas(h)).toBe(4);
    expect(h).toContain("md-math-display");
    expect(h).toContain('class="katex"');
    expect(h).not.toContain("<em>");
    expect(h).not.toContain("$");
  });

  it("renders the message that showed raw LaTeX", () => {
    const text = [
      "1. $m \\bmod 2 = r \\bmod 2 = 1$! So $m$ is ODD!",
      "2. $m^2 = 4 A^2 K^2 + 4 A K r + r^2 = A (4 A K^2 + 4 K r + t0) + B = A t + B$ with $t := 4 A K^2 + 4 K r + t0 \\ge t_0$!",
      "",
      "* If $p \\mid r$: pick $s \\equiv 1 \\pmod p$, then $2 A s + r \\equiv 2 A \\not\\equiv 0 \\pmod p$!",
    ].join("\n");
    const h = html(text);
    expect(formulas(h)).toBe(7);
    expect(h).not.toMatch(/\$[a-z\\]/);
  });

  it("reads \\( \\) and \\[ \\], and display math over several lines", () => {
    expect(formulas(html("so \\(x^2\\) and \\[y = 1\\]."))).toBe(2);
    const b = blocks("Then\n$$\n\\sigma(N) = 2N\n$$\ndone");
    expect(b.map((x) => x.kind)).toEqual(["p", "math", "p"]);
    expect(html("Then\n$$\n\\sigma(N) = 2N\n$$")).toContain("md-math-block");
    // Still streaming in: shown as source until it closes.
    expect(blocks("$$\n\\sigma(N")[0]).toMatchObject({ kind: "math", open: true });
  });

  it("leaves prices and code alone, and shows TeX it cannot parse as its source", () => {
    expect(formulas(html("It costs $5 and $10 per run."))).toBe(0);
    expect(formulas(html("Use `$x$` in code."))).toBe(0);
    expect(html("broken $\\frac{1$ here")).toContain("katex-error");
  });

  it("lets no markup through from the model's TeX", () => {
    const h = html("$\\href{javascript:alert(1)}{x}$ and $\\htmlClass{evil}{y}$ and $\\url{javascript:x}$ and $<img src=x onerror=alert(1)>$");
    // The source may show as text (in a tooltip or KaTeX's error), but never as markup: no link, class or image.
    expect(h).not.toMatch(/<a[\s>]/);
    expect(h).not.toContain("href=");
    expect(h).not.toContain('class="evil"');
    expect(h).not.toMatch(/<img[\s>]/);
  });
});
