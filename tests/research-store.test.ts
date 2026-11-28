import { describe, expect, it } from "vitest";
import { axiomsProbe, goalName, lemmaFileProblem, lemmasFile, preambleOf, researchSlug, researchStatus } from "../core/research-store";
import { buildSite } from "../core/bench/site";

const goal = "import Mathlib\n\nopen Nat\n\ntheorem main_goal (n : ℕ) : n + 0 = n := by\n  sorry\n";
const lemma = { name: "helper", source: "theorem helper (n : ℕ) : 0 + n = n := by simp" };

describe("research progress", () => {
  it("builds Lemmas.lean from the goal's preamble and every lemma, in order", () => {
    expect(preambleOf(goal)).toBe("import Mathlib\n\nopen Nat\n");
    expect(goalName(goal)).toBe("main_goal");
    const file = lemmasFile(goal, [lemma]);
    expect(file).toContain("open Nat");
    expect(file).toContain("-- helper\ntheorem helper");
    expect(file).not.toContain("main_goal");
  });

  it("accepts a lemma file only when Lean's report after the marker shows standard axioms for each lemma", () => {
    const file = lemmasFile(goal, [lemma]);
    const probe = axiomsProbe(file, ["helper"], "MARK");
    expect(probe).toContain('#print "MARK"\n#print axioms helper');
    expect(lemmaFileProblem(file, ["helper"], "MARK\n'helper' depends on axioms: [propext]\n", [], "MARK")).toBe("");
    expect(lemmaFileProblem(file, ["helper"], "MARK\n'helper' does not depend on any axioms\n", [], "MARK")).toBe("");
    expect(lemmaFileProblem(file, ["helper"], "MARK\n'helper' depends on axioms: [propext, sorryAx]\n", [], "MARK")).toMatch(/sorry/);
    expect(lemmaFileProblem(file, ["helper"], "MARK\n'helper' depends on axioms: [propext, myAxiom]\n", [], "MARK")).toMatch(/non-standard axioms: myAxiom/);
    expect(lemmaFileProblem(file, ["helper"], "MARK\n", [], "MARK")).toMatch(/no axioms for helper/);
    expect(lemmaFileProblem(file, ["helper"], "", ["unknown identifier"], "MARK")).toMatch(/errors/);
    // A report the file printed itself, before the marker, does not count.
    expect(lemmaFileProblem(file, ["helper"], "'helper' depends on axioms: [propext]\n", [], "MARK")).toMatch(/missing/);
  });

  it("says where a problem stands, and publishes its pages", () => {
    const p = { lemmas: [], sessions: [] };
    expect(researchStatus(p)).toBe("open");
    const progress = { lemmas: [{ ...lemma, session: "s1", at: "2026-11-28T00:00:00Z" }], sessions: [{ id: "s1", at: "2026-11-28T00:00:00Z", method: "research", provider: "cheaperinference", model: "m", attempts: 12, ms: 3600_000, usd: 1.5, outcome: "open" as const, newLemmas: ["helper"] }] };
    expect(researchStatus(progress)).toBe("partial");
    expect(researchSlug("Odd perfect numbers!")).toBe("odd-perfect-numbers");
    const site = buildSite([], "https://github.com/o/r", [{ problem: { slug: "odd", title: "Odd perfect numbers", goal: "Work towards it." }, goal, progress }]);
    expect(site["research.html"]).toContain("Odd perfect numbers");
    expect(site["research.html"]).toContain("Partial results");
    expect(site["research/odd.html"]).toContain("theorem helper");
    expect(site["research/odd.html"]).toContain("main_goal");
    expect(site["index.html"]).toContain('href="research.html"');
  });
});
