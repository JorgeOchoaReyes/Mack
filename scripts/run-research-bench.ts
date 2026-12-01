// `node dist-electron/scripts/run-research-bench.js --provider … --model … --workspace <lean> [options]`
// The research benchmark (core/research-bench.ts): one research session on each
// problem in research-bench/, one after another, each from scratch with the same
// hours and budget. Each problem is copied to research/bench-<slug>, run with
// run-research.js, read back (progress.json and its trace) and removed. The run
// is written to research-bench/runs/<id>.json, and a summary to $GITHUB_STEP_SUMMARY.
//
// Options: --problems a,b,c (default: all), --method, --effort, --hours and
// --budget (per problem), --parallel, --scratch, --lean-processes.

import { spawnSync } from "node:child_process";
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import { join } from "node:path";
import { benchFolder, BENCH_DIR, benchMarkdown, isBenchProblem, RUNS_DIR, type ResearchBenchResult, type ResearchBenchRun } from "../core/research-bench";
import { sessionReport } from "../core/research-report";
import { RESEARCH_DIR, type ResearchProgress } from "../core/research-store";
import { readTrace } from "../core/research-traces";

function args(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const m = /^--([a-z-]+)(?:=(.*))?$/.exec(argv[i]);
    if (!m) throw new Error(`unexpected argument ${argv[i]}`);
    out[m[1]] = m[2] ?? (i + 1 < argv.length && !argv[i + 1].startsWith("--") ? argv[++i] : "true");
  }
  return out;
}
const a = args(process.argv.slice(2));
const fail = (message: string): never => {
  console.error(message);
  process.exit(2);
};
const provider = a.provider || fail("--provider is required");
const model = a.model || fail("--model is required");
const workspace = a.workspace || fail("--workspace (a Lean project with Mathlib) is required");
const method = a.method || "research";
const effort = a.effort || "default";
const hoursPer = Number(a.hours) > 0 ? Number(a.hours) : 0.5;
const budgetPer = Number(a.budget) >= 0 && a.budget !== undefined ? Number(a.budget) : 2;
const scratch = a.scratch || join(os.tmpdir(), "mack-research-bench");

const all = readdirSync(BENCH_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory() && isBenchProblem(d.name) && existsSync(join(BENCH_DIR, d.name, "Goal.lean")))
  .map((d) => d.name)
  .sort();
const wanted = a.problems ? a.problems.split(",").map((s) => s.trim()).filter(Boolean) : all;
const unknown = wanted.filter((p) => !all.includes(p));
if (unknown.length) fail(`not in ${BENCH_DIR}/: ${unknown.join(", ")} (there are ${all.join(", ")})`);

const run: ResearchBenchRun = {
  id: `${new Date().toISOString().replace(/[-:]/g, "").slice(0, 13)}-${model.replace(/[^A-Za-z0-9.-]+/g, "_").slice(0, 40)}`,
  at: new Date().toISOString(),
  provider,
  model,
  effort,
  method,
  hoursPer,
  budgetPer,
  results: [],
};

for (const slug of wanted) {
  const folder = join(RESEARCH_DIR, benchFolder(slug));
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  for (const f of ["problem.json", "Goal.lean"]) cpSync(join(BENCH_DIR, slug, f), join(folder, f));
  const own = join(scratch, slug);
  rmSync(own, { recursive: true, force: true });
  console.log(`\n=== ${slug} ===`);
  const started = Date.now();
  const r = spawnSync(
    process.execPath,
    [
      join(__dirname, "run-research.js"),
      ...["--problem", benchFolder(slug), "--method", method, "--provider", provider, "--model", model, "--effort", effort],
      ...["--hours", String(hoursPer), "--budget", String(budgetPer), "--parallel", a.parallel || "4"],
      ...["--workspace", workspace, "--scratch", own, "--lean-processes", a["lean-processes"] || "2"],
    ],
    // The session's own summary is not the benchmark's: keep it out of the step summary.
    { stdio: "inherit", env: { ...process.env, GITHUB_OUTPUT: "", GITHUB_STEP_SUMMARY: "" } },
  );
  const progress: ResearchProgress | undefined = existsSync(join(folder, "progress.json")) ? JSON.parse(readFileSync(join(folder, "progress.json"), "utf8")) : undefined;
  const session = progress?.sessions.at(-1);
  const result: ResearchBenchResult = {
    slug,
    solved: session?.outcome === "solved",
    lemmas: progress?.lemmas.length ?? 0,
    attempts: session?.attempts ?? 0,
    usd: session?.usd ?? 0,
    ms: session?.ms ?? Date.now() - started,
    outcome: session?.outcome ?? (r.status === 0 ? "open" : "failed"),
  };
  if (session?.trace && existsSync(join(folder, session.trace))) result.report = sessionReport(readTrace(join(folder, session.trace)));
  run.results.push(result);
  rmSync(folder, { recursive: true, force: true });
  console.log(`${slug}: ${result.solved ? "solved" : result.outcome}, ${result.lemmas} lemmas, $${result.usd.toFixed(2)}`);
}

mkdirSync(join(BENCH_DIR, RUNS_DIR), { recursive: true });
const file = join(BENCH_DIR, RUNS_DIR, `${run.id}.json`);
writeFileSync(file, `${JSON.stringify(run, null, 2)}\n`);
const md = benchMarkdown(run);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${md}\n`);
else console.log(md);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `file=${file}\ntitle=Research benchmark: ${model}, ${run.results.filter((r) => r.solved).length}/${run.results.length} solved\n`);
