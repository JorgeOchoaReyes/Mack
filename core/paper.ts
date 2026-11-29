// A formal write-up of what Lean verified in a problem: a LaTeX paper whose
// theorems are exactly the problem's Proved list. The model writes the prose
// (introduction, statements in mathematical notation, proofs in words that
// follow the Lean proofs, discussion); Mack writes the preamble and the
// appendix itself, with every statement and proof exactly as Lean accepted it
// and how it was checked, so the paper never claims more than Lean showed.

import { execFile } from "node:child_process";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

export type PaperItem = { file: string; theorem?: string; summary?: string; statement: string; proof: string; how: "verify_lean" | "proof_run" };

export const PAPER_PROMPT = `You write a short, to-the-point mathematical paper, in LaTeX, about results that Lean 4 with Mathlib has already verified. The reader is a mathematician who does not read Lean and wants the main results quickly.

Keep it short: about two to four pages. No long background, no restating of definitions everyone knows, no repetition.

Rules:
- Every theorem, lemma or proposition in the paper is one of the verified results you are given; never state anything else as one. Not every verified result needs to be a theorem: make theorems only of the main results, the ones that answer the problem or come closest to it (usually one to five). State each in ordinary mathematical notation, with \\label{lean:NAME} where NAME is its Lean name, and write "(Lean: \\texttt{NAME})" after its title, with every _ in NAME written \\_ inside \\texttt (as in \\texttt{euler\\_form}).
- Give each main result a proof idea of two to five sentences that follows its Lean proof: the key steps and facts, not every line.
- Put the remaining verified results (helper lemmas, small cases) in one compact list, "Also verified in Lean", one line each in plain words with its Lean name, and no proofs.
- Anything else (known results, the open problem itself, things you believe but Lean did not check) goes in a remark, a conjecture or the prose, cited from the sources given when there is one, never as a theorem. Never invent a reference: cite only the sources listed, as \\url{...} or by their title.
- Be honest about scope in one or two sentences: what is proved here and what remains open.
- Mack adds an appendix with the exact Lean statement of every result and how it was checked; refer to it as Appendix~\\ref{app:lean} and do not write it yourself.
- Use only these environments: theorem, lemma, proposition, corollary, definition, remark, conjecture, proof, and standard LaTeX (sections, itemize, enumerate, equation, align). No packages, no \\documentclass, no \\begin{document}.

Shape: a one-paragraph introduction (the problem and what is shown), the main results with their proof ideas, the "Also verified in Lean" list, and two or three sentences on what remains open.

Reply in exactly this form and nothing else:
<title>the paper's title</title>
<abstract>two or three sentences</abstract>
<body>
\\section{Introduction}
…
</body>`;

/** What the model is given: the problem, the plan's goal and outlook, the sources, and every verified result with its Lean. */
export function paperRequest(o: { problem: string; goal?: string; outlook?: string; sources?: string[]; items: PaperItem[] }): string {
  return [
    `Problem: ${o.problem}`,
    o.goal ? `Goal: ${o.goal}` : "",
    o.outlook ? `Where it stands: ${o.outlook}` : "",
    o.sources?.length ? `Sources you may cite:\n${o.sources.map((s) => `- ${s}`).join("\n")}` : "Sources you may cite: none given.",
    "",
    `The ${o.items.length} results Lean verified:`,
    ...o.items.map((x, i) =>
      [`### ${i + 1}. ${x.theorem ?? x.file}${x.summary ? `: ${x.summary}` : ""}`, `Statement (${x.file}):`, "```lean", x.statement.trim(), "```", "Accepted proof:", "```lean", x.proof.trim(), "```"].join("\n"),
    ),
  ]
    .filter((l) => l !== "")
    .join("\n");
}

export type PaperParts = { title: string; abstract: string; body: string };

/** The title, abstract and body of the model's reply; throws when one is missing. */
export function parsePaper(reply: string): PaperParts {
  const text = reply.replace(/<think>[\s\S]*?<\/think>/g, "");
  const tag = (name: string) => new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(text)?.[1]?.trim();
  const title = tag("title");
  const abstract = tag("abstract");
  const body = tag("body");
  if (!title || !abstract || !body) throw new Error(`the reply has no <${!title ? "title" : !abstract ? "abstract" : "body"}> part`);
  if (/\\documentclass|\\begin\{document\}|\\usepackage/.test(body)) throw new Error("the body must not have a preamble");
  return { title, abstract, body };
}

/** The verified results the body never names: each should be a theorem of the paper. */
export function unmentioned(body: string, items: PaperItem[]): string[] {
  return items.map((x) => x.theorem ?? x.file).filter((n) => !body.includes(n));
}

