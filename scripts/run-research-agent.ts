// `node dist-electron/scripts/run-research-agent.js --problem <slug> --provider … --model … [options]`
// A research session on a problem given in words (research/<slug>/problem.json),
// run by the Research run workflow with mode "assistant". It is the app's research
// assistant (core/chat/agent.ts) in auto mode, without the app: it reads the
// literature, writes Lean statements and checks them, proves lemmas with Mack's
// proof runs, and keeps its plan, notes and Lean files in research/<slug>/notebook/.
// Only what a Lean verifier accepted (verify_lean, or a proof run's verifier) goes
// on the plan's Proved list, from the verifier's verdict, never from the model.
//
// It picks up where the last session stopped (its conversation, checkpointed, and
// its plan are in notebook/.mack/), works turn after turn until the plan is done,
// the budget is spent or its time is up (--hours), and saves after every turn.
// A stop or SIGTERM ends the turn and still saves.
//
// Tools: the files of the notebook, Lean (check, statement check, strict
// verifier, Mathlib search), the web (search and fetch), proof runs, and the
// plan. No shell, plugins or arbitrary HTTP on a cloud machine.

import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import os from "node:os";
import { join } from "node:path";
import { runTurn, type ChatSession, type ToolOutcome } from "../core/chat/agent";
import { autopilotNext, lastAssistantText, idleAutopilotTurn } from "../core/chat/autopilot";
import { needsReferee, refereeMessage, refereePlan } from "../core/chat/referee";
import { execute } from "../core/chat/executor";
import { describeStatement, normalizePlan, planPrompt, provedBy, readPlan, recordProved, writePlan, type Plan } from "../core/chat/plan";
import { registerTools, type ToolCall } from "../core/chat/tools";
import { leanRunner } from "../core/lean/runner";
import { describeDecls, MathlibIndex, mathlibSource, searchDecls } from "../core/lean/mathlib-index";
import { ASSUMED_PRICE, metered, priceFor, type Meter } from "../core/model/metered";
import { PROVIDERS, providerInfo, type ProviderId } from "../core/model/providers";
import { PROOF_EFFORTS, type ProofEffort, type ReasoningEffort } from "../core/model/provider";
import type { OpenAICompatibleProvider } from "../core/model/openai-compatible";
import { DEFAULT_LIMITS } from "../core/search/tree";
import { DEFAULT_ULTRAMATH } from "../core/ultramath/swarm";
import type { BenchRun } from "../core/bench/bench";
import { emptyProgress, NOTEBOOK, RESEARCH_DIR, type ResearchProblem, type ResearchProgress, type ResearchSession } from "../core/research-store";
import { keepTrace } from "../core/research-traces";
import { benchOne } from "../electron/bench-run";
import type { Settings } from "../electron/main";
import { cloudHost, keyOf } from "./cloud-host";

/** What the assistant may use on a cloud machine: no shell, plugins, sub-agents or arbitrary HTTP. */
export const CLOUD_TOOLS = ["list_files", "read_file", "search_files", "write_file", "remove_file", "check_lean", "search_mathlib", "check_statement", "verify_lean", "web_search", "fetch_url", "start_proof", "plan_update"];

function args(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const m = /^--([a-z-]+)(?:=(.*))?$/.exec(argv[i]);
    if (!m) throw new Error(`unexpected argument ${argv[i]}`);
    out[m[1]] = m[2] ?? (i + 1 < argv.length && !argv[i + 1].startsWith("--") ? argv[++i] : "true");
  }
  return out;
}

if (require.main === module) void main();

