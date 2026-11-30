import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { mergeReports, reportMarkdown, sessionReport } from "../core/research-report";
import { benchFolder, BENCH_DIR, benchMarkdown, benchScore, isBenchProblem, type ResearchBenchRun } from "../core/research-bench";
import { buildSite, reportHtml, researchBenchPage, type SharedResearch } from "../core/bench/site";
import type { TraceAttempt } from "../core/research-traces";

const attempts: TraceAttempt[] = [
  { outcome: "errors", kind: "names", candidate: "theorem a : 1 = 1 := by exact foo", lean: "unknown identifier 'foo'", tokens: 100, ms: 1000 },
  { outcome: "errors", kind: "names", candidate: "theorem a : 1 = 1 :=   by exact foo", lean: "unknown identifier 'foo'", tokens: 100, ms: 1000 },
  { outcome: "errors", candidate: "theorem a : 1 = 1 := by simp", lean: "error: unsolved goals\n⊢ False" },
  { outcome: "verified", candidate: "theorem a : 1 = 1 := rfl", tokens: 50 },
];

describe("the session report", () => {
  it("counts outcomes, failures by kind (the benchmark's own), repeats and spend", () => {
    const r = sessionReport(attempts);
    expect(r.attempts).toBe(4);
    expect(r.accepted).toBe(1);
    expect(r.repeated).toBe(1); // the same candidate up to whitespace
    expect(r.tokens).toBe(250);
    expect(r.ms).toBe(2000);
    expect(r.outcomes[0]).toEqual({ outcome: "errors", count: 3 });
    expect(r.failures[0]).toMatchObject({ id: "names", count: 2, label: "Wrong lemma names", example: "unknown identifier 'foo'" });
    // A line without a recorded kind is classified from Lean's text.
    expect(r.failures.find((f) => f.id === "gaps")?.count).toBe(1);
    expect(r.verdict).toMatch(/^67% of the failed attempts were "Wrong lemma names"/);
    expect(r.verdict).toMatch(/1 attempt repeated/);
  });

  it("says so when there is nothing, or nothing failed", () => {
    expect(sessionReport([]).verdict).toBe("No attempts were recorded.");
    expect(sessionReport([{ outcome: "verified" }]).verdict).toBe("Every attempt Lean saw was accepted.");
  });

  it("merges sessions and writes Markdown with pipes escaped", () => {
    const m = mergeReports([sessionReport(attempts), sessionReport(attempts.slice(0, 1))]);
    expect(m.attempts).toBe(5);
    expect(m.failures[0]).toMatchObject({ id: "names", count: 3 });
    const md = reportMarkdown("What went wrong", sessionReport([{ outcome: "errors", lean: "a | b" }]));
    expect(md).toContain("a \\| b");
    expect(md).toContain("### What went wrong");
  });

  it("renders on the site, and is absent for an empty trace", () => {
    expect(reportHtml(sessionReport([]))).toBe("");
    expect(reportHtml(sessionReport(attempts))).toContain("Wrong lemma names");
  });
});

describe("the research benchmark", () => {
  it("scores a proof 1 and progress at most 0.5", () => {
    expect(benchScore([])).toBe(0);
    expect(benchScore([{ solved: true, lemmas: 0 }])).toBe(1);
    expect(benchScore([{ solved: false, lemmas: 0 }])).toBe(0);
    const some = benchScore([{ solved: false, lemmas: 3 }]);
    expect(some).toBeCloseTo(0.25);
    expect(benchScore([{ solved: false, lemmas: 1000 }])).toBeLessThan(0.5);
    expect(benchScore([{ solved: true, lemmas: 0 }, { solved: false, lemmas: 0 }])).toBe(0.5);
  });

  it("has well-formed problems: problem.json with its own slug, and Goal.lean stating one theorem by sorry", () => {
    const problems = readdirSync(BENCH_DIR, { withFileTypes: true }).filter((d) => d.isDirectory() && isBenchProblem(d.name));
    expect(problems.length).toBeGreaterThanOrEqual(8);
    const names = new Set<string>();
    for (const d of problems) {
      const dir = join(BENCH_DIR, d.name);
      const p = JSON.parse(readFileSync(join(dir, "problem.json"), "utf8"));
      expect(p.slug).toBe(d.name);
      expect(p.title && p.goal).toBeTruthy();
      const goal = readFileSync(join(dir, "Goal.lean"), "utf8");
      expect(goal.startsWith("import Mathlib")).toBe(true);
      const thms = [...goal.matchAll(/^theorem (\S+)/gm)].map((m) => m[1]);
      expect(thms).toHaveLength(1);
      expect(names.has(thms[0])).toBe(false);
      names.add(thms[0]);
      expect(goal).toMatch(/:= by\n\s+sorry\s*$/);
      expect(benchFolder(d.name)).toMatch(/^[a-z0-9][a-z0-9-]*$/);
    }
    expect(isBenchProblem("runs")).toBe(false);
    expect(existsSync(join(BENCH_DIR, "README.md"))).toBe(true);
  });

  const run: ResearchBenchRun = {
    id: "x",
    at: "2026-11-30T10:00:00Z",
    provider: "cheaperinference",
    model: "m",
    effort: "high",
    method: "research",
    hoursPer: 0.5,
    budgetPer: 2,
    results: [
      { slug: "nicomachus", solved: true, lemmas: 0, attempts: 3, usd: 0.1, ms: 1000, outcome: "solved" },
      { slug: "opn-1mod4", solved: false, lemmas: 3, attempts: 40, usd: 2, ms: 1000, outcome: "stopped", report: sessionReport(attempts) },
    ],
  };

  it("summarizes a run in Markdown and on the site", () => {
    const md = benchMarkdown(run);
    expect(md).toContain("Score **62.5**");
    expect(md).toContain("1 of 2 solved");
    expect(md).toContain("| opn-1mod4 | stopped | 3 | 40 | $2.00 | Wrong lemma names (2) |");
    const html = researchBenchPage([run], "https://github.com/o/r");
    expect(html).toContain("62.5");
    expect(html).toContain("opn-1mod4");
    expect(researchBenchPage([], "https://github.com/o/r")).toContain("No runs yet.");
  });

  it("adds the benchmark page and a report on trace and problem pages", () => {
    const item: SharedResearch = {
      problem: { slug: "p", title: "P", goal: "g" } as SharedResearch["problem"],
      progress: { lemmas: [], sessions: [{ id: "s1", at: "2026-11-30T10:00:00Z", method: "research", provider: "x", model: "m", attempts: 4, ms: 0, usd: 0, outcome: "open", newLemmas: [], trace: "traces/s1.jsonl.gz" }] },
      traces: { s1: attempts },
    };
    const files = buildSite([], "https://github.com/o/r", [item], [run]);
    expect(files["research-bench.html"]).toContain("Research benchmark");
    expect(files["research/p/trace-s1.html"]).toContain("What went wrong");
    expect(files["research/p.html"]).toContain("What went wrong, across every session");
    expect(files["research.html"]).toContain("research-bench.html");
  });
});
