import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { assemblePaper, paperRequest, parsePaper, savePaper, unmentioned, type PaperItem } from "../core/paper";

const items: PaperItem[] = [
  { file: "OddPerfect/Touchard.lean", theorem: "touchard_congruence", summary: "N ≡ 1 mod 12 or 9 mod 36", statement: "theorem touchard_congruence (N : ℕ) : True := by sorry", proof: "theorem touchard_congruence (N : ℕ) : True := trivial", how: "verify_lean" },
  { file: "OddPerfect/Euler.lean", theorem: "euler_opn_form", statement: "theorem euler_opn_form : True := by sorry", proof: "theorem euler_opn_form : True := trivial", how: "proof_run" },
];
const reply = `<think>plan</think><title>Necessary conditions for odd perfect numbers</title>
<abstract>We prove two classical conditions in Lean.</abstract>
<body>
\\section{Introduction}
\\begin{theorem}[Touchard] (Lean: \\texttt{touchard_congruence})\\label{lean:touchard_congruence} ...\\end{theorem}
See Appendix~\\ref{app:lean}.
</body>`;

describe("a paper from what Lean verified", () => {
  it("gives the model every verified statement and proof, and only the sources found", () => {
    const r = paperRequest({ problem: "Odd perfect numbers", goal: "g", sources: ["https://example.org/touchard"], items });
    expect(r).toContain("The 2 results Lean verified");
    expect(r).toContain("theorem touchard_congruence (N : ℕ) : True := trivial");
    expect(r).toContain("- https://example.org/touchard");
    expect(paperRequest({ problem: "P", items })).toContain("Sources you may cite: none given.");
  });

  it("reads the model's title, abstract and body, and refuses a reply without them or with its own preamble", () => {
    const p = parsePaper(reply);
    expect(p.title).toBe("Necessary conditions for odd perfect numbers");
    expect(p.body).toMatch(/^\\section\{Introduction\}/);
    expect(() => parsePaper("<title>t</title><body>b</body>")).toThrow(/abstract/);
    expect(() => parsePaper("<title>t</title><abstract>a</abstract><body>\\documentclass{article}</body>")).toThrow(/preamble/);
    expect(unmentioned(p.body, items)).toEqual(["euler_opn_form"]);
  });

  it("adds Mack's own appendix with every statement exactly as accepted, and how each was checked", () => {
    const tex = assemblePaper({ parts: parsePaper(reply), items, problem: "Odd perfect numbers", model: "kimi", date: "2026-11-29" });
    expect(tex).toMatch(/^% Written with Mack/);
    expect(tex).toContain("\\section{The Lean proofs}\\label{app:lean}");
    // Statements only, without imports or the sorry; the proofs stay in the problem's files.
    expect(tex).toContain("theorem euler_opn_form : True\n");
    expect(tex).not.toContain(":= trivial");
    expect(tex).not.toContain("by sorry");
    expect(tex).toContain("verify\\_lean");
    expect(tex).toContain("a Mack proof run");
    expect(tex).toContain("\\newunicodechar{ℕ}");
    expect(tex).toContain("``Odd perfect numbers''");
    expect(tex.trim().endsWith("\\end{document}")).toBe(true);
  });

  it("saves the .tex in the problem's paper folder, with a PDF only when a LaTeX engine built one", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mack-paper-"));
    const tex = assemblePaper({ parts: parsePaper(reply), items, problem: "P", model: "m", date: "2026-11-29" });
    const r = await savePaper(dir, "odd-2026-11-29", tex);
    expect(r.tex).toBe(join(dir, "paper", "odd-2026-11-29.tex"));
    expect(readFileSync(r.tex, "utf8")).toBe(tex);
    if (r.pdf) expect(existsSync(r.pdf)).toBe(true);
  }, 200_000);
});

describe("the papers of a problem", () => {
  it("lists each paper once with its PDF, title and number of verified results, newest first", async () => {
    const { listPapers } = await import("../core/paper");
    const { mkdirSync, writeFileSync, utimesSync } = await import("node:fs");
    const dir = mkdtempSync(join(tmpdir(), "mack-papers-"));
    expect(await listPapers(dir)).toEqual([]);
    mkdirSync(join(dir, "paper"));
    const tex = assemblePaper({ parts: parsePaper(reply), items, problem: "P", model: "m", date: "2026-11-29" });
    writeFileSync(join(dir, "paper", "odd-2026-11-28.tex"), "\\title{An older draft}\n");
    utimesSync(join(dir, "paper", "odd-2026-11-28.tex"), new Date("2026-11-28"), new Date("2026-11-28"));
    writeFileSync(join(dir, "paper", "odd-2026-11-29.tex"), tex);
    writeFileSync(join(dir, "paper", "odd-2026-11-29.pdf"), "%PDF");
    writeFileSync(join(dir, "paper", "odd-2026-11-29.log"), "build log");
    const list = await listPapers(dir);
    expect(list.map((p) => p.name)).toEqual(["odd-2026-11-29", "odd-2026-11-28"]);
    expect(list[0]).toMatchObject({ title: "Necessary conditions for odd perfect numbers", tex: "paper/odd-2026-11-29.tex", pdf: "paper/odd-2026-11-29.pdf", results: 2 });
    expect(list[1]).toMatchObject({ title: "An older draft", results: 0 });
    expect(list[1].pdf).toBeUndefined();
  });
});

describe("a concise paper", () => {
  it("asks for main results only, short proof ideas and one list of the rest", async () => {
    const { PAPER_PROMPT, leanStatement } = await import("../core/paper");
    expect(PAPER_PROMPT).toMatch(/two to four pages/);
    expect(PAPER_PROMPT).toMatch(/Also verified in Lean/);
    expect(PAPER_PROMPT).toMatch(/proof idea of two to five sentences/);
    expect(leanStatement("import Mathlib\n\nopen Nat\n\ntheorem t (n : ℕ) : n = n := by sorry\n")).toBe("open Nat\n\ntheorem t (n : ℕ) : n = n");
  });
});
