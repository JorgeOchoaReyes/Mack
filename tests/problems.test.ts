import { describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { catalogFileName, credits, estimateDifficulty, goalOf, kindOfCategory, parseConjectureFile, problemId, problemReadme, splitAttrs, startPlan, titleOf, type CatalogEntry, type CatalogIndex } from "../core/problems";
import { frozenObjection } from "../core/lean/rules";
import { checkedSource, SEPARATOR } from "../core/lean/verify";
import { prNumber, researchPr, pullNotebook } from "../core/handoff";
import { copyDraft } from "../core/share";
import { buildSite, problemStatus, type SharedResearch } from "../core/bench/site";

const FILE = `/-
Copyright 2025 The Formal Conjectures Authors.

Licensed under the Apache License, Version 2.0 (the "License");
-/
module

public import FormalConjecturesUtil

/-!
# Erdős Problem 7

*Reference:* [erdosproblems.com/7](https://www.erdosproblems.com/7)
-/

@[expose] public section

namespace Erdos7

open Filter

/-- A set is nice if it is nonempty. -/
def Nice (A : Set ℕ) : Prop := A.Nonempty

/-- The unknown value. -/
def erdos_7.answer : ℕ := sorry

/--
Is every set nice?
-/
@[category research open, AMS 11]
theorem erdos_7 : ∀ A : Set ℕ, A.Nonempty → Nice A := by
  sorry

@[category research open, AMS 11]
theorem erdos_7.variants.answer : erdos_7.answer = 3 := by
  sorry

set_option linter.style.foo false in
/-- Known, and proved elsewhere. -/
@[category research solved, AMS 11,
  formal_proof using lean4 at "https://example.com/x"]
theorem erdos_7.variants.done : True := by
  sorry

open Finset in
/-- A textbook fact. -/
@[category textbook, AMS 5]
lemma erdos_7.variants.easy (n : ℕ) : n ≤ n + 1 := by
  sorry

/-- A test whose doc comment
ends on a line of text, as many do. -/
@[category test]
theorem erdos_7.test : 1 = 1 := by
  rfl

/-- Known, with its proof here already. -/
@[category research solved]
theorem erdos_7.variants.proved : 2 = 2 := by
  rfl

end Erdos7
`;

describe("importing formal-conjectures", () => {
  const r = parseConjectureFile(FILE, "FormalConjectures/ErdosProblems/7.lean");

  it("keeps statements proved only by sorry in a research or textbook category, without formal-conjectures' attributes", () => {
    // The namespace after `@[expose] public section` is seen, so names are full.
    expect(r.problems.map((p) => [p.decl, p.kind])).toEqual([
      ["Erdos7.erdos_7", "open"],
      ["Erdos7.erdos_7.variants.easy", "exercise"],
    ]);
    // An `answer` left as sorry goes, with the problems that use it; one with formal_proof is solved; tests and proofs are skipped.
    expect(r.context).not.toMatch(/sorry|answer/);
    expect(r.context).toContain("def Nice");
    expect(r.context).not.toMatch(/^module|public import|public section/m);
    // A dropped theorem takes its doc comment with it, even one that ends on a line of text.
    expect(r.context).not.toContain("ends on a line of text");
    expect(r.problems[0].statement).not.toMatch(/category|AMS/);
    // A lemma is stated as a theorem, so Mack's verifier finds it.
    expect(r.problems[1].statement).toMatch(/^theorem erdos_7\.variants\.easy/m);
    // `open … in` goes with its theorem, as a plain `open` before it (a frozen file's preamble may not end in `in`).
    expect(r.problems[1].statement).toMatch(/^open Finset\n/);
    expect(r.problems[0].line).toBeGreaterThan(20);
  });

  it("makes goals Mack's strict verifier accepts as frozen files", () => {
    for (const p of r.problems) {
      const goal = goalOf(r, p);
      expect(goal.startsWith("import Mathlib\n")).toBe(true);
      // The statement stands where it does in the file: inside its namespace, which is not closed before it.
      expect(goal).toContain("namespace Erdos7");
      expect(goal).not.toContain("end Erdos7");
      expect(frozenObjection(goal)).toBeUndefined();
      // The verifier inserts its own command right before the theorem: nothing may attach to it from above.
      const before = checkedSource(goal, goal).checked.split(SEPARATOR)[0].trimEnd();
      expect(before).not.toMatch(/(\/--[\s\S]*-\/|@\[[^\]]*\]|\bin)$/);
    }
  });

  it("names, ids, titles and kinds", () => {
    expect(problemId("Erdos7.erdos_7.variants.easy")).toBe("erdos7-erdos-7-variants-easy");
    expect(catalogFileName("FormalConjectures/ErdosProblems/7.lean")).toBe("erdosproblems-7");
    expect(titleOf("Erdos7.erdos_7", "x")).toBe("Erdős problem 7");
    expect(titleOf("Erdos7.erdos_7.variants.easy", "x")).toBe("Erdős problem 7 (variant easy)");
    // A «quoted» namespace with dots in it is not split into words.
    expect(titleOf("Arxiv.«2607.05739».x_succ", "x")).toBe("X succ");
    // Namespaces are not part of the title; a variant keeps the name of the theorem it varies.
    expect(titleOf("Arxiv.«2104.00502».barker_conjecture.variants.odd", "x")).toBe("Barker conjecture odd");
    expect(titleOf("ComplexityTheory.P_ne_NP", "x")).toBe("P ne NP");
    // Generic names get their source, so 120 "Conjecture"s can be told apart.
    expect(titleOf("OeisA179524.conjecture3", "x")).toBe("OEIS A179524 · Conjecture 3");
    expect(titleOf("OeisA190969.conjecture_2", "x")).toBe("OEIS A190969 · Conjecture 2");
    expect(titleOf("Arxiv.«1207.5099».conjecture", "x")).toBe("arXiv 1207.5099 · Conjecture");
    expect(titleOf("Green24.variants.conjecture", "x")).toBe("Green 24 · Conjecture");
    expect(splitAttrs('category research open, AMS 5 11, formal_proof using lean4 at "a,b"')).toEqual(["category research open", "AMS 5 11", 'formal_proof using lean4 at "a,b"']);
    expect(kindOfCategory(["category test"])).toBeUndefined();
  });

  it("starts a picked problem with its statement, where it is from, and a plan whose goal is Goal.lean", () => {
    const e: CatalogEntry = { id: "x", decl: "Erdos7.erdos_7", title: "Erdős problem 7", kind: "open", points: 100, collection: "Erdős problems", excerpt: "", file: "erdosproblems-7", source: { repo: "google-deepmind/formal-conjectures", ref: "abc", path: "FormalConjectures/ErdosProblems/7.lean", line: 30 } };
    expect(problemReadme(e, "theorem t : True := by\n  sorry")).toContain("blob/abc/FormalConjectures/ErdosProblems/7.lean#L30");
    expect(startPlan(e).goal).toContain("Goal.lean");
  });
});

