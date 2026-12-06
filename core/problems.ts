// The problem catalogue (problems/): open problems, known results not yet
// formalized, and exercises, each with a Lean statement Mack can work on.
// They are imported from google-deepmind/formal-conjectures (Apache-2.0) by
// scripts/import-problems.ts, and kept only where the statement compiles
// against Mack's own Lean and Mathlib (scripts/check-problems.ts).
//
// Someone picks a problem in Mack, works on it, and shares the work as a pull
// request on research/<slug>/ naming the problem (problem.json's `catalog`).
// CI checks a claimed solution against the catalogue's statement as main holds
// it, not the copy in the pull request. Once merged, the site credits the
// contributor (problem.json's `by`): "Solved by" and the contributors' standings.

/** Where a catalogue entry comes from in formal-conjectures: open, known (solved in the literature), or an exercise. */
export type ProblemKind = "open" | "known" | "exercise";

export const KIND_LABEL: Record<ProblemKind, string> = { open: "Open problem", known: "Known result to formalize", exercise: "Exercise" };

/** Points for solving a problem: an open problem far more than a known result, a known result more than an exercise. */
export const POINTS: Record<ProblemKind, number> = { open: 100, known: 20, exercise: 5 };
/** Points for each result Lean verified on the way (the Proved list) on a problem not solved, at most PARTIAL_CAP per problem. */
export const PARTIAL_POINTS = 1;
export const PARTIAL_CAP = 5;

export type CatalogEntry = {
  /** Stable id: the theorem's full name, lowercased and hyphenated. */
  id: string;
  /** The theorem's full name in the statement. */
  decl: string;
  title: string;
  kind: ProblemKind;
  points: number;
  /** The collection it belongs to (Erdős problems, Wikipedia, OEIS, …). */
  collection: string;
  /** The first sentences of its doc comment, in words. */
  excerpt: string;
  /** AMS subject codes, when the statement names them. */
  ams?: number[];
  /** The catalogue file holding its statement (problems/files/<file>.json). */
  file: string;
  /** Where it comes from upstream: the file and line at the imported commit. */
  source: { repo: string; ref: string; path: string; line: number };
  /** An estimate of how hard it is, from its kind and its statement (estimateDifficulty): not measured. */
  difficulty?: Difficulty;
  /** The estimate as a number, lower is easier: for "Start here" ordering. */
  ease?: number;
};

export type Difficulty = "starter" | "moderate" | "hard" | "research";
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { starter: "Starter", moderate: "Moderate", hard: "Hard", research: "Research" };

