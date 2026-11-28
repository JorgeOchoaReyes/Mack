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

describe("a problem given in words", () => {
  it("shows the assistant's plan and what Lean proved, with links to each statement and proof", () => {
    const progress = { lemmas: [], sessions: [] };
    const plan = {
      goal: "Odd perfect numbers",
      outlook: "A full answer is very unlikely; we formalize the known partial results.",
      steps: [
        { id: "s1", title: "Read Euler's proof", kind: "read" as const, status: "done" as const },
        { id: "s2", title: "Prove sigma is multiplicative", kind: "lean" as const, status: "done" as const, verified: true },
      ],
      proved: [{ file: "Sigma.lean", theorem: "sigma_mul", summary: "σ is multiplicative on coprime numbers.", how: "verify_lean" as const, proof: "Sigma.proof.lean", at: 1 }],
    };
    const site = buildSite([], "https://github.com/o/r", [{ problem: { slug: "odd", title: "Odd perfect numbers", goal: "Work towards it." }, progress, plan }]);
    expect(site["research.html"]).toContain("Partial results");
    const page = site["research/odd.html"];
    expect(page).toContain("The assistant's plan");
    expect(page).toContain("Prove sigma is multiplicative");
    expect(page).toContain("sigma_mul");
    expect(page).toContain("notebook/Sigma.proof.lean");
    expect(page).not.toContain("The goal in Lean");
  });

  it("gives the assistant no shell, plugins or arbitrary HTTP on a cloud machine", async () => {
    const { CLOUD_TOOLS } = await import("../scripts/run-research-agent");
    expect(CLOUD_TOOLS).toContain("verify_lean");
    expect(CLOUD_TOOLS).toContain("start_proof");
    for (const t of ["shell_exec", "http_request", "plugin_start", "mcp_connect", "run_agent"]) expect(CLOUD_TOOLS).not.toContain(t);
  });
});
