// `node dist-electron/scripts/build-bench-site.js <out dir>`
// Builds the public benchmark site from benchmarks/runs/<folder>/run.json:
// the leaderboard and one page per run (core/bench/site.ts). A folder whose
// run.json is missing or unreadable is skipped with a warning, never fatal.

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { BENCH_SHARE_DIR } from "../core/bench/bench";
import { buildSite, withAttempts, type SharedResearch, type SharedRun } from "../core/bench/site";
import { emptyProgress, NOTEBOOK, RESEARCH_DIR, type ResearchProblem, type ResearchProgress } from "../core/research-store";

const out = process.argv[2] ?? "_site";
const repo = `https://github.com/${process.env.GITHUB_REPOSITORY ?? "JorgeOchoaReyes/Mack"}`;

const runs: SharedRun[] = [];
if (existsSync(BENCH_SHARE_DIR)) {
  for (const folder of readdirSync(BENCH_SHARE_DIR)) {
    const dir = join(BENCH_SHARE_DIR, folder);
    if (!statSync(dir).isDirectory()) continue;
    try {
      const run = JSON.parse(readFileSync(join(dir, "run.json"), "utf8")) as SharedRun;
      if (!Array.isArray(run.results) || !run.config || !run.set) throw new Error("not a benchmark run");
      const attempts = join(dir, "attempts.jsonl");
      runs.push(existsSync(attempts) ? withAttempts({ ...run, folder }, readFileSync(attempts, "utf8")) : { ...run, folder });
    } catch (e) {
      console.warn(`skipping ${dir}: ${(e as Error).message}`);
    }
  }
}

// Research problems (research/<slug>/): what main holds has passed the Research progress check.
const research: SharedResearch[] = [];
if (existsSync(RESEARCH_DIR)) {
  for (const slug of readdirSync(RESEARCH_DIR)) {
    const dir = join(RESEARCH_DIR, slug);
    if (!statSync(dir).isDirectory()) continue;
    try {
      const problem = JSON.parse(readFileSync(join(dir, "problem.json"), "utf8")) as ResearchProblem;
      const progress = existsSync(join(dir, "progress.json")) ? (JSON.parse(readFileSync(join(dir, "progress.json"), "utf8")) as ResearchProgress) : emptyProgress();
      const proof = existsSync(join(dir, "Proof.lean")) ? readFileSync(join(dir, "Proof.lean"), "utf8") : undefined;
      const goalFile = join(dir, "Goal.lean");
      const planFile = join(dir, NOTEBOOK, ".mack", "plan.json");
      const plan = existsSync(planFile) ? (JSON.parse(readFileSync(planFile, "utf8")) as SharedResearch["plan"]) : undefined;
      research.push({ problem: { ...problem, slug }, ...(existsSync(goalFile) ? { goal: readFileSync(goalFile, "utf8") } : {}), progress, ...(proof ? { proof } : {}), ...(plan ? { plan } : {}) });
    } catch (e) {
      console.warn(`skipping ${dir}: ${(e as Error).message}`);
    }
  }
}

const files = buildSite(runs, repo, research);
for (const [path, html] of Object.entries(files)) {
  const file = join(out, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html, "utf8");
}
// GitHub Pages serves the files as they are, without Jekyll.
writeFileSync(join(out, ".nojekyll"), "");
console.log(`built ${Object.keys(files).length} pages from ${runs.length} runs and ${research.length} research problems into ${out}`);