/** Lean's common symbols, for pdfLaTeX (XeLaTeX and LuaLaTeX read them from the font). */
const UNICODE: Record<string, string> = {
  "ℕ": "\\ensuremath{\\mathbb{N}}", "ℤ": "\\ensuremath{\\mathbb{Z}}", "ℚ": "\\ensuremath{\\mathbb{Q}}", "ℝ": "\\ensuremath{\\mathbb{R}}", "ℂ": "\\ensuremath{\\mathbb{C}}",
  "→": "\\ensuremath{\\to}", "←": "\\ensuremath{\\leftarrow}", "↔": "\\ensuremath{\\leftrightarrow}", "∀": "\\ensuremath{\\forall}", "∃": "\\ensuremath{\\exists}",
  "¬": "\\ensuremath{\\neg}", "∧": "\\ensuremath{\\wedge}", "∨": "\\ensuremath{\\vee}", "≤": "\\ensuremath{\\le}", "≥": "\\ensuremath{\\ge}", "≠": "\\ensuremath{\\ne}",
  "∣": "\\ensuremath{\\mid}", "∑": "\\ensuremath{\\sum}", "∏": "\\ensuremath{\\prod}", "λ": "\\ensuremath{\\lambda}", "σ": "\\ensuremath{\\sigma}", "φ": "\\ensuremath{\\varphi}",
  "⟨": "\\ensuremath{\\langle}", "⟩": "\\ensuremath{\\rangle}", "·": "\\ensuremath{\\cdot}", "∈": "\\ensuremath{\\in}", "∉": "\\ensuremath{\\notin}", "⊆": "\\ensuremath{\\subseteq}",
  "∘": "\\ensuremath{\\circ}", "≡": "\\ensuremath{\\equiv}", "⁻": "\\ensuremath{^{-}}", "¹": "\\ensuremath{^1}", "²": "\\ensuremath{^2}", "↑": "\\ensuremath{\\uparrow}", "×": "\\ensuremath{\\times}",
};