describe("estimated difficulty", () => {
  it("is research for an open problem whatever it looks like, and lower for short elementary statements", () => {
    expect(estimateDifficulty("open", "theorem t : 1 = 1 := by\n  sorry", "").difficulty).toBe("research");
    const easy = estimateDifficulty("exercise", "theorem t (n : ℕ) : n ≤ n + 1 := by\n  sorry", "");
    expect(easy.difficulty).toBe("starter");
    const known = estimateDifficulty("known", "theorem t (n : ℕ) (h : 2 ≤ n) : ∃ p, p.Prime ∧ p ∣ n := by\n  sorry", "");
    expect(known.difficulty).toBe("starter");
    // Analysis and asymptotics, here or through the definitions it is stated with, make it harder.
    const analytic = estimateDifficulty("known", "theorem t : Tendsto (fun n : ℕ => (n : ℝ)⁻¹) atTop (𝓝 0) ∧ ∀ x : ℂ, Complex.abs x ≥ 0 := by\n  sorry", "");
    expect(analytic.ease).toBeGreaterThan(known.ease);
    const viaDefs = estimateDifficulty("known", "theorem t : IsGenericRank [2, 2] 2 := by\n  sorry", "def IsGenericRank (ds : List ℕ) (r : ℕ) : Prop := ∃ U : Set (Holor ℂ ds), IsOpen U");
    expect(viaDefs.ease).toBeGreaterThan(estimateDifficulty("known", "theorem t : IsGenericRank [2, 2] 2 := by\n  sorry", "").ease);
    // The doc comment does not count toward the statement's length.
    expect(estimateDifficulty("exercise", `/-\n${"long words ".repeat(100)}\n-/\ntheorem t : True := by\n  sorry`, "").difficulty).toBe("starter");
  });
});