/** Areas of Mathlib that make a statement harder to work with than elementary number theory or finite combinatorics. */
const ADVANCED = [
  /MeasureTheory|Measure\b|volume|∫|Integrable|integral/,
  /Topolog|Tendsto|Filter\.|atTop|𝓝|Continuous|Dense|IsOpen|IsCompact/,
  /Asymptotics|=O\[|=o\[|IsBigO|IsLittleO|~\[/,
  /Complex|ℂ|Real\.log|Real\.exp|Real\.pi|Real\.sqrt|deriv|HasDerivAt|Differentiable/,
  /Polynomial|Matrix|Module|Ideal|Field|GaloisGroup|NumberField|Holor|LinearMap/,
  /ProbabilityTheory|PMF|ℙ|Expectation|Var\[/,
  /CategoryTheory|Manifold|Scheme|Sheaf|Homology/,
];

/**
 * How hard a problem probably is, from what can be read off it without trying: its kind (an open problem is research
 * whatever it looks like), how long and nested its statement is, how much of the file's own definitions it needs, and
 * which areas of Mathlib it reaches into. An estimate to choose where to start, not a measurement.
 */
export function estimateDifficulty(kind: ProblemKind, statement: string, context: string, ams: number[] = []): { difficulty: Difficulty; ease: number } {
  // The statement without its comment, and the definitions before it that it can use.
  const body = statement.replace(/\/-[\s\S]*?-\//g, "").trim();
  let score = kind === "exercise" ? 0 : kind === "known" ? 1 : 5;
  if (body.length > 350) score += 1;
  if (body.length > 800) score += 1;
  const quantifiers = (body.match(/[∀∃]|Set\.Infinite|Infinite|∑'|⨆|⨅/g) ?? []).length;
  if (quantifiers > 3) score += 1;
  // Areas the statement reaches, directly or through the definitions it is stated with.
  const areas = ADVANCED.filter((re) => re.test(body)).length;
  const throughDefs = ADVANCED.filter((re) => !re.test(body) && re.test(context.replace(/\/-[\s\S]*?-\//g, ""))).length;
  score += Math.min(3, areas + Math.min(1, throughDefs));
  const defs = (context.match(/^(?:noncomputable\s+)?(?:def|abbrev|structure|inductive|class)\s/gm) ?? []).length;
  if (defs > 3) score += 1;
  // Analysis, measure theory, functional analysis, probability, geometry and topology by subject code.
  if (ams.some((c) => [26, 28, 30, 31, 32, 35, 42, 46, 47, 49, 53, 54, 55, 57, 58, 60].includes(c))) score += 1;
  const difficulty: Difficulty = kind === "open" ? "research" : score <= 1 ? "starter" : score <= 3 ? "moderate" : "hard";
  return { difficulty, ease: score };
}

/**
 * One catalogue file: the problems of one upstream file. `context` is the file's definitions and commands (its
 * theorems left out), shared by all its problems; a problem's Goal.lean is `import Mathlib`, the context and its
 * statement (goalOf).
 */
export type CatalogFile = {
  path: string;
  context: string;
  /** `at`: where the statement stands in the file, as an offset into `context`: what comes before it is what it can use. */
  problems: { id: string; decl: string; statement: string; at?: number }[];
};

/** A catalogue problem's Goal.lean: everything it needs, and the statement proved by `sorry`. */
export const goalOf = (file: Pick<CatalogFile, "context">, problem: { statement: string; at?: number }): string =>
  // The statement goes where it stands in the file, inside the namespaces and sections open there.
  `import Mathlib\n\n${[file.context.slice(0, problem.at ?? file.context.length).trim(), problem.statement.trim()].filter(Boolean).join("\n\n")}\n`.replace(/\n{3,}/g, "\n\n");

export type CatalogIndex = { source: { repo: string; ref: string; importedAt: string }; checked: boolean; count: number; problems: CatalogEntry[] };

export const CATALOG_DIR = "problems";
/** Where Mack reads the catalogue: main of the Mack repo, as published (nothing to install or clone). */
export const CATALOG_URL = "https://raw.githubusercontent.com/JorgeOchoaReyes/Mack/main/problems";
/** Who solved what, as the site publishes it after each merge (scripts/build-bench-site.ts). */
export const STATUS_URL = "https://jorgeochoareyes.github.io/Mack/problems-status.json";
/** In a problem folder picked from the catalogue: the statement, its proof once Lean accepts one, and which entry it is. */
export const GOAL_FILE = "Goal.lean";
export const SOLUTION_FILE = "Solution.lean";
export const PICK_FILE = ".mack/catalog.json";

/** problems-status.json: each solved or worked-on catalogue problem, by id. */
export type ProblemStatus = Record<string, { solvedBy?: string; slug: string; workedOnBy?: string[] }>;
export const FC_REPO = "google-deepmind/formal-conjectures";

const COLLECTIONS: Record<string, string> = {
  ErdosProblems: "Erdős problems",
  Wikipedia: "Wikipedia",
  OEIS: "OEIS",
  GreensOpenProblems: "Green's open problems",
  WrittenOnTheWallII: "Written on the Wall II",
  Arxiv: "arXiv",
  Paper: "Papers",
  Mathoverflow: "MathOverflow",
  Books: "Books",
  Kourovka: "Kourovka notebook",
  LittProblems: "Litt's problems",
  Millennium: "Millennium Prize problems",
  HilbertProblems: "Hilbert's problems",
  OptimizationConstants: "Optimization constants",
  OpenQuantumProblems: "Open quantum problems",
  Other: "Other",
};
export const collectionOf = (path: string): string => {
  const dir = path.split("/")[1] ?? "";
  return COLLECTIONS[dir] ?? dir;
};

/** A theorem's full name as a catalogue id. */
export const problemId = (decl: string): string =>
  decl
    .replace(/«|»/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

/** The catalogue file name for an upstream path: FormalConjectures/ErdosProblems/1.lean → erdosproblems-1. */
export const catalogFileName = (path: string): string =>
  path
    .replace(/^FormalConjectures\//, "")
    .replace(/\.lean$/, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

const KEYWORDS = /^(?:(?:private|protected|noncomputable|partial|unsafe|nonrec|scoped|local)\s+)*(theorem|lemma|def|abbrev|instance|structure|inductive|class|example|opaque|axiom|notation|infix|infixl|infixr|prefix|postfix|macro|macro_rules|syntax|elab|open|namespace|end|section|variable|universe|set_option|attribute|export|mutual|deriving|initialize|omit|include|irreducible_def|alias|@\[|\/--|\/-|#)/;

type Unit = { text: string; line: number; keyword: string };

/** Split a Lean file into top-level units: a declaration with its doc comment, attributes and `set_option … in`, or a command. */
export function topLevelUnits(text: string): Unit[] {
  const lines = text.split("\n");
  const units: Unit[] = [];
  let cur: string[] = [];
  let curLine = 1;
  let depth = 0; // nesting of /- … -/ comments
  let pendingPrefix = false; // a doc comment, attribute or `set_option … in` waiting for its declaration
  const flush = () => {
    if (cur.join("").trim()) {
      const t = cur.join("\n").replace(/\s+$/, "");
      units.push({ text: t, line: curLine, keyword: unitKeyword(t) });
    }
    cur = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const startsBlock = depth === 0 && l.length > 0 && !/^\s/.test(l) && KEYWORDS.test(l);
    if (startsBlock && !pendingPrefix) {
      flush();
      curLine = i + 1;
    }
    if (startsBlock) {
      // A prefix (doc comment, attributes, `set_option … in`) belongs with the declaration after it.
      // (`@[expose] public section` is a command of its own, not an attribute waiting for a declaration.)
      pendingPrefix = (/^(\/--|@\[)/.test(l) && !/^@\[[^\]]*\]\s*public section\s*$/.test(l)) || /^(set_option|open)\b.*\bin\s*$/.test(l);
    }
    cur.push(l);
    // Whether this line began inside a comment: its text is the comment's, never the start of a declaration.
    const inComment = depth > 0;
    // Track comment nesting, ignoring string contents roughly (statements rarely hold "/-" in strings).
    for (let j = 0; j < l.length - 1; j++) {
      if (l[j] === "/" && l[j + 1] === "-") {
        depth++;
        j++;
      } else if (l[j] === "-" && l[j + 1] === "/" && depth > 0) {
        depth--;
        j++;
      } else if (l[j] === "-" && l[j + 1] === "-" && depth === 0) break; // line comment
    }
    // A doc comment or an attribute list that closed on this line still waits for its declaration;
    // a line that starts the declaration itself ends the wait.
    if (pendingPrefix && depth === 0 && !inComment && !startsBlock && /^\S/.test(l) && !/^(@\[|\/--|set_option)/.test(l) && !/^\s*-\/\s*$/.test(l)) pendingPrefix = false;
    if (pendingPrefix && depth === 0 && /^(?:(?:private|protected|noncomputable|scoped|local)\s+)*(theorem|lemma|def|abbrev|instance|structure|inductive|class|example|opaque)\b/.test(l.trim())) pendingPrefix = false;
    if (pendingPrefix && depth === 0 && /^@\[/.test(l) && bracketsClosed(cur.slice(cur.findIndex((x) => /^@\[/.test(x))).join("\n")) && /\]\s*(theorem|lemma|def|abbrev|instance|noncomputable)\b/.test(l)) pendingPrefix = false;
  }
  flush();
  // A doc comment, attribute list or `set_option … in` left on its own belongs to the unit after it.
  const merged: Unit[] = [];
  for (let k = 0; k < units.length; k++) {
    const u = units[k];
    const next = units[k + 1];
    if (next && !stripPrefix(u.text).body.trim()) {
      units[k + 1] = { text: `${u.text}\n${next.text}`, line: u.line, keyword: next.keyword };
      continue;
    }
    merged.push(u);
  }
  return merged;
}

function bracketsClosed(s: string): boolean {
  let d = 0;
  for (const c of s) {
    if (c === "[") d++;
    else if (c === "]") d--;
  }
  return d <= 0;
}

/** The declaration keyword of a unit, past its doc comment, attributes and `set_option … in`. */
function unitKeyword(t: string): string {
  const body = stripPrefix(t).body;
  const m = /^(?:(?:private|protected|noncomputable|partial|unsafe|nonrec|scoped|local)\s+)*([A-Za-z_]+|#\w+)/.exec(body);
  return m ? m[1] : "";
}

/** A unit split into its doc comment, attribute text, `set_option … in` lines and the declaration itself. */
export function stripPrefix(t: string): { doc: string; attrs: string; options: string[]; body: string } {
  let rest = t.trimStart();
  let doc = "";
  let attrs = "";
  const options: string[] = [];
  for (;;) {
    if (rest.startsWith("/--")) {
      const end = closeComment(rest);
      doc = rest.slice(3, end - 2).trim();
      rest = rest.slice(end).trimStart();
    } else if (rest.startsWith("@[")) {
      let d = 0;
      let k = 1;
      for (; k < rest.length; k++) {
        if (rest[k] === "[") d++;
        else if (rest[k] === "]" && --d === 0) break;
      }
      attrs += rest.slice(2, k).trim();
      rest = rest.slice(k + 1).trimStart();
    } else if (/^(set_option\s+\S+\s+\S+|open\s+[^\n]*?)\s+in\b/.test(rest)) {
      // `set_option … in` and `open … in` modify the declaration after them.
      const m = /^(set_option\s+\S+\s+\S+|open\s+[^\n]*?)\s+in\b/.exec(rest)!;
      options.push(m[0]);
      rest = rest.slice(m[0].length).trimStart();
    } else break;
  }
  return { doc, attrs, options, body: rest };
}

function closeComment(s: string): number {
  let d = 0;
  for (let k = 0; k < s.length - 1; k++) {
    if (s[k] === "/" && s[k + 1] === "-") {
      d++;
      k++;
    } else if (s[k] === "-" && s[k + 1] === "/") {
      d--;
      k++;
      if (d === 0) return k + 1;
    }
  }
  return s.length;
}

/** Split a top-level attribute list on its commas (not those inside brackets, parentheses or strings). */
export function splitAttrs(attrs: string): string[] {
  const out: string[] = [];
  let d = 0;
  let inStr = false;
  let cur = "";
  for (const c of attrs) {
    if (c === '"') inStr = !inStr;
    if (!inStr && "([{".includes(c)) d++;
    if (!inStr && ")]}".includes(c)) d--;
    if (c === "," && d === 0 && !inStr) {
      out.push(cur.trim());
      cur = "";
    } else cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** formal-conjectures' own attributes, which plain Mathlib does not know: they are dropped from a statement. */
const FC_ATTRS = /^(category|AMS|formal_proof|problem_status|ams)\b/;

/** What a formal-conjectures `category` attribute says, as a catalogue kind; undefined for tests and the rest. */
export function kindOfCategory(attrs: string[]): ProblemKind | undefined {
  const cat = attrs.find((a) => /^category\b/.test(a)) ?? "";
  if (/research open/.test(cat)) return "open";
  if (/research solved/.test(cat)) return "known";
  if (/textbook/.test(cat)) return "exercise";
  return undefined;
}

/** The declaration's name: `theorem Foo.bar …` → Foo.bar. */
const declName = (body: string): string | undefined => /^(?:(?:private|protected)\s+)?(?:theorem|lemma)\s+([^\s:({[⦃]+)/.exec(body)?.[1];

/** The proof is only `sorry` (`:= by sorry`, `:= sorry`): nothing proves it yet. */
const SORRY_PROOF = /:=\s*(?:by\s+)?sorry\s*$/;

/** A file's header lines (module system, imports, sections Mack's plain Mathlib file does not need) are dropped. */
const DROP_LINE = /^(module\s*$|public import\b|import\b|@\[expose\]\s*public section\s*$|public section\s*$)/;

/** A doc comment's first sentences, as plain text. */
export function excerptOf(doc: string, max = 280): string {
  const text = doc
    .replace(/\[[^\]]*\]\([^)]*\)/g, (m) => m.replace(/\]\([^)]*\)$/, "").slice(1))
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).replace(/\s+\S*$/, "")}…` : text;
}

const LICENSE_HEADER = /^\/-\s*\nCopyright[\s\S]*?-\/\s*\n/;

/**
 * The problems of one formal-conjectures file: each statement proved only by `sorry` and in a research or textbook
 * category, with formal-conjectures' attributes removed; and the file's context, its definitions and commands (its
 * theorems left out), which every problem's Goal.lean starts with (goalOf). Statements that
 * need formal-conjectures' own `answer(…)` notation are left out.
 */
export function parseConjectureFile(text: string, path: string): { context: string; problems: { statement: string; decl: string; kind: ProblemKind; doc: string; ams: number[]; line: number; at: number }[] } {
  const body = text.replace(LICENSE_HEADER, "");
  const units = topLevelUnits(body);
  const headerLines = (body.slice(0, body.indexOf(units[0]?.text ?? "")).match(/\n/g) ?? []).length;
  const out: (Omit<ReturnType<typeof parseConjectureFile>["problems"][number], "at"> & { units: number })[] = [];
  const context: string[] = [];
  const namespaces: string[] = [];
  const unknown: string[] = [];
  for (const u of units) {
    const first = u.text.split("\n")[0];
    if (DROP_LINE.test(first.trim()) && u.text.split("\n").length === 1) continue;
    if (u.keyword === "namespace") namespaces.push(first.trim().slice("namespace".length).trim());
    if (u.keyword === "end" && namespaces.length) namespaces.pop();
    if (u.keyword === "theorem" || u.keyword === "lemma") {
      const p = stripPrefix(u.text);
      const attrs = splitAttrs(p.attrs);
      const kind = kindOfCategory(attrs);
      const name = declName(p.body);
      const formalized = attrs.some((a) => /^formal_proof\b/.test(a));
      if (!kind || !name || formalized || !SORRY_PROOF.test(p.body) || /\banswer\(/.test(p.body)) continue;
      const keep = attrs.filter((a) => !FC_ATTRS.test(a));
      // Mack's verifier wants `theorem` at the start of a line, and a preamble that does not end in `in`: a lemma is
      // stated as a theorem, attributes go on their own line, and `set_option … in` becomes a plain set_option
      // (linter options, which only formal-conjectures' linters read, are dropped).
      const options = p.options.filter((o) => !/set_option\s+linter\./.test(o)).map((o) => o.replace(/\s+in$/, ""));
      const decl = p.body.replace(/^(?:(?:private|protected)\s+)?lemma\b/, "theorem").replace(/^(?:private|protected)\s+theorem\b/, "theorem");
      // Mack's verifier inserts its own command right before `theorem`, so nothing may attach to the theorem from
      // above: its doc comment becomes a plain comment, and its remaining attributes (simp and the like, which do not
      // change what the statement says) are dropped.
      void keep;
      const statement = [...options, p.doc ? `/-\n${p.doc}\n-/` : "", decl.replace(SORRY_PROOF, ":= by\n  sorry")].filter(Boolean).join("\n");
      const full = namespaces.length && !name.startsWith("_root_.") ? `${namespaces.join(".")}.${name}` : name.replace(/^_root_\./, "");
      const ams = ((attrs.find((a) => /^AMS\b/.test(a)) ?? "").match(/\d+/g) ?? []).map(Number);
      out.push({ statement, decl: full, kind, doc: p.doc, ams, line: headerLines + u.line, units: context.length });
      continue;
    }
    if (u.keyword === "example") continue;
    // A definition left as `sorry` (formal-conjectures' `….answer` values, unknown answers) cannot be part of a goal:
    // it is left out, and so is every problem that uses it.
    const def = stripPrefix(u.text).body;
    const sorryDef = /^(?:(?:private|protected|noncomputable)\s+)*(?:def|abbrev|opaque)\s+([^\s:({[]+)[\s\S]*:=\s*(?:by\s+)?sorry\s*$/.exec(def);
    if (sorryDef) {
      unknown.push(sorryDef[1].split(".").pop()!);
      continue;
    }
    // Definitions and commands stay as context; formal-conjectures' attributes on them are removed.
    const p = stripPrefix(u.text);
    if (p.attrs && splitAttrs(p.attrs).some((a) => FC_ATTRS.test(a))) {
      const keep = splitAttrs(p.attrs).filter((a) => !FC_ATTRS.test(a));
      context.push([p.doc ? `/--\n${p.doc}\n-/` : "", ...p.options, `${keep.length ? `@[${keep.join(", ")}] ` : ""}${p.body}`].filter(Boolean).join("\n"));
    } else if (!(u.keyword === "theorem" || u.keyword === "lemma")) {
      context.push(u.text.split("\n").filter((l) => !DROP_LINE.test(l.trim()) || /^end\s+\S/.test(l.trim())).join("\n"));
    }
  }
  // Problems naming a definition that was left out (it is defined later in the file, or by `sorry`) go too.
  const uses = (stmt: string) => unknown.some((n) => new RegExp(`(^|[^A-Za-z0-9_'.])(?:[A-Za-z0-9_'.]+\\.)?${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9_'])`).test(stmt.replace(/\/--[\s\S]*?-\//g, "")));
  // Each unit's blank runs collapsed, so a problem's place in the joined context is exact.
  const parts = context.map((c) => c.replace(/\n{3,}/g, "\n\n").trim());
  const offsets = [0];
  for (const part of parts) offsets.push(offsets[offsets.length - 1] + part.length + 2);
  return {
    context: parts.join("\n\n"),
    problems: out.filter((p) => !uses(p.statement)).map(({ units, ...p }) => ({ ...p, at: Math.max(0, offsets[units] - 2) })),
  };
}

/** A title for a problem: its collection and number for an Erdős problem, else its theorem name in words. */
export function titleOf(decl: string, path: string): string {
  const erdos = /^Erdos(\d+)\.erdos_\d+(.*)$/.exec(decl);
  if (erdos) return `Erdős problem ${erdos[1]}${erdos[2] ? ` (${erdos[2].replace(/^\.?variants\.?/, "variant ").replace(/[._]/g, " ").trim()})` : ""}`;
  // The theorem's own name, past its namespaces (which start with a capital: Arxiv, Erdos1005, ComplexityTheory);
  // a variant keeps the name of the theorem it varies ("barker conjecture odd").
  const parts = decl.replace(/«[^»]*»/g, "").split(".").filter(Boolean);
  const own = parts.slice(parts.findIndex((x, i) => i === parts.length - 1 || !/^[A-Z]/.test(x)));
  const words = own
    .filter((x) => !/^(variants|Variants)$/.test(x))
    .join(" ")
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([a-z])(\d)/g, "$1 $2")
    .trim();
  const file = path.split("/").pop()?.replace(/\.lean$/, "") ?? "";
  const t = words || file;
  const title = t.charAt(0).toUpperCase() + t.slice(1);
  // A name that says nothing on its own ("Conjecture 3": there are hundreds) gets its source in front.
  const source = sourceOf(decl);
  return source && /^(conjecture|problem|question|theorem|claim|main|lemma|statement)( \d+[a-z]?)?$/i.test(title) ? `${source} · ${title}` : title;
}

/** Where a statement comes from, from its first namespace: "OEIS A179524", "arXiv 1207.5099", "Green 24". */
function sourceOf(decl: string): string {
  const oeis = /^Oeis(A\d+)\b/i.exec(decl);
  if (oeis) return `OEIS ${oeis[1].toUpperCase()}`;
  const arxiv = /^Arxiv\.«([^»]+)»/.exec(decl);
  if (arxiv) return `arXiv ${arxiv[1]}`;
  const first = decl.split(".")[0];
  if (!/^[A-Z]/.test(first)) return "";
  return first.replace(/([a-z])([A-Z\d])/g, "$1 $2");
}

// --- Credit -------------------------------------------------------------------

/** What a shared research folder says about a catalogue problem (research/<slug>/problem.json). */
export type CatalogClaim = {
  /** The catalogue id the work is on. */
  catalog?: string;
  /** The proof of the catalogue statement, relative to the research folder: CI checks it against main's catalogue. */
  solution?: string;
};

export type Credit = { login: string; points: number; solved: { id: string; title: string; slug: string; points: number }[]; partial: { id: string; title: string; slug: string; proved: number; points: number }[] };

/** Who solved or worked on each catalogue problem, and the contributors' standings, from the research folders main holds. */
export function credits(
  items: { slug: string; by?: string; catalog?: string; solution?: string; proved: number }[],
  index: Map<string, Pick<CatalogEntry, "id" | "title" | "points">>,
): { standings: Credit[]; solvedBy: Map<string, { login: string; slug: string }> } {
  const people = new Map<string, Credit>();
  const solvedBy = new Map<string, { login: string; slug: string }>();
  // Earlier folders first, so the first solver of a problem keeps it (the order is the caller's: by merge date).
  for (const it of items) {
    if (!it.by || !it.catalog) continue;
    const entry = index.get(it.catalog);
    if (!entry) continue;
    const key = it.by.toLowerCase();
    const c = people.get(key) ?? { login: it.by, points: 0, solved: [], partial: [] };
    if (it.solution && !solvedBy.has(entry.id)) {
      solvedBy.set(entry.id, { login: it.by, slug: it.slug });
      c.solved.push({ id: entry.id, title: entry.title, slug: it.slug, points: entry.points });
      c.points += entry.points;
    } else if (it.proved > 0) {
      const pts = Math.min(PARTIAL_CAP, it.proved) * PARTIAL_POINTS;
      c.partial.push({ id: entry.id, title: entry.title, slug: it.slug, proved: it.proved, points: pts });
      c.points += pts;
    }
    people.set(key, c);
  }
  const standings = [...people.values()].filter((c) => c.points > 0).sort((a, b) => b.points - a.points || a.login.localeCompare(b.login));
  return { standings, solvedBy };
}

/** The notes a new problem folder starts with: the statement in words, where it comes from, and how credit works. */
export function problemReadme(e: CatalogEntry, statement: string): string {
  return [
    `# ${e.title}`,
    "",
    `${KIND_LABEL[e.kind]} from the Mack problem catalogue (\`${e.id}\`, ${e.points} points), from ${e.collection} in formal-conjectures:`,
    `https://github.com/${e.source.repo}/blob/${e.source.ref}/${e.source.path}#L${e.source.line}`,
    "",
    "## The statement",
    "",
    "```lean",
    statement,
    "```",
    "",
    "`Goal.lean` holds it with everything it needs. Keep it exactly as it is: a solution is a proof of that statement, unchanged.",
    "",
    "## Credit",
    "",
    "Prove it (`Goal.lean` on the Proved list), then share the problem to the Mack repo (Share → Copy into Mack). CI checks the proof against the catalogue's statement, and once the pull request is merged the site names you as the one who solved it. Lemmas Lean verified on the way count too.",
    "",
  ].join("\n");
}

/** The plan a picked problem starts with: its goal, frozen in Goal.lean. Autopilot makes the steps. */
export function startPlan(e: CatalogEntry): { goal: string; outlook: string; steps: never[]; updatedAt: number } {
  return {
    goal: `Prove \`${e.decl}\` exactly as Goal.lean states it (${KIND_LABEL[e.kind].toLowerCase()}, ${e.points} points). See PROBLEM.md.`,
    outlook: e.kind === "open" ? "An open problem: a full proof is unlikely. Prove special cases, weaker bounds and lemmas on the way; each one Lean accepts counts." : "",
    steps: [],
    updatedAt: Date.now(),
  };
}
