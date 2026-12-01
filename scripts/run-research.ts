// `node dist-electron/scripts/run-research.js --problem <slug> --provider … --model … [options]`
// One research session on research/<slug>/ (core/research-store.ts), as the
// Research run workflow (.github/workflows/research-run.yml) runs it on a cloud
// machine. It picks up where the last session stopped: every lemma Lean verified
// before is offered to every attempt. Then it works in rounds until the goal is
// proved, the budget is spent, or its time is up (--hours, ended well before
// the machine's own limit), and saves as it goes:
//
// - each lemma Lean verifies is checked again together with all the earlier ones
//   (Lemmas.lean) and, if the whole file still checks, written to disk at once;
// - a stop (the timer, SIGTERM from a cancelled job) ends the session cleanly
//   and still writes it to progress.json.
//
// Progress goes to stdout; with $GITHUB_OUTPUT set it writes `changed`,
// `status` and `title` there, and a summary to $GITHUB_STEP_SUMMARY.

import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import os from "node:os";
import { join } from "node:path";
import { checkFromRun } from "../core/lean/check";
import { leanRunner } from "../core/lean/runner";
import { hasRepl } from "../core/lean/repl";
import { mathlibRev } from "../core/lean/mathlib-index";
import { PROVIDERS, providerInfo, type ProviderId } from "../core/model/providers";
import { ASSUMED_PRICE } from "../core/model/metered";
import { PROOF_EFFORTS, type ProofEffort } from "../core/model/provider";
import { DEFAULT_LIMITS } from "../core/search/tree";
import { DEFAULT_ULTRAMATH } from "../core/ultramath/swarm";
import type { OpenAICompatibleProvider } from "../core/model/openai-compatible";
import type { BenchMethod, BenchResult, BenchRun } from "../core/bench/bench";
import type { Lemma } from "../core/prepare";
import { axiomsProbe, emptyProgress, goalName, lemmaFileProblem, lemmasFile, RESEARCH_DIR, researchStatus, type ResearchLemma, type ResearchProblem, type ResearchProgress, type ResearchSession } from "../core/research-store";
import { keepTrace, readTrace } from "../core/research-traces";
import { reportMarkdown, sessionReport } from "../core/research-report";
import { benchOne } from "../electron/bench-run";
import type { Settings } from "../electron/main";
import { cloudHost, keyOf } from "./cloud-host";

const METHODS: BenchMethod[] = ["research", "single", "decompose", "search", "ultramath"];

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
const num = (key: string, fallback: number) => (a[key] === undefined || a[key] === "" ? fallback : Number(a[key]) || fallback);

const slug = (a.problem ?? "").trim() || fail("--problem <slug> is required (a folder in research/)");
if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) fail(`--problem must be a folder name like odd-perfect-numbers, not "${slug}"`);
const dir = join(RESEARCH_DIR, slug);
if (!existsSync(join(dir, "Goal.lean")) || !existsSync(join(dir, "problem.json"))) fail(`${dir} needs problem.json and Goal.lean`);
const method = (METHODS.find((m) => m === (a.method || "research")) ?? fail(`--method must be one of ${METHODS.join(", ")}`)) as BenchMethod;
const provider = PROVIDERS.some((p) => p.id === a.provider) ? (a.provider as ProviderId) : fail(`--provider must be one of ${PROVIDERS.map((p) => p.id).join(", ")}`);
const model = (a.model ?? "").trim() || fail("--model is required");
const effort = (a.effort && (PROOF_EFFORTS as string[]).includes(a.effort) ? a.effort : "default") as ProofEffort;
const workspace = a.workspace || fail("--workspace (a Lean project with Mathlib) is required");
const scratchRoot = a.scratch || join(os.tmpdir(), "mack-research");
if (providerInfo(provider).keyRequired && !keyOf(provider)) fail(`${providerInfo(provider).keyEnv} is not set: the ${providerInfo(provider).label} API key.`);
// The session ends itself this long after it starts, so it saves well before the machine's own limit stops it.
const deadline = Date.now() + Math.max(0.05, num("hours", 5)) * 3600_000;
const budget = Math.max(0, num("budget", 10));

const problem = JSON.parse(readFileSync(join(dir, "problem.json"), "utf8")) as ResearchProblem;
const goal = readFileSync(join(dir, "Goal.lean"), "utf8");
const progressFile = join(dir, "progress.json");
const progress: ResearchProgress = existsSync(progressFile) ? (JSON.parse(readFileSync(progressFile, "utf8")) as ResearchProgress) : emptyProgress();
const sessionId = `${new Date().toISOString().replace(/[-:]/g, "").slice(0, 13)}-${randomBytes(2).toString("hex")}`;
const main = goalName(goal) ?? fail("Goal.lean has no `theorem … := … sorry` to work on");