describe("the committed catalogue", () => {
  it("is well-formed: every entry has its file and statement, ids are unique, and each goal is a valid frozen file", () => {
    if (!existsSync("problems/index.json")) return;
    const index = JSON.parse(readFileSync("problems/index.json", "utf8")) as CatalogIndex;
    expect(index.count).toBe(index.problems.length);
    expect(new Set(index.problems.map((p) => p.id)).size).toBe(index.problems.length);
    const files = new Map(readdirSync("problems/files").map((f) => [f.replace(/\.json$/, ""), JSON.parse(readFileSync(join("problems/files", f), "utf8"))]));
    for (const e of index.problems) {
      const f = files.get(e.file);
      const p = f.problems.find((x: { id: string }) => x.id === e.id);
      expect(p, e.id).toBeTruthy();
      expect(frozenObjection(goalOf(f, p)), e.id).toBeUndefined();
      const before = checkedSource(goalOf(f, p), goalOf(f, p)).checked.split(SEPARATOR)[0].trimEnd();
      expect(before, e.id).not.toMatch(/(\/--[\s\S]*?-\/|@\[[^\]]*\])$/);
    }
    // Every one of the ~3,000 goals: several seconds on CI's machines.
  }, 120_000);
});

describe("credit", () => {
  const index = new Map([
    ["a", { id: "a", title: "A", points: 100 }],
    ["b", { id: "b", title: "B", points: 20 }],
  ]);
  it("credits the first merged solution, and partial results up to the cap", () => {
    const r = credits(
      [
        { slug: "a1", by: "ann", catalog: "a", solution: "notebook/Solution.lean", proved: 3 },
        { slug: "a2", by: "bob", catalog: "a", solution: "notebook/Solution.lean", proved: 9 },
        { slug: "b1", by: "Ann", catalog: "b", proved: 12 },
        { slug: "z", by: "cy", catalog: "missing", solution: "x", proved: 1 },
        { slug: "n", catalog: "b", proved: 1 },
      ],
      index,
    );
    expect(r.solvedBy.get("a")).toEqual({ login: "ann", slug: "a1" });
    expect(r.standings.map((c) => [c.login, c.points])).toEqual([
      ["ann", 105],
      ["bob", 5],
    ]);
  });

  it("puts the catalogue problem and the solution in the shared problem.json, and says so in the pull request", () => {
    const d = copyDraft({ slug: "s", title: "Erdős problem 7", plan: { goal: "g", outlook: "", steps: [], updatedAt: 0 }, folder: {}, contributor: "ann", catalog: "a", solution: "notebook/Solution.lean" });
    expect(JSON.parse(String(d.files["problem.json"]))).toMatchObject({ by: "ann", catalog: "a", solution: "notebook/Solution.lean" });
    expect(d.title).toBe("Solved: Erdős problem 7");
    expect(d.body).toContain("solve catalogue problem `a`");
  });

  it("publishes who solved what on the site, and a status file for the app", () => {
    const catalog: CatalogEntry[] = [{ id: "a", decl: "A.a", title: "A", kind: "open", points: 100, collection: "C", excerpt: "", file: "f", source: { repo: "r", ref: "x", path: "p", line: 1 } }];
    const item = (slug: string, by: string, solution?: string, at = 1): SharedResearch => ({
      problem: { slug, title: slug, goal: "", by, catalog: "a", ...(solution ? { solution } : {}) },
      progress: { lemmas: [], sessions: [] },
      plan: { goal: "", outlook: "", steps: [], proved: [{ file: "Goal.lean", how: "verify_lean", at }] },
    });
    const research = [item("late", "bob", "notebook/Solution.lean", 5), item("early", "ann", "notebook/Solution.lean", 2)];
    expect(problemStatus(research, catalog)).toEqual({ a: { slug: "early", solvedBy: "ann", workedOnBy: ["bob"] } });
    const files = buildSite([], "https://github.com/o/r", research, [], catalog);
    expect(files["problems.html"]).toContain("@ann");
    expect(files["research/early.html"]).toContain("Solved");
    expect(JSON.parse(files["problems-status.json"]).a.solvedBy).toBe("ann");
  });
});

