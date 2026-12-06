// Settings tuned to one problem, for one chat: on /tunetoproblem one quick call to the main model reads the chat's
// problem (its statement, where it is from, how hard it is estimated to be) and proposes the proof settings that suit
// it, within fixed bounds. The person can edit them before applying; applied, they are kept on the chat and laid over
// the person's own settings for that chat's turns and the proof runs it starts. Reset removes them.

/** The settings a tuning may change, with the values it may set. Everything else stays the person's. */
export const TUNABLE = {
  chatEffort: { kind: "enum", values: ["low", "medium", "high"], label: "Main model thinking" },
  proofEffort: { kind: "enum", values: ["default", "low", "medium", "high"], label: "Prover thinking" },
  maxAttempts: { kind: "int", min: 4, max: 48, label: "Attempts per run" },
  parallelAttempts: { kind: "int", min: 1, max: 8, label: "Attempts at once" },
  decomposeAttempts: { kind: "int", min: 2, max: 32, label: "Attempts before splitting" },
  decomposeDepth: { kind: "int", min: 0, max: 3, label: "Split depth" },
  decomposeRounds: { kind: "int", min: 1, max: 4, label: "Splits per statement" },
  premiseSelection: { kind: "bool", label: "Premise selection" },
  easierFirst: { kind: "bool", label: "Prove easier versions first" },
  proofIdea: { kind: "bool", label: "Plan the proof in words first" },
  leanSeconds: { kind: "int", min: 30, max: 600, label: "Lean deadline (seconds)" },
} as const;

export type TunableKey = keyof typeof TUNABLE;
export type Overrides = Partial<Record<TunableKey, string | number | boolean>>;

/** What a tuning chose for one problem, and why. */
export type Tuning = {
  overrides: Overrides;
  /** Why each value was chosen, in one plain sentence. */
  why: Partial<Record<TunableKey, string>>;
  /** The tuning in one or two sentences: what kind of problem this is and how the settings suit it. */
  summary: string;
  /** The model that chose them. */
  model: string;
  at: number;
};

/** The person's settings, as far as a tuning can see and change them. */
export type TunableSettings = {
  chatEffort: string;
  proofEffort: string;
  maxAttempts: number;
  parallelAttempts: number;
  decomposeAttempts: number;
  decomposeDepth: number;
  decomposeRounds: number;
  premiseSelection: boolean;
  easierFirst: boolean;
  proofIdea: boolean;
  timeoutMs: number;
};

const current = (s: TunableSettings): Record<TunableKey, string | number | boolean> => ({
  chatEffort: s.chatEffort,
  proofEffort: s.proofEffort,
  maxAttempts: s.maxAttempts,
  parallelAttempts: s.parallelAttempts,
  decomposeAttempts: s.decomposeAttempts,
  decomposeDepth: s.decomposeDepth,
  decomposeRounds: s.decomposeRounds,
  premiseSelection: s.premiseSelection,
  easierFirst: s.easierFirst,
  proofIdea: s.proofIdea,
  leanSeconds: Math.round(s.timeoutMs / 1000),
});

export const TUNE_SYSTEM = `You choose Mack's proof settings for one mathematics problem stated in Lean 4. Mack proves with two models: a main model that plans, sketches and decides, and a cheap prover model that makes the proof attempts. A proof run on a statement tries it directly first, then, if that fails, splits it into steps (a sketch of \`have\` steps), proves those in parallel and splits again where they fail.

Choose settings that solve this problem for the least time and money:
- A routine statement (a known short result, an exercise, a small computation): little thinking, few attempts, shallow splitting.
- A hard known result with a long proof: more attempts, more parallel chains, deeper splitting, the proof planned in words first.
- An open research problem: a solution is unlikely; aim for real partial progress at moderate cost, not maximum effort on the whole statement.
- Heavy analysis, infinite sums, real numbers or measure theory: a longer Lean deadline and premise selection. Pure combinatorics or arithmetic on small numbers: Lean's automation and a short deadline do well.
- Prover thinking "high" helps on lemmas that need an idea; "low" suits routine ones. Main model thinking "high" only when the plan itself is hard; it is slow and costly.

Reply with one JSON object and nothing else:
{"summary": "one or two plain sentences: what kind of problem this is and how the settings suit it",
 "settings": {"<key>": {"value": <value>, "why": "one plain sentence"}, ...}}
Include only settings you would change from the current ones. Keys and allowed values:
${Object.entries(TUNABLE)
  .map(([k, d]) => `- ${k} (${d.label}): ${d.kind === "enum" ? d.values.join(" | ") : d.kind === "int" ? `integer ${d.min}–${d.max}` : "true | false"}`)
  .join("\n")}`;

