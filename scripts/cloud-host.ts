// What Mack needs from a cloud machine to prove things without the app: the
// model providers with their keys from the environment, Lean (with the REPL
// when built), Mathlib's index for premises and name repair, and a scratch
// folder. Shared by the benchmark runner (run-bench.ts) and research runs
// (run-research.ts), so both prove exactly as the app does.

import { join } from "node:path";
import { appendFileSync } from "node:fs";
import { maskSecrets } from "../core/secrets";
import { hasRepl, replPool, splitHeader, type ReplPool } from "../core/lean/repl";
import { analyzeSketch } from "../core/lean/sketch";
import { setLeanSlots, splitBudget } from "../core/lean/runner";
import { describePremises, MathlibIndex, mathlibSource, nameHints, premises, renameFor } from "../core/lean/mathlib-index";
import { extractStatement } from "../core/lean/rules";
import { OpenAICompatibleProvider } from "../core/model/openai-compatible";
import { providerInfo, type ProviderId } from "../core/model/providers";
import type { BenchHost } from "../electron/bench-run";

/** A provider's API key, from the environment variable it names. */
export const keyOf = (id: ProviderId) => process.env[providerInfo(id).keyEnv] ?? "";

/**
 * The host for `workspace` (a Lean project with Mathlib), writing scratch files under `scratchRoot` and, with
 * `traceFile`, every attempt in full (anything that looks like a key masked). `stop` ends the Lean REPLs.
 */
export function cloudHost(o: { workspace: string; scratchRoot: string; traceFile?: string; onLemma?: BenchHost["lemma"] }): { host: BenchHost; stop: () => void } {
  const { workspace, scratchRoot } = o;
  // Mathlib's index (premises and name repair), built once per run in the scratch folder.
  const index = mathlibSource(workspace) ? new MathlibIndex(workspace, join(scratchRoot, "mathlib-index.json")) : undefined;
  let pool: ReplPool | undefined;
  const host: BenchHost = {
    makeProvider: (st, id) => {
      const info = providerInfo(id);
      return new OpenAICompatibleProvider(info.label, info.baseUrl ?? st[info.endpointSetting ?? "customBaseUrl"], keyOf(id), {
        extraHeaders: { ...info.headers, ...(id === "openrouter" ? { "HTTP-Referer": "https://github.com/JorgeOchoaReyes/Mack", "X-Title": "Mack" } : {}) },
        reasoning: id === "openrouter" ? "openrouter" : "openai",
        prices: info.prices,
      });
    },
    quickCheck: (st, size) => {
      // As in the app: every Lean process holds Mathlib, so REPLs and fresh runs share one budget.
      const { repls, fresh } = splitBudget(Math.max(1, st.maxLeanProcesses), size);
      setLeanSlots(fresh);
      if (!repls || !st.useRepl || !hasRepl(workspace)) return undefined;
      pool ??= replPool({ workspace, size: repls, timeoutMs: st.timeoutMs });
      return pool.check;
    },
    replPool: () => pool,
    sketchFor: (frozen) => (pool ? (file) => pool!.session(splitHeader(file).header, (session) => analyzeSketch(session, frozen, file)) : undefined),
    mathlibHints: async (names) => (index && names.length ? nameHints(await index.load(), names) : ""),
    mathlibRenames: async (names) => {
      if (!index || !names.length) return {};
      const decls = await index.load();
      return Object.fromEntries(names.map((n) => [n, renameFor(decls, n)] as const).filter((x): x is [string, string] => !!x[1]));
    },
    premisesFor: async (_st, frozen) => (index ? describePremises(premises(await index.load(), extractStatement(frozen) ?? frozen)) : ""),
    examples: () => "",
    scratch: (...parts) => join(scratchRoot, ...parts),
    ...(o.traceFile ? { trace: (line) => appendFileSync(o.traceFile!, `${maskSecrets(JSON.stringify(line))}\n`) } : {}),
    ...(o.onLemma ? { lemma: o.onLemma } : {}),
  };
  return { host, stop: () => pool?.stop() };
}