const settings: Settings = {
  provider,
  models: { fireworks: "", openrouter: "", cheaperinference: "", gemini: "", litellm: "", custom: "", [provider]: model },
  customBaseUrl: "",
  litellmBaseUrl: "",
  leanWorkspace: workspace,
  timeoutMs: num("lean-deadline", 600) * 1000,
  maxAttempts: num("attempts", 64),
  mode: "single",
  search: DEFAULT_LIMITS,
  ultramath: DEFAULT_ULTRAMATH,
  useRepl: true,
  searchWorker: "fixed",
  searchAnalysis: true,
  runConcurrency: 1,
  checkStatement: false,
  proofIdea: true,
  parallelAttempts: num("parallel", 4),
  approvals: {},
  visionModels: [],
  chatEffort: "medium",
  proofEffort: effort,
  suggestions: false,
  autopilotNewChats: false,
  maxLeanProcesses: num("lean-processes", 2),
  proverProvider: provider,
  proverModel: "",
  revisionsPerChain: 4,
  leanAutomation: true,
  reuseProofs: false,
  decomposeDepth: 2,
  decomposeAttempts: 16,
  decomposeRounds: 2,
  easierFirst: false,
  premiseSelection: true,
  remoteLean: { host: "", workspace: "", repl: false, processes: 1 },
  globalLimit: 0,
  globalPeriod: "total",
  maxCostPerSession: 0,
  prices: {},
  assumedPrice: ASSUMED_PRICE,
  autoUpdate: false,
  upstreamCheck: false,
  upstreamDismissed: "",
  activeProject: "",
  proveFolder: "",
};

const lean = leanRunner({ workspace, timeoutMs: 20 * 60_000 });
const newLemmas: ResearchLemma[] = [];
const save = (extra?: Partial<ResearchProgress>) => {
  writeFileSync(progressFile, `${JSON.stringify({ ...progress, ...extra }, null, 2)}\n`);
  writeFileSync(join(dir, "Lemmas.lean"), lemmasFile(goal, progress.lemmas));
};

/** Whether Lemmas.lean with `extra` added still checks: no errors, no sorry, standard axioms only. */
async function stillChecks(extra: ResearchLemma): Promise<string> {
  const all = [...progress.lemmas, extra];
  const marker = `mack-research-${randomBytes(12).toString("hex")}`;
  const file = lemmasFile(goal, all);
  const r = await lean(axiomsProbe(file, all.map((l) => l.name), marker));
  const check = checkFromRun(r);
  return lemmaFileProblem(file, all.map((l) => l.name), check.output, check.errors.map((e) => e.message), marker);
}

// Lemmas reach here as Lean verified them inside an attempt; they are kept one at a time, each only if the whole
// file still checks with it, and written to disk at once so a stop loses nothing.
const queue: { name: string; source: string }[] = [];
let draining: Promise<void> = Promise.resolve();
const drain = () =>
  (draining = draining.then(async () => {
    while (queue.length) {
      const l = queue.shift()!;
      if (l.name === main || progress.lemmas.some((x) => x.name === l.name || x.source.trim() === l.source.trim())) continue;
      const lemma: ResearchLemma = { name: l.name, source: l.source.trim(), session: sessionId, at: new Date().toISOString() };
      const why = await stillChecks(lemma).catch((e: Error) => `could not check: ${e.message}`);
      if (why) {
        console.log(`  lemma ${l.name} not kept: ${why.slice(0, 200)}`);
        continue;
      }
      progress.lemmas.push(lemma);
      newLemmas.push(lemma);
      save();
      console.log(`  ✓ lemma ${l.name} verified and saved (${progress.lemmas.length} in all)`);
    }
  }));

const { host, stop: stopLean } = cloudHost({
  workspace,
  scratchRoot,
  traceFile: join(scratchRoot, "traces.jsonl"),
  onLemma: (name, source) => {
    queue.push({ name, source });
    void drain();
  },
});

const out = (k: string, v: string) => process.env.GITHUB_OUTPUT && appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v.replace(/\n/g, " ")}\n`);
const summary = (md: string) => (process.env.GITHUB_STEP_SUMMARY ? appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${md}\n`) : console.log(md));