/** The request: the problem as the tuner reads it, and the settings as they are now. */
export function tuneRequest(o: { title: string; statement: string; kind?: string; difficulty?: string; collection?: string; ams?: number[] | string[] }, s: TunableSettings): string {
  const facts = [o.kind && `Kind: ${o.kind === "open" ? "open problem" : o.kind === "known" ? "known result (solved in the literature)" : o.kind}`, o.difficulty && `Estimated difficulty: ${o.difficulty}`, o.collection && `From: ${o.collection}`, o.ams?.length && `AMS subjects: ${o.ams.join(", ")}`]
    .filter(Boolean)
    .join("\n");
  return `Problem: ${o.title}\n${facts}\n\nThe statement in Lean:\n\`\`\`lean\n${o.statement.slice(0, 6000)}\n\`\`\`\n\nCurrent settings:\n${JSON.stringify(current(s), null, 1)}`;
}

/** A value for `key` within its bounds, or undefined when it cannot be one. */
function valueFor(key: TunableKey, raw: unknown): string | number | boolean | undefined {
  const d = TUNABLE[key];
  if (d.kind === "enum") return typeof raw === "string" && (d.values as readonly string[]).includes(raw) ? raw : undefined;
  if (d.kind === "bool") return typeof raw === "boolean" ? raw : raw === "true" ? true : raw === "false" ? false : undefined;
  const n = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(n) ? Math.max(d.min, Math.min(d.max, Math.round(n))) : undefined;
}

/** The tuning a reply describes: only known keys, values within bounds and different from the current ones. */
export function parseTuning(text: string, s: TunableSettings, model: string, now = Date.now()): Tuning {
  const json = /\{[\s\S]*\}/.exec(text.replace(/```(?:json)?/g, ""))?.[0];
  if (!json) throw new Error("The model did not answer with settings.");
  let raw: { summary?: unknown; settings?: Record<string, unknown> };
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error("The model's settings could not be read.");
  }
  const now_ = current(s);
  const overrides: Overrides = {};
  const why: Tuning["why"] = {};
  for (const [k, v] of Object.entries(raw.settings ?? {})) {
    if (!(k in TUNABLE)) continue;
    const key = k as TunableKey;
    const entry = v && typeof v === "object" && "value" in (v as object) ? (v as { value: unknown; why?: unknown }) : { value: v };
    const value = valueFor(key, entry.value);
    if (value === undefined || value === now_[key]) continue;
    overrides[key] = value;
    if (typeof entry.why === "string" && entry.why.trim()) why[key] = entry.why.trim().slice(0, 300);
  }
  return { overrides, why, summary: typeof raw.summary === "string" ? raw.summary.trim().slice(0, 600) : "", model, at: now };
}

/** Overrides a person edited: known keys only, each within its bounds; values equal to the person's own are dropped. */
export function cleanOverrides(raw: Record<string, unknown>, s: TunableSettings): Overrides {
  const now = current(s);
  const out: Overrides = {};
  for (const [k, v] of Object.entries(raw ?? {})) {
    if (!(k in TUNABLE)) continue;
    const value = valueFor(k as TunableKey, v);
    if (value !== undefined && value !== now[k as TunableKey]) out[k as TunableKey] = value;
  }
  return out;
}

/** The person's settings with a chat's tuning laid over them. */
export function applyTuning<S extends TunableSettings>(s: S, t?: Tuning | null): S {
  if (!t) return s;
  const out: S = { ...s };
  for (const [k, v] of Object.entries(t.overrides)) {
    if (k === "leanSeconds") out.timeoutMs = Number(v) * 1000;
    else (out as Record<string, unknown>)[k] = v;
  }
  return out;
}
