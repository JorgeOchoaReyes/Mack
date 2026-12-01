// Long-running research on one problem, kept in the repo so it survives from one
// cloud session to the next and can be published:
//
//   research/<slug>/
//     problem.json   what is being worked on, in words (title, goal, notes)
//     Goal.lean      the target theorem, proved by `sorry`
//     progress.json  every verified lemma and every session so far
//     Lemmas.lean    Goal.lean's preamble and every verified lemma, in order:
//                    CI checks it with Lean (no errors, no sorry, standard axioms)
//     Proof.lean     the goal proved, once a session proves it
//     notebook/      the research assistant's own folder, when the problem is given in
//                    words: its notes, Lean files and plan (notebook/.mack/plan.json),
//                    whose Proved list is what a Lean verifier accepted; CI verifies each
//                    statement and proof pair again
//     traces/        each session's full trace, <session>.jsonl.gz (core/research-traces.ts)
//
// Only what Lean accepts counts as progress; a session's plans and failed
// attempts are in its traces, which the site shows but nothing builds on.

import { extractStatement, forbiddenToken, theoremName } from "./lean/rules";

export const RESEARCH_DIR = "research";
export const RESEARCH_FILES = ["problem.json", "Goal.lean", "progress.json", "Lemmas.lean", "Proof.lean", "notebook", "traces"] as const;
/** The research assistant's folder inside a problem folder (a words-mode session). */
export const NOTEBOOK = "notebook";

export type ResearchProblem = {
  slug: string;
  title: string;
  /** What is wanted, in words: the open problem, and the partial results worth formalizing on the way. */
  goal: string;
  /** Where the problem and the known results come from (papers, links). */
  sources?: string[];
  /** The GitHub account that shared it from Mack, shown with the problem on the site. */
  by?: string;
  /** The problem catalogue entry this work is on (problems/, core/problems.ts): it is credited on the site. */
  catalog?: string;
  /**
   * The proof of the catalogue's statement, relative to the problem folder, when the work claims to solve it. CI
   * verifies it against the catalogue as main holds it before the pull request can be merged.
   */
  solution?: string;
  /** Work kept in another repository: Mack lists the problem and links there, and checks nothing of it. */
  link?: { repo: string; url: string; contributor: string };
};

/** A helper lemma Lean verified in a session, kept for every later one. */
export type ResearchLemma = { name: string; source: string; session: string; at: string };

export type ResearchSession = {
  id: string;
  at: string;
  method: string;
  provider: string;
  model: string;
  effort?: string;
  attempts: number;
  modelErrors?: number;
  ms: number;
  usd: number;
  /** solved: Goal.lean proved; open: not yet; stopped: time, budget or a stop ended it; billing: the provider refused to bill. */
  outcome: "solved" | "open" | "stopped" | "billing";
  newLemmas: string[];
  message?: string;
  url?: string;
  /** The session's full trace, relative to the problem folder (traces/<id>.jsonl.gz). */
  trace?: string;
};

export type ResearchProgress = { lemmas: ResearchLemma[]; sessions: ResearchSession[] };

export const emptyProgress = (): ResearchProgress => ({ lemmas: [], sessions: [] });

/** Everything in Goal.lean before the theorem: imports, opens, options and definitions every lemma may use. */
export function preambleOf(goal: string): string {
  const statement = extractStatement(goal);
  const at = statement ? goal.indexOf(statement) : -1;
  return (at > 0 ? goal.slice(0, at) : goal.split("\n").filter((l) => /^(import|open|set_option|namespace|section|variable|noncomputable)\b/.test(l)).join("\n") + "\n").trimEnd() + "\n";
}

/** The goal's theorem name, which no lemma may take. */
export const goalName = (goal: string): string | undefined => {
  const s = extractStatement(goal);
  return s ? theoremName(s) : undefined;
};

/** Lemmas.lean: the preamble and every lemma, in the order they were verified (a later one may use an earlier one). */
export function lemmasFile(goal: string, lemmas: Pick<ResearchLemma, "name" | "source">[]): string {
  return `${preambleOf(goal)}\n${lemmas.map((l) => `-- ${l.name}\n${l.source.trim()}\n`).join("\n")}`;
}

/** The axioms Mack accepts in a proof (as its strict verifier does). */
export const STANDARD_AXIOMS = ["propext", "Classical.choice", "Quot.sound"] as const;

/**
 * Lemmas.lean with a random marker printed, then `#print axioms` for each lemma, for the check. Only the lines right
 * after the marker are read, one per lemma in order, so text the file itself prints cannot pass for the report.
 */
export const axiomsProbe = (file: string, names: string[], marker: string): string => `${file}\n#print "${marker}"\n${names.map((n) => `#print axioms ${n}`).join("\n")}\n`;

/**
 * Why a lemma file is not progress, from what Lean printed for `axiomsProbe` (empty when it is): a forbidden token,
 * an error, a `sorry`, an axiom outside the standard three, or a report that is not one line per lemma.
 * `errors` are Lean's error messages.
 */
export function lemmaFileProblem(file: string, names: string[], output: string, errors: string[], marker: string): string {
  const tok = forbiddenToken(file);
  if (tok) return `Lemmas.lean uses \`${tok}\`, which a proof may not`;
  if (file.includes(marker)) return "Lemmas.lean contains the check's marker";
  if (errors.length) return `Lean reports errors: ${errors.slice(0, 3).join(" | ").slice(0, 400)}`;
  const lines = output.replace(/\r\n/g, "\n").split("\n");
  const at = lines.findIndex((l) => l.trim() === marker);
  if (at === -1 || lines.filter((l) => l.includes(marker)).length !== 1) return "Lean's axioms report is missing";
  const report = lines.slice(at + 1).filter((l) => l.trim());
  for (const [i, name] of names.entries()) {
    const line = report[i] ?? "";
    if (!line.startsWith(`'${name}' `)) return `Lean printed no axioms for ${name}: is it declared?`;
    const tail = line.slice(name.length + 3);
    if (tail === "does not depend on any axioms") continue;
    const m = /^depends on axioms: \[([^\][]*)\]$/.exec(tail);
    if (!m) return `unexpected axioms line for ${name}`;
    const axioms = m[1].split(",").map((x) => x.trim()).filter(Boolean);
    if (axioms.includes("sorryAx")) return `${name} depends on \`sorry\``;
    const extra = axioms.filter((x) => !(STANDARD_AXIOMS as readonly string[]).includes(x));
    if (extra.length) return `${name} uses non-standard axioms: ${extra.join(", ")}`;
  }
  return "";
}

/** A session's status in words, for the PR title and the site; `proved` counts the notebook's verified results. */
export function researchStatus(p: ResearchProgress, proved = 0): "solved" | "partial" | "open" {
  if (p.sessions.some((s) => s.outcome === "solved")) return "solved";
  return p.lemmas.length || proved ? "partial" : "open";
}

/** A slug for a problem folder: lowercase words joined by hyphens. */
export const researchSlug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