void (async () => {
  mkdirSync(scratchRoot, { recursive: true });
  const published = await (host.makeProvider(settings, provider) as OpenAICompatibleProvider).listPrices().catch(() => ({}));
  Object.assign(settings.prices, published);
  const ctl = new AbortController();
  const timer = setTimeout(() => {
    console.log("Time is up: stopping and saving.");
    ctl.abort();
  }, deadline - Date.now());
  for (const sig of ["SIGINT", "SIGTERM"] as const)
    process.on(sig, () => {
      console.log(`${sig}: stopping and saving.`);
      ctl.abort();
    });

  const run: BenchRun = {
    id: sessionId,
    set: "research",
    startedAt: Date.now(),
    finishedAt: 0,
    status: "running",
    config: { provider, model, maxAttempts: settings.maxAttempts, parallel: settings.parallelAttempts, automation: true, revisions: 4, method, protocol: "agent", premises: true, lemmaPool: true, ...(effort !== "default" ? { effort } : {}) },
    sample: [slug],
    results: [],
    budget,
    env: { app: process.env.MACK_VERSION ?? "", platform: `${a.platform || process.platform}`, mathlib: mathlibRev(workspace), leanDeadlineMs: settings.timeoutMs, leanProcesses: settings.maxLeanProcesses, repl: hasRepl(workspace), remoteLean: false, proofIdea: true },
  };
  console.log(`Research on ${problem.title}: ${progress.lemmas.length} lemma(s) from earlier sessions, ${method} with ${model}, until ${new Date(deadline).toISOString()} or $${budget}.`);

  // Round after round until solved, out of time or out of budget: each round starts from every lemma kept so far.
  let solved: BenchResult | undefined;
  let last: BenchResult | undefined;
  let round = 0;
  while (!ctl.signal.aborted) {
    const spent = run.results.reduce((s, r) => s + r.usd, 0);
    if (budget > 0 && spent >= budget) break;
    round++;
    console.log(`Round ${round} (${progress.lemmas.length} lemmas, $${spent.toFixed(2)} spent)…`);
    const pool: Lemma[] = progress.lemmas.map((l) => ({ file: `research session ${l.session}`, source: l.source }));
    last = await benchOne(host, settings, { id: slug, source: goal }, run, ctl.signal, (m) => console.log(`  ${m.split("\n")[0].slice(0, 160)}`), pool);
    run.results.push(last);
    await drain();
    if (last.outcome === "solved") {
      solved = last;
      break;
    }
    if (last.outcome === "skipped") break; // billing refusal or a stop
  }
  clearTimeout(timer);
  await drain();
  stopLean();

  const usd = run.results.reduce((s, r) => s + r.usd, 0);
  const billing = run.results.some((r) => /refused for billing/i.test(r.message ?? ""));
  const session: ResearchSession = {
    id: sessionId,
    at: new Date(run.startedAt).toISOString(),
    method,
    provider,
    model,
    ...(effort !== "default" ? { effort } : {}),
    attempts: run.results.reduce((s, r) => s + r.attempts, 0),
    ...(run.results.some((r) => r.modelErrors) ? { modelErrors: run.results.reduce((s, r) => s + (r.modelErrors ?? 0), 0) } : {}),
    ms: Date.now() - run.startedAt,
    usd,
    outcome: solved ? "solved" : billing ? "billing" : ctl.signal.aborted || (budget > 0 && usd >= budget) ? "stopped" : "open",
    newLemmas: newLemmas.map((l) => l.name),
    ...(last?.message ? { message: last.message.slice(0, 500) } : {}),
    ...(a["run-url"] ? { url: a["run-url"] } : {}),
  };
  const trace = keepTrace(dir, sessionId, join(scratchRoot, "traces.jsonl"));
  if (trace) session.trace = trace;
  progress.sessions.push(session);
  if (solved?.proof) writeFileSync(join(dir, "Proof.lean"), solved.proof);
  save();

  const status = researchStatus(progress);
  const title = `Research: ${problem.title}: ${solved ? "solved" : `${newLemmas.length} new lemma${newLemmas.length === 1 ? "" : "s"} (${progress.lemmas.length} in all)`}`;
  summary(
    [
      `## ${title}`,
      "",
      `| | |`,
      `|---|---|`,
      `| Method | ${method}, ${model} (${provider})${effort !== "default" ? `, thinking ${effort}` : ""} |`,
      `| Session | ${round} round(s), ${session.attempts} attempts, ${Math.round(session.ms / 60000)} min, $${usd.toFixed(2)} |`,
      `| Outcome | ${session.outcome}${session.message ? `: ${session.message.slice(0, 200)}` : ""} |`,
      `| Lemmas | ${newLemmas.length} new, ${progress.lemmas.length} in all |`,
      "",
      ...newLemmas.map((l) => `- \`${l.name}\``),
      "",
      ...(trace ? [reportMarkdown("What went wrong", sessionReport(readTrace(join(dir, trace))))] : []),
    ].join("\n"),
  );
  out("status", status);
  out("title", title);
  process.exit(0);
})().catch((e: Error) => {
  console.error(e.stack ?? e.message);
  // What was kept is already on disk; the session itself is recorded as stopped.
  try {
    const trace = keepTrace(dir, sessionId, join(scratchRoot, "traces.jsonl"));
    progress.sessions.push({ id: sessionId, at: new Date().toISOString(), method, provider, model, attempts: 0, ms: 0, usd: 0, outcome: "stopped", newLemmas: newLemmas.map((l) => l.name), message: e.message.slice(0, 300), ...(trace ? { trace } : {}) });
    save();
  } catch {
    /* nothing more to save */
  }
  process.exit(1);
});
