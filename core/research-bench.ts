// The research benchmark: a fixed ladder of problems (research-bench/<slug>/, the
// same problem.json and Goal.lean as a research folder) from a warm-up to known
// results that take real work. Each run gives every problem the same time and
// budget with one setup (provider, model, method), and records how far it got
// and why its attempts failed (core/research-report.ts). Comparing runs shows
// whether a change to Mack made it better at research, not just at short proofs.

import type { SessionReport } from "./research-report";

export const BENCH_DIR = "research-bench";
export const RUNS_DIR = "runs";

export type ResearchBenchResult = {
  slug: string;
  /** Whether the session proved Goal.lean. */
  solved: boolean;
  /** Lemmas Lean verified on the way. */
  lemmas: number;
  attempts: number;
  usd: number;
  ms: number;
  /** How the session ended: solved, open, stopped, billing, or failed (the session itself crashed). */
  outcome: string;
  report?: SessionReport;
};

export type ResearchBenchRun = {
  id: string;
  at: string;
  provider: string;
  model: string;
  effort: string;
  method: string;
  /** Hours and USD each problem was given. */
  hoursPer: number;
  budgetPer: number;
  results: ResearchBenchResult[];
};

/**
 * One number for a run: a solved problem counts 1, an unsolved one up to 0.5 for the lemmas it verified (more
 * lemmas, closer to 0.5, never reaching it), averaged over the problems. Progress counts, but never as much as a
 * proof.
 */
export function benchScore(results: Pick<ResearchBenchResult, "solved" | "lemmas">[]): number {
  if (!results.length) return 0;
  const one = (r: Pick<ResearchBenchResult, "solved" | "lemmas">) => (r.solved ? 1 : 0.5 * (1 - 1 / (1 + Math.max(0, r.lemmas) / 3)));
  return results.reduce((s, r) => s + one(r), 0) / results.length;
}

/** Whether a folder name in research-bench/ is a problem (not the runs folder or a file). */
export const isBenchProblem = (name: string): boolean => name !== RUNS_DIR && /^[a-z0-9][a-z0-9-]*$/.test(name);

/** The research folder a benchmark problem is copied to for its session (research/bench-<slug>). */
export const benchFolder = (slug: string): string => `bench-${slug}`;

/** A run as a Markdown table, for the workflow summary and the pull request. */
export function benchMarkdown(run: ResearchBenchRun): string {
  const solved = run.results.filter((r) => r.solved).length;
  const usd = run.results.reduce((s, r) => s + r.usd, 0);
  return [
    `## Research benchmark: ${run.model} (${run.provider}), ${run.method}`,
    "",
    `Score **${(100 * benchScore(run.results)).toFixed(1)}**: ${solved} of ${run.results.length} solved, $${usd.toFixed(2)} in all, ${run.hoursPer} h and $${run.budgetPer} per problem${run.effort !== "default" ? `, thinking ${run.effort}` : ""}.`,
    "",
    "| Problem | Outcome | Lemmas | Attempts | Cost | Most common failure |",
    "|---|---|---|---|---|---|",
    ...run.results.map((r) => `| ${r.slug} | ${r.solved ? "**solved**" : r.outcome} | ${r.lemmas} | ${r.attempts} | $${r.usd.toFixed(2)} | ${r.report?.failures[0] ? `${r.report.failures[0].label} (${r.report.failures[0].count})` : ""} |`),
    "",
  ].join("\n");
}