async function main(): Promise<void> {
  const a = args(process.argv.slice(2));
  const fail = (message: string): never => {
    console.error(message);
    process.exit(2);
  };
  const num = (key: string, fallback: number) => (a[key] === undefined || a[key] === "" ? fallback : Number(a[key]) || fallback);

  const slug = (a.problem ?? "").trim() || fail("--problem <slug> is required (a folder in research/)");
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) fail(`--problem must be a folder name like odd-perfect-numbers, not "${slug}"`);
  const dir = join(RESEARCH_DIR, slug);
  if (!existsSync(join(dir, "problem.json"))) fail(`${dir}/problem.json is missing: it says what to work on, in words`);
  const provider = PROVIDERS.some((p) => p.id === a.provider) ? (a.provider as ProviderId) : fail(`--provider must be one of ${PROVIDERS.map((p) => p.id).join(", ")}`);
  const model = (a.model ?? "").trim() || fail("--model is required");
  const effort = (a.effort && (PROOF_EFFORTS as string[]).includes(a.effort) ? a.effort : "default") as ProofEffort;
  const workspace = a.workspace || fail("--workspace (a Lean project with Mathlib) is required");
  const scratchRoot = a.scratch || join(os.tmpdir(), "mack-research");
  if (providerInfo(provider).keyRequired && !keyOf(provider)) fail(`${providerInfo(provider).keyEnv} is not set: the ${providerInfo(provider).label} API key.`);
  const deadline = Date.now() + Math.max(0.05, num("hours", 5)) * 3600_000;
  const budget = Math.max(0, num("budget", 10));
  const maxTurns = Math.max(1, num("max-turns", 60));

  const problem = JSON.parse(readFileSync(join(dir, "problem.json"), "utf8")) as ResearchProblem;
  const root = join(dir, NOTEBOOK);
  mkdirSync(join(root, ".mack"), { recursive: true });
  const progressFile = join(dir, "progress.json");
  const progress: ResearchProgress = existsSync(progressFile) ? (JSON.parse(readFileSync(progressFile, "utf8")) as ResearchProgress) : emptyProgress();
  const sessionFile = join(root, ".mack", "session.json");
  const sessionId = `${new Date().toISOString().replace(/[-:]/g, "").slice(0, 13)}-${randomBytes(2).toString("hex")}`;

  const settings: Settings = {
    provider,
    models: { fireworks: "", openrouter: "", cheaperinference: "", gemini: "", litellm: "", custom: "", [provider]: model },
    customBaseUrl: "",
    litellmBaseUrl: "",
    leanWorkspace: workspace,
    timeoutMs: 600_000,
    maxAttempts: num("attempts", 32),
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
    maxLeanProcesses: 2,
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

  const { host, stop: stopLean } = cloudHost({ workspace, scratchRoot, traceFile: join(scratchRoot, "traces.jsonl") });
  Object.assign(settings.prices, await (host.makeProvider(settings, provider) as OpenAICompatibleProvider).listPrices().catch(() => ({})));
  // One meter for the whole session: the assistant's own calls and its proof runs.
  const meter: Meter = { spent: 0, limit: budget, estimated: false };
  const ctl = new AbortController();
  const chat = metered(host.makeProvider(settings, provider), priceFor(settings.prices, model, settings.assumedPrice).price, meter, { onCap: () => ctl.abort() });
  const lean = leanRunner({ workspace, timeoutMs: 20 * 60_000 });
  const index = mathlibSource(workspace) ? new MathlibIndex(workspace, join(scratchRoot, "mathlib-index.json")) : undefined;

  registerTools([
    {
      name: "plan_update",
      description:
        "Update the problem's plan: the goal in plain words, an honest outlook, and the steps. Fields you leave out stay as they are; `steps`, when given, replaces the whole list, so send every step.",
      args: {
        "goal?": "the problem in one or two plain sentences",
        "outlook?": "where we honestly stand: what is known, how hard it is, what we can realistically aim for",
        "deadEnds?": "array of {what, why}: approaches tried that failed and why (a lemma that is false, a tactic route that cannot close a goal, a search that found nothing), added to the list kept across sessions so no one tries them again as they were",
        "steps?": "array of {id, title, kind, via?, status, why?, result?, verified?}: kind is lean, read, compute, think or write; status is todo, doing, done, stuck or dropped; verified is true only when a Lean verifier accepted the step's proof",
      },
      protected: false,
    },
  ]);

  let plan: Plan = await readPlan(root);
  const proved0 = plan.proved?.length ?? 0;
  const savePlan = async (next: Plan) => {
    plan = next;
    await writePlan(root, plan);
  };

  /** A verifier's verdict goes on the Proved list, read from the files as they are now. */
  const noteProved = async (o: ToolOutcome, proofFile?: string) => {
    const found = provedBy(o);
    if (!found) return;
    let source = "";
    try {
      source = readFileSync(join(root, found.file), "utf8");
    } catch {
      /* the statement file is gone; the verdict is still recorded */
    }
    await savePlan(recordProved(plan, { ...found, ...(proofFile ? { proof: proofFile } : {}), ...describeStatement(source), at: Date.now() }));
    console.log(`  ✓ proved: ${found.file}`);
  };

  let runs = 0;
  const startProof = async (frozen: string, mode: "single" | "decompose" | "research" | "search", path: string): Promise<string> => {
    const left = budget > 0 ? Math.max(0, budget - meter.spent) : 0;
    if (budget > 0 && left <= 0) return "Not started: this session's budget is spent.";
    const run: BenchRun = { id: `${sessionId}-${++runs}`, set: "research", startedAt: Date.now(), finishedAt: 0, status: "running", config: { provider, model, maxAttempts: settings.maxAttempts, parallel: settings.parallelAttempts, automation: true, revisions: 4, method: mode, protocol: "agent", premises: true, ...(effort !== "default" ? { effort } : {}) }, sample: [path], results: [], budget: left };
    console.log(`  proof run (${mode}) on ${path}…`);
    const r = await benchOne(host, settings, { id: path, source: frozen }, run, ctl.signal, () => undefined, []);
    meter.spent += r.usd;
    if (r.outcome === "solved" && r.proof) {
      const proofFile = path.replace(/\.lean$/, "") + ".proof.lean";
      writeFileSync(join(root, proofFile), r.proof);
      return `verified by proof run ${runs}: the strict verifier accepts the proof, saved as ${proofFile} (${r.attempts} attempts, $${r.usd.toFixed(2)}).`;
    }
    return `not proved by proof run ${runs} (${r.attempts} attempts, $${r.usd.toFixed(2)}): ${(r.failure ?? r.message ?? "").toString().slice(0, 300)}${r.lastError ? `\nLean's last feedback:\n${r.lastError.slice(0, 1200)}` : ""}`;
  };

  const exec = async (call: ToolCall): Promise<ToolOutcome> => {
    const o = await execute(call, {
      root,
      lean: { run: lean },
      ...(index ? { searchMathlib: async (q: string, limit: number) => describeDecls(searchDecls(await index.load(), q, limit), q) } : {}),
      // Auto mode: the assistant works alone, inside the notebook.
      policy: { write_file: "allow", remove_file: "allow" },
      ask: async () => false,
      startProof,
      extra: (c) =>
        c.name === "plan_update"
          ? (async () => {
              await savePlan(normalizePlan(c.args, plan));
              return `The plan now has ${plan.steps.length} step${plan.steps.length === 1 ? "" : "s"}.`;
            })()
          : undefined,
      signal: ctl.signal,
    });
    const proofFile = o.name === "start_proof" && o.ok && o.output.startsWith("verified") ? /saved as (\S+?) \(/.exec(o.output)?.[1] : undefined;
    await noteProved(o, proofFile);
    return o;
  };

  // The conversation goes on from the last session's, as the app's auto mode would.
  const session: ChatSession = existsSync(sessionFile)
    ? (JSON.parse(readFileSync(sessionFile, "utf8")) as ChatSession)
    : { id: "cloud", projectId: slug, title: problem.title, startedAt: Date.now(), updatedAt: Date.now(), auto: true, messages: [] };
  const saveSession = () => writeFileSync(sessionFile, JSON.stringify({ ...session, updatedAt: Date.now(), costUsd: (session.costUsd ?? 0) + meter.spent }));
  const say = (content: string) => session.messages.push({ role: "user", content, at: Date.now(), source: "auto" });
  if (!session.messages.length)
    say(
      `${problem.title}\n\n${problem.goal}${problem.sources?.length ? `\n\nSources to start from:\n${problem.sources.map((s) => `- ${s}`).join("\n")}` : ""}\n\nYou are working alone on a cloud machine, in sessions of a few hours each; your plan, notes and files are kept between sessions. Only what a Lean verifier accepts counts as progress. Keep notes of what you read and tried in the folder, so the next session does not repeat it.`,
    );
  else say(`A new session starts (${new Date().toISOString().slice(0, 10)}). Read your plan and notes, then continue from where the last session stopped.`);

  const timer = setTimeout(() => {
    console.log("Time is up: stopping and saving.");
    ctl.abort();
  }, deadline - Date.now());
  for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => ctl.abort());
  const t0 = Date.now();
  let turns = 0;
  let failures = 0;
  let extendAsks = 0;
  let idle = 0;
  let reason = "";
  try {
    while (!ctl.signal.aborted && turns < maxTurns) {
      turns++;
      let failed = false;
      console.log(`Turn ${turns} ($${meter.spent.toFixed(2)} spent)…`);
      await runTurn(session, {
        provider: chat,
        model,
        projectName: problem.title,
        memory: "",
        plan: () => planPrompt(plan),
        auto: () => true,
        tools: CLOUD_TOOLS,
        ...(effort !== "default" ? { effort: effort as ReasoningEffort } : {}),
        execute: exec,
        signal: ctl.signal,
        onEvent: (e) => {
          if (e.type === "tool") console.log(`  ${e.outcome.ok ? "·" : "✗"} ${e.outcome.name} ${JSON.stringify(e.outcome.args).slice(0, 120)}`);
          if (e.type === "error") {
            failed = true;
            console.log(`  error: ${e.message.slice(0, 200)}`);
          }
        },
      });
      saveSession();
      if (ctl.signal.aborted) break;
      failures = failed ? failures + 1 : 0;
      if (failures > 2) {
        reason = "three turns in a row failed";
        break;
      }
      idle = failed ? idle : idleAutopilotTurn(session.messages) ? idle + 1 : 0;
      const next = autopilotNext({ plan, failed, extendAsks, lastReply: lastAssistantText(session.messages), idle, turn: turns });
      if ("stop" in next) {
        reason = next.stop;
        break;
      }
      extendAsks = next.extendAsks;
      // A new plan gets a second look before work starts on it; a referee that fails is skipped.
      if (!failed && idle === 0 && needsReferee(plan)) {
        const fresh = plan;
        await savePlan({ ...plan, refereedAt: Date.now() });
        const critique = await refereePlan({ provider: chat, model, problem: problem.title, plan: fresh, signal: ctl.signal }).catch(() => "");
        if (critique) {
          console.log("  referee checked the new plan");
          say(refereeMessage(critique));
          continue;
        }
      }
      say(next.message);
      if (failed) await new Promise((r) => setTimeout(r, 20_000));
    }
  } finally {
    clearTimeout(timer);
    stopLean();
  }
  if (!reason) reason = ctl.signal.aborted ? (budget > 0 && meter.spent >= budget ? "the budget is spent" : "time is up") : `${maxTurns} turns`;

  const newProved = (plan.proved ?? []).slice(proved0).map((p) => p.theorem ?? p.file);
  const record: ResearchSession = {
    id: sessionId,
    at: new Date(t0).toISOString(),
    method: "assistant",
    provider,
    model,
    ...(effort !== "default" ? { effort } : {}),
    attempts: turns,
    ms: Date.now() - t0,
    usd: meter.spent,
    outcome: ctl.signal.aborted ? "stopped" : "open",
    newLemmas: newProved,
    message: `${turns} turn(s); stopped because ${reason}`,
    ...(a["run-url"] ? { url: a["run-url"] } : {}),
  };
  // The proof runs' attempts; the conversation itself is kept as notebook/.mack/session.json.
  const trace = keepTrace(dir, sessionId, join(scratchRoot, "traces.jsonl"));
  if (trace) record.trace = trace;
  progress.sessions.push(record);
  writeFileSync(progressFile, `${JSON.stringify(progress, null, 2)}\n`);
  saveSession();

  const title = `Research: ${problem.title}: ${newProved.length} new result${newProved.length === 1 ? "" : "s"} verified (${plan.proved?.length ?? 0} in all)`;
  const md = [
    `## ${title}`,
    "",
    `| | |`,
    `|---|---|`,
    `| Assistant | ${model} (${provider})${effort !== "default" ? `, thinking ${effort}` : ""} |`,
    `| Session | ${turns} turns, ${Math.round(record.ms / 60000)} min, $${meter.spent.toFixed(2)}; stopped because ${reason} |`,
    `| Plan | ${plan.steps.length} steps, ${plan.steps.filter((s) => s.status === "done").length} done |`,
    "",
    plan.outlook ? `**Outlook:** ${plan.outlook}` : "",
    "",
    ...newProved.map((n) => `- ✓ \`${n}\``),
  ].join("\n");
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${md}\n`);
  else console.log(md);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `title=${title.replace(/\n/g, " ")}\n`);
  process.exit(0);
}