describe("continuing from a pull request", () => {
  it("reads a link to a pull request on the Mack repo, or its number", () => {
    expect(prNumber("https://github.com/JorgeOchoaReyes/Mack/pull/118")).toBe(118);
    expect(prNumber("https://github.com/jorgeochoareyes/mack/pull/118/files")).toBe(118);
    expect(prNumber("#7")).toBe(7);
    expect(prNumber("https://github.com/someone/else/pull/1")).toBeUndefined();
    expect(prNumber("nope")).toBeUndefined();
  });

  it("finds the problem a pull request changes and writes its notebook into a new folder", async () => {
    const b64 = (s: string) => Buffer.from(s).toString("base64");
    const f = (async (url: string) => {
      const path = String(url).replace("https://api.github.com", "");
      const json = (x: unknown) => new Response(JSON.stringify(x), { status: 200 });
      if (path === "/repos/JorgeOchoaReyes/Mack/pulls/118") return json({ html_url: "https://github.com/JorgeOchoaReyes/Mack/pull/118", state: "open", merged_at: null, head: { sha: "head1", repo: { full_name: "ann/Mack" } } });
      if (path.startsWith("/repos/JorgeOchoaReyes/Mack/pulls/118/files")) return json([{ filename: "research/erdos-7/problem.json" }, { filename: "research/erdos-7/notebook/Goal.lean" }]);
      if (path.startsWith("/repos/ann/Mack/contents/research/erdos-7/problem.json")) return json({ content: b64(JSON.stringify({ slug: "erdos-7", title: "Erdős 7", goal: "g", catalog: "a" })) });
      if (path.startsWith("/repos/ann/Mack/git/trees/head1")) return json({ tree: [{ path: "research/erdos-7/notebook/Goal.lean", type: "blob", sha: "g1", size: 10 }, { path: "research/erdos-7/notebook/.mack/session.json", type: "blob", sha: "s1", size: 10 }, { path: "research/other/notebook/x", type: "blob", sha: "x", size: 1 }], truncated: false });
      if (path === "/repos/ann/Mack/git/blobs/g1") return json({ content: b64("import Mathlib\n"), encoding: "base64" });
      if (path === "/repos/ann/Mack/git/blobs/s1") return json({ content: b64(JSON.stringify({ messages: [{ role: "user", content: "hi" }] })), encoding: "base64" });
      return new Response("{}", { status: 404 });
    }) as typeof fetch;
    const pr = await researchPr("t", 118, f);
    expect(pr).toMatchObject({ slug: "erdos-7", repo: "ann/Mack", ref: "head1", state: "open" });
    expect(pr.problem.catalog).toBe("a");
    const dir = mkdtempSync(join(tmpdir(), "mack-pr-"));
    const got = await pullNotebook({ token: "t", repo: pr.repo, ref: pr.ref, slug: pr.slug, folder: dir, label: "#118" }, f);
    expect(got.files).toEqual(["Goal.lean"]);
    expect(got.session?.messages).toHaveLength(1);
    expect(readFileSync(join(dir, "Goal.lean"), "utf8")).toBe("import Mathlib\n");
  });
});