const latexText = (s: string) => s.replace(/[\\{}$&#%_^~]/g, (c) => ({ "\\": "\\textbackslash{}", "~": "\\textasciitilde{}", "^": "\\textasciicircum{}" })[c] ?? `\\${c}`);

/** A frozen statement as the appendix shows it: without its imports and without the `sorry` that stands for the proof. */
export function leanStatement(source: string): string {
  return source
    .split(/\r?\n/)
    .filter((l) => !/^\s*import\s/.test(l))
    .join("\n")
    .replace(/:=\s*by\s+sorry\s*$/, "")
    .replace(/:=\s*sorry\s*$/, "")
    .trim();
}

/** The whole .tex: Mack's preamble, the model's title, abstract and body, and Mack's appendix with the Lean exactly as accepted. */
export function assemblePaper(o: { parts: PaperParts; items: PaperItem[]; problem: string; model: string; date: string }): string {
  const how = (x: PaperItem) => (x.how === "verify_lean" ? "Mack's strict verifier (\\texttt{verify\\_lean})" : "a Mack proof run, checked by its strict verifier");
  const appendix = o.items
    .map((x) =>
      [
        `\\subsection*{\\texttt{${latexText(x.theorem ?? x.file)}}}`,
        `Statement in \\texttt{${latexText(x.file)}}; proof accepted by ${how(x)}, with no \\texttt{sorry} and only the standard axioms.`,
        "\\begin{Verbatim}[fontsize=\\small,frame=single,breaklines]",
        leanStatement(x.statement),
        "\\end{Verbatim}",
      ].join("\n"),
    )
    .join("\n\n");
  return `% Written with Mack (${latexText(o.model)}) on ${o.date}. The appendix is Mack's own, from the proofs Lean accepted.
% Compile with XeLaTeX, LuaLaTeX or Tectonic (best for Lean's symbols), or pdfLaTeX.
\\documentclass[11pt]{article}
\\usepackage{iftex}
\\ifPDFTeX
  \\usepackage[utf8]{inputenc}
  \\usepackage[T1]{fontenc}
  \\usepackage{newunicodechar}
${Object.entries(UNICODE)
  .map(([c, t]) => `  \\newunicodechar{${c}}{${t}}`)
  .join("\n")}
\\else
  \\usepackage{fontspec}
  \\IfFontExistsTF{DejaVu Sans Mono}{\\setmonofont{DejaVu Sans Mono}[Scale=0.9]}{}
\\fi
\\usepackage{amsmath,amssymb,amsthm}
\\usepackage{fvextra}
\\usepackage[margin=1in]{geometry}
\\usepackage{hyperref}
\\newtheorem{theorem}{Theorem}[section]
\\newtheorem{lemma}[theorem]{Lemma}
\\newtheorem{proposition}[theorem]{Proposition}
\\newtheorem{corollary}[theorem]{Corollary}
\\theoremstyle{definition}
\\newtheorem{definition}[theorem]{Definition}
\\newtheorem{conjecture}[theorem]{Conjecture}
\\theoremstyle{remark}
\\newtheorem{remark}[theorem]{Remark}

\\title{${o.parts.title}}
\\author{Written with Mack\\\\\\small Every theorem was checked by Lean~4 with Mathlib; see Appendix~\\ref{app:lean}.}
\\date{${latexText(o.date)}}

\\begin{document}
\\maketitle
\\begin{abstract}
${o.parts.abstract}
\\end{abstract}

${o.parts.body}

\\appendix
\\section{The Lean proofs}\\label{app:lean}
Each result above was stated and proved in Lean~4 with Mathlib for the problem \`\`${latexText(o.problem)}''. Below is the exact Lean statement of each verified result and how it was checked; each full proof is in the problem's files, under the name given, and the proof ideas in the paper follow them. ${o.items.length === 1 ? "Only this result is verified" : `Only these ${o.items.length} results are verified`}; anything else in the paper is cited or labelled as a remark or conjecture.

${appendix}
\\end{document}
`;
}

/** The first LaTeX engine on this computer that can build the paper, tried in order of how well each handles Lean's symbols. */
const ENGINES: { cmd: string; args: (tex: string) => string[] }[] = [
  { cmd: "tectonic", args: (tex) => ["--keep-logs", tex] },
  { cmd: "latexmk", args: (tex) => ["-xelatex", "-interaction=nonstopmode", "-halt-on-error", tex] },
  { cmd: "xelatex", args: (tex) => ["-interaction=nonstopmode", "-halt-on-error", tex] },
  { cmd: "lualatex", args: (tex) => ["-interaction=nonstopmode", "-halt-on-error", tex] },
  { cmd: "pdflatex", args: (tex) => ["-interaction=nonstopmode", "-halt-on-error", tex] },
];

const run = (cmd: string, args: string[], cwd: string) =>
  new Promise<{ ok: boolean; missing: boolean; out: string }>((resolve) =>
    execFile(cmd, args, { cwd, timeout: 180_000, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) =>
      resolve({ ok: !err, missing: (err as NodeJS.ErrnoException | null)?.code === "ENOENT", out: `${stdout}${stderr}` }),
    ),
  );

/** Write paper/<name>.tex and build the PDF with the first LaTeX engine found. The PDF is absent when none is installed or the build failed. */
export async function savePaper(folder: string, name: string, tex: string): Promise<{ tex: string; pdf?: string; engine?: string; buildError?: string }> {
  const dir = join(folder, "paper");
  await mkdir(dir, { recursive: true });
  const file = `${name}.tex`;
  await writeFile(join(dir, file), tex, "utf8");
  // An engine that fails (a font or package its installation lacks) hands over to the next one.
  let failed: { engine: string; buildError: string } | undefined;
  for (const e of ENGINES) {
    const r = await run(e.cmd, e.args(file), dir);
    if (r.missing) continue;
    if (!r.ok) {
      failed ??= { engine: e.cmd, buildError: r.out.split("\n").filter((l) => l.startsWith("!")).slice(0, 3).join(" ") || "the LaTeX build failed" };
      continue;
    }
    // The cross-references settle on a second pass (Tectonic and latexmk do that themselves).
    if (e.cmd !== "tectonic" && e.cmd !== "latexmk") await run(e.cmd, e.args(file), dir);
    return { tex: join(dir, file), pdf: join(dir, `${name}.pdf`), engine: e.cmd };
  }
  return { tex: join(dir, file), ...(failed ?? {}) };
}

/** A paper Mack wrote in a problem's paper/ folder. Paths are relative to the problem folder. */
export type PaperInfo = { name: string; title: string; tex?: string; pdf?: string; results: number; at: number };

/** The papers in a problem folder, newest first: each .tex with its PDF when there is one, and what it says about itself. */
export async function listPapers(folder: string): Promise<PaperInfo[]> {
  let names: string[];
  try {
    names = await readdir(join(folder, "paper"));
  } catch {
    return [];
  }
  const out = new Map<string, PaperInfo>();
  for (const f of names) {
    const m = /^(.+)\.(tex|pdf)$/i.exec(f);
    if (!m) continue;
    const [, name, ext] = m;
    const info = out.get(name) ?? { name, title: name, results: 0, at: 0 };
    const at = (await stat(join(folder, "paper", f))).mtimeMs;
    info.at = Math.max(info.at, at);
    if (ext.toLowerCase() === "pdf") info.pdf = `paper/${f}`;
    else {
      info.tex = `paper/${f}`;
      const tex = await readFile(join(folder, "paper", f), "utf8").catch(() => "");
      info.title = /\\title\{([^}]*)\}/.exec(tex)?.[1]?.trim() || name;
      // Mack's appendix gives each verified result a subsection of its own.
      info.results = (tex.match(/\\subsection\*\{\\texttt\{/g) ?? []).length;
    }
    out.set(name, info);
  }
  return [...out.values()].sort((a, b) => b.at - a.at);
}
