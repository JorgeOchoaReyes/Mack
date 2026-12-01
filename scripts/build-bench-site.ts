// `node dist-electron/scripts/build-bench-site.js <out dir>`
// Builds the public benchmark site from benchmarks/runs/<folder>/run.json:
// the leaderboard and one page per run (core/bench/site.ts). A folder whose
// run.json is missing or unreadable is skipped with a warning, never fatal.

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { BENCH_SHARE_DIR } from "../core/bench/bench";
import { buildSite, withAttempts, type SharedResearch, type SharedRun } from "../core/bench/site";
import { readTrace } from "../core/research-traces";
import { BENCH_DIR, RUNS_DIR, type ResearchBenchRun } from "../core/research-bench";
import { CATALOG_DIR, type CatalogIndex } from "../core/problems";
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
      // Each session's kept trace, and the assistant's conversation (its session file, or the chat a person shared).
      const traces: NonNullable<SharedResearch["traces"]> = {};
      for (const sess of progress.sessions) if (sess.trace && existsSync(join(dir, sess.trace))) traces[sess.id] = readTrace(join(dir, sess.trace));
      const paperDir = join(dir, NOTEBOOK, "paper");
      const papers = existsSync(paperDir) ? readdirSync(paperDir).filter((f) => f.toLowerCase().endsWith(".pdf")).sort().map((f) => `${NOTEBOOK}/paper/${f}`) : [];
      const sessionFile = join(dir, NOTEBOOK, ".mack", "session.json");
      const chatFile = join(dir, NOTEBOOK, "CHAT.md");
      const conversation = existsSync(sessionFile) ? (JSON.parse(readFileSync(sessionFile, "utf8")) as { messages?: SharedResearch["conversation"] }).messages : undefined;
      research.push({
        problem: { ...problem, slug },
        ...(existsSync(goalFile) ? { goal: readFileSync(goalFile, "utf8") } : {}),
        progress,
        ...(proof ? { proof } : {}),
        ...(plan ? { plan } : {}),
        ...(Object.keys(traces).length ? { traces } : {}),
        ...(papers.length ? { papers } : {}),
        ...(conversation?.length ? { conversation } : existsSync(chatFile) ? { chat: readFileSync(chatFile, "utf8") } : {}),
      });
    } catch (e) {
      console.warn(`skipping ${dir}: ${(e as Error).message}`);
    }
  }
}

// Research benchmark runs (research-bench/runs/<id>.json).
const benchRunsDir = join(BENCH_DIR, RUNS_DIR);
const researchBench: ResearchBenchRun[] = existsSync(benchRunsDir)
  ? readdirSync(benchRunsDir)
      .filter((f) => f.endsWith(".json"))
      .flatMap((f) => {
        try {
          return [JSON.parse(readFileSync(join(benchRunsDir, f), "utf8")) as ResearchBenchRun];
        } catch (e) {
          console.warn(`skipping ${f}: ${(e as Error).message}`);
          return [];
        }
      })
  : [];

// The problem catalogue (problems/index.json), for credit.
const catalogFile = join(CATALOG_DIR, "index.json");
const catalog = existsSync(catalogFile) ? (JSON.parse(readFileSync(catalogFile, "utf8")) as CatalogIndex).problems : [];

const files = buildSite(runs, repo, research, researchBench, catalog);
for (const [path, html] of Object.entries(files)) {
  const file = join(out, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html, "utf8");
}
// GitHub Pages serves the files as they are, without Jekyll.
writeFileSync(join(out, ".nojekyll"), "");
console.log(`built ${Object.keys(files).length} pages from ${runs.length} runs and ${research.length} research problems into ${out}`);
