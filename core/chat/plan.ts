// A problem's plan: what we are trying to show, where we honestly stand, and
// the steps that get us there. The chat's assistant writes it with
// `plan_update`; the person reads it beside the chat. It lives in the problem
// folder (.mack/plan.json), so it travels with the work.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

/** What a step does, in the person's terms. Only "lean" steps end in a machine-checked proof. */
export const STEP_KINDS = ["lean", "read", "compute", "think", "write"] as const;
export type StepKind = (typeof STEP_KINDS)[number];

/** Which of Mack's features a step uses: the plan says how each step gets done, not only what. */
export const STEP_VIA = ["chat", "web", "python", "construction", "lean_check", "proof_run", "proof_search", "ultramath", "agents", "reminder", "pull_request"] as const;
export type StepVia = (typeof STEP_VIA)[number];

export const STEP_STATUSES = ["todo", "doing", "done", "stuck", "dropped"] as const;
export type StepStatus = (typeof STEP_STATUSES)[number];

export type PlanStep = {
  id: string;
  title: string;
  kind: StepKind;
  /** The feature that does the work; absent means the conversation itself. */
  via?: StepVia;
  status: StepStatus;
  /** Why this step matters, in plain words. */
  why?: string;
  /** What came of it: a verified theorem, a reference, a number, a dead end. */
  result?: string;
  /** True only when a Lean verifier accepted this step's proof in a session. */
  verified?: boolean;
  /**
   * How the step bears on solving the problem: "route" is a piece of the full solution (the problem is solved once
   * every route step is done); "partial" is real progress (a special case, a bound) that does not finish it. Absent:
   * groundwork (reading, computing, setting up).
   */
  role?: StepRole;
};

export const STEP_ROLES = ["route", "partial"] as const;
export type StepRole = (typeof STEP_ROLES)[number];

/**
 * Whether the plan's route solves the problem: complete when doing every route step solves it (the last one assembles
 * the main theorem); otherwise `gap` says what no step covers yet.
 */
export type Route = { complete: boolean; gap?: string };

export type Plan = {
  /** The problem in one or two plain sentences. */
  goal: string;
  /** Where we stand, honestly: what is known, how hard it is, what we aim for. */
  outlook: string;
  steps: PlanStep[];
  /** Whether the route steps solve the problem, and what is missing when they do not. */
  route?: Route;
  /** What Lean accepted, newest last. Only Mack writes this; `plan_update` cannot. */
  proved?: Proved[];
  /**
   * Approaches that were tried and failed, with why: kept across sessions so no session repeats them as they were.
   * `plan_update` only adds to it; a step marked stuck with a result is added on its own.
   */
  deadEnds?: DeadEnd[];
  /** When a second look (the plan referee) last checked this plan; Autopilot asks for one on each new plan. */
  refereedAt?: number;
  updatedAt: number;
};

/** An approach that did not work, and why, so it is not tried again as it was. */
export type DeadEnd = { what: string; why: string; at: number };

/** The most dead ends a plan keeps (the oldest go first). */
export const MAX_DEAD_ENDS = 40;

/** `current` with `added` recorded: one entry per approach (the same words update it), newest last, at most MAX_DEAD_ENDS. */
export function addDeadEnds(current: DeadEnd[] | undefined, added: { what: string; why: string }[], now = Date.now()): DeadEnd[] | undefined {
  const out = [...(current ?? [])];
  for (const a of added) {
    const what = a.what.trim().slice(0, 300);
    const why = a.why.trim().slice(0, 600);
    if (!what) continue;
    const i = out.findIndex((d) => d.what.toLowerCase() === what.toLowerCase());
    if (i >= 0) out.splice(i, 1);
    out.push({ what, why, at: now });
  }
  const kept = out.slice(-MAX_DEAD_ENDS);
  return kept.length ? kept : undefined;
}

/**
 * A statement a Lean verifier accepted in this problem. Mack records it from the verifier's own
 * verdict (`verify_lean` or a proof run), never from the model, so the list is what Lean decided.
 */
export type Proved = {
  /** The frozen statement file, relative to the problem folder. */
  file: string;
  /** The theorem's name in that file. */
  theorem?: string;
  /** The statement's doc comment, in the words it was written in. */
  summary?: string;
  how: "verify_lean" | "proof_run";
  /** The accepted proof file (verify_lean) or the proof run's id (proof_run). */
  proof?: string;
  at: number;
};

export const EMPTY_PLAN: Plan = { goal: "", outlook: "", steps: [], updatedAt: 0 };

/** The theorem a frozen statement states, and its doc comment as plain text. */
export function describeStatement(source: string): { theorem?: string; summary?: string } {
  const m = /(\/--([\s\S]*?)-\/\s*)?(?:@\[[^\]]*\]\s*)?(?:theorem|lemma)\s+([^\s:({[]+)/.exec(source);
  if (!m) return {};
  const summary = m[2]
    ?.replace(/\*\*|`/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return { theorem: m[3], summary: summary ? summary.slice(0, 400) : undefined };
}

/** The plan with `p` recorded as proved: a newer verdict on the same statement file replaces the older one. */
export function recordProved(plan: Plan, p: Proved): Plan {
  return { ...plan, proved: [...(plan.proved ?? []).filter((x) => x.file !== p.file), p], updatedAt: Date.now() };
}

/** What a verifier's tool outcome proved, if anything: `verify_lean` accepted, or a proof run verified. */
export function provedBy(o: { name: string; ok: boolean; args: Record<string, unknown>; output: string }): Pick<Proved, "file" | "how" | "proof"> | undefined {
  if (!o.ok) return undefined;
  const clean = (v: unknown) => (typeof v === "string" && v ? v.replace(/\\/g, "/").replace(/^\.\//, "") : undefined);
  if (o.name === "verify_lean" && o.output.startsWith("accepted")) {
    const file = clean(o.args.statement_path);
    return file ? { file, how: "verify_lean", proof: clean(o.args.proof_path) } : undefined;
  }
  if (o.name === "start_proof" && o.output.startsWith("verified")) {
    const file = clean(o.args.path);
    return file ? { file, how: "proof_run", proof: /run (\d+)/.exec(o.output)?.[1] } : undefined;
  }
  return undefined;
}

function storedProved(raw: unknown): Proved[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.flatMap((x): Proved[] => {
    const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    if (typeof o.file !== "string" || (o.how !== "verify_lean" && o.how !== "proof_run")) return [];
    return [{ file: o.file, how: o.how, theorem: text(o.theorem, 200), summary: text(o.summary, 400), proof: text(o.proof, 300), at: typeof o.at === "number" ? o.at : 0 }];
  });
}

const planPath = (root: string) => join(root, ".mack", "plan.json");

export async function readPlan(root: string): Promise<Plan> {
  try {
    const raw = JSON.parse(await readFile(planPath(root), "utf8")) as Record<string, unknown>;
    const plan = normalizePlan(raw, EMPTY_PLAN);
    const proved = storedProved(raw.proved);
    const deadEnds = Array.isArray(raw.deadEnds)
      ? raw.deadEnds.flatMap((d): DeadEnd[] => {
          const x = (d && typeof d === "object" ? d : {}) as Record<string, unknown>;
          return typeof x.what === "string" ? [{ what: x.what, why: typeof x.why === "string" ? x.why : "", at: typeof x.at === "number" ? x.at : 0 }] : [];
        })
      : undefined;
    return {
      ...plan,
      ...(proved ? { proved } : {}),
      ...(deadEnds?.length ? { deadEnds } : {}),
      ...(typeof raw.refereedAt === "number" ? { refereedAt: raw.refereedAt } : {}),
      updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : plan.updatedAt,
    };
  } catch {
    return EMPTY_PLAN;
  }
}

export async function writePlan(root: string, plan: Plan): Promise<void> {
  await mkdir(join(root, ".mack"), { recursive: true });
  await writeFile(planPath(root), JSON.stringify(plan, null, 2), "utf8");
}

const text = (v: unknown, max: number): string | undefined => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const oneOf = <T extends string>(v: unknown, all: readonly T[], fallback: T): T => (all.includes(v as T) ? (v as T) : fallback);

/**
 * The plan a `plan_update` call (or a stored file) describes, on top of the current one:
 * fields it leaves out are kept; `steps`, when given, replaces the list.
 */
export function normalizePlan(raw: unknown, current: Plan): Plan {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  let steps = current.steps;
  let rawSteps = o.steps;
  if (typeof rawSteps === "string") {
    try {
      rawSteps = JSON.parse(rawSteps);
    } catch {
      throw new Error("steps must be an array of steps");
    }
  }
  if (rawSteps !== undefined) {
    if (!Array.isArray(rawSteps)) throw new Error("steps must be an array of steps");
    steps = rawSteps.slice(0, 60).flatMap((s, i): PlanStep[] => {
      const x = (s && typeof s === "object" ? s : {}) as Record<string, unknown>;
      const title = text(x.title, 200);
      if (!title) return [];
      const status = oneOf(x.status, STEP_STATUSES, "todo");
      const before = current.steps.find((c) => c.id === x.id);
      return [
        {
          id: text(x.id, 40) ?? `s${i + 1}`,
          title,
          kind: oneOf(x.kind, STEP_KINDS, "think"),
          via: STEP_VIA.includes(x.via as StepVia) ? (x.via as StepVia) : undefined,
          status,
          why: text(x.why, 600),
          result: text(x.result, 1200),
          // A step stays verified only while it is done; the model cannot clear the record by rewording it.
          verified: status === "done" && (x.verified === true || before?.verified === true) ? true : undefined,
          role: STEP_ROLES.includes(x.role as StepRole) ? (x.role as StepRole) : undefined,
        },
      ];
    });
  }
  // Dead ends: the ones the call names, and every step now stuck with a result that says why. The list only grows.
  let rawDead = o.deadEnds;
  if (typeof rawDead === "string") {
    try {
      rawDead = JSON.parse(rawDead);
    } catch {
      rawDead = [];
    }
  }
  const named = (Array.isArray(rawDead) ? rawDead : []).flatMap((d): { what: string; why: string }[] => {
    const x = (d && typeof d === "object" ? d : {}) as Record<string, unknown>;
    const what = text(x.what, 300);
    return what ? [{ what, why: text(x.why, 600) ?? "" }] : [];
  });
  const stuck = steps.filter((st) => st.status === "stuck" && st.result && !current.steps.some((c) => c.id === st.id && c.status === "stuck")).map((st) => ({ what: st.title, why: st.result ?? "" }));
  const deadEnds = addDeadEnds(current.deadEnds, [...named, ...stuck]);
  let rawRoute = o.route;
  if (typeof rawRoute === "string") {
    try {
      rawRoute = JSON.parse(rawRoute);
    } catch {
      rawRoute = undefined;
    }
  }
  const r = rawRoute && typeof rawRoute === "object" ? (rawRoute as Record<string, unknown>) : undefined;
  const route: Route | undefined = r ? { complete: r.complete === true || r.complete === "true", ...(text(r.gap, 600) ? { gap: text(r.gap, 600) } : {}) } : current.route;
  return {
    goal: text(o.goal, 800) ?? current.goal,
    outlook: text(o.outlook, 1500) ?? current.outlook,
    steps,
    ...(route ? { route } : {}),
    // Kept from the current plan whatever the call says: only a verifier's verdict adds to it.
    ...(current.proved ? { proved: current.proved } : {}),
    ...(deadEnds ? { deadEnds } : {}),
    ...(current.refereedAt ? { refereedAt: current.refereedAt } : {}),
    updatedAt: Date.now(),
  };
}

/** The plan as the assistant reads it at the start of a turn. */
export function planPrompt(plan: Plan): string {
  const how = `# The plan

The person follows this problem through its plan, shown beside the chat. Keep it current with \`plan_update\`: set the goal and an honest outlook when the problem is new, break the work into steps, and update a step's status and result as soon as it changes. Write for someone with no training in mathematics or Lean: plain words, no unexplained jargon. Be brief, because the person sees the short parts first and opens details only when they want them: the goal is one sentence, the outlook starts with one sentence that says the honest bottom line (the rest of the outlook is detail), and a step title is a short action of at most ten words. Put the detail in a step's \`why\` and \`result\`. Kinds: "lean" (state or prove something in Lean; mark it verified only when \`verify_lean\` or a proof run's verifier accepted it), "read" (find and read what is known), "compute" (check examples or search numerically), "think" (work out an idea or a reduction), "write" (write up what we found). For a famous open problem, say plainly that a full solution is very unlikely and aim the steps at things that can really be done: understanding it, checking known partial results in Lean, exploring small cases.

Plan with everything Mack can do, and give each step a \`via\` naming the feature that does it:
- "web": \`web_search\` and \`fetch_url\` (papers and PDFs) to find what is known; save notes in the problem folder, e.g. notes/literature.md.
- "python": \`shell_exec\` running a Python script (in the background for long runs) to test small cases, search for counterexamples or check a bound numerically; save the script and its output. Evidence, never proof.
- "construction": \`construction_search\` when the answer is an object (a configuration, a counterexample, a better bound): write an evaluator that scores a candidate, and the search evolves programs that build better ones. Evidence about the object; prove what it shows separately.
- "lean_check": write a Lean statement and \`check_lean\` it, to pin down exactly what is claimed before any proof attempt. Freeze the statement in its own file, \`check_statement\` it to look for a counterexample, and restate it in plain words for the person to confirm.
- "proof_run": \`start_proof\` on one statement: "decompose" (the default) tries it directly and splits it only if that fails; "search" runs a tree of attempts on a hard one.
- "proof_search": \`discovery_start\` on several Lean files at once: break a known result into a chain of lemmas and search for all of them in one run, then read \`discovery_status\`.
- "ultramath": \`ultramath_start\` puts several agents on one hard question, each taking a different direction on a shared board. Use it for a genuinely open or stuck sub-question, not for routine lemmas, and judge what they submit.
- "agents": \`run_agent\` for a side task done in parallel (read one paper, try one idea) while you continue.
- "reminder": \`conversation_remind\` to come back to long work (a proof search, a swarm, a background computation) instead of waiting.
- "pull_request": \`open_pr\` to publish finished, verified work for review.
- "chat": explaining, deciding and writing up in the conversation itself.
A good plan mixes these: understand and read first, compute to build intuition, state precisely in Lean, prove the known pieces with proof runs or one proof search, put a swarm on the genuinely hard part, and write up honestly what was and was not proved.`;
  const scope = `Scope the plan by what solves the problem. Before listing steps, work out the route to a full solution: the pieces that, once all proved, give the main theorem, the last of them assembling it. Give each step a \`role\`: "route" for a piece of that full solution, "partial" for real progress that does not finish it (a special case, a weaker bound, a small-n check in Lean), none for groundwork (reading, computing, setting up). Then set \`route\` honestly: {complete: true} only when doing every route step would solve the problem as stated; otherwise {complete: false, gap: "..."} naming in one or two plain sentences exactly what no step covers yet (for an open problem, the missing idea). Keep it current: when a route step turns out false or out of reach, say so in the gap, and when a new idea closes the gap, add its steps as route steps. The person reads this first to know whether the plan can solve the problem at all.`;
  const tell = `When a verifier accepts a proof, Mack adds it to the plan's "Proved" list, which the person sees at the top of the plan, and marks the step verified. Then tell the person, in plain words and in a few sentences: what the theorem says, using a small example such as n = 3; how it answers or relates to their question; which file holds it; and what is still not proved. Name the theorem and file in your message so they can find them.`;
  const proved = plan.proved?.length
    ? `\n\nProved (recorded by Mack from the verifier, newest last):\n${plan.proved.map((p) => `- ${p.theorem ?? "(theorem)"} in ${p.file}, by ${p.how === "proof_run" ? `proof run ${p.proof ?? ""}`.trim() : `verify_lean${p.proof ? ` of ${p.proof}` : ""}`}`).join("\n")}`
    : "";
  const dead = plan.deadEnds?.length
    ? `\n\nTried and failed (do not repeat these as they were; change the approach, or say what is different this time):\n${plan.deadEnds.map((d) => `- ${d.what}${d.why ? `: ${d.why}` : ""}`).join("\n")}`
    : "";
  if (!plan.goal && !plan.steps.length) return `${how}\n\n${scope}\n\n${tell}\n\nThere is no plan yet.${proved}${dead}`;
  const steps = plan.steps.map((s) => `- [${s.status}${s.verified ? ", verified" : ""}${s.role ? `, ${s.role}` : ""}] (${s.kind}${s.via ? ` via ${s.via}` : ""}) ${s.id}: ${s.title}${s.result ? ` — ${s.result}` : ""}`).join("\n");
  const route = plan.route ? (plan.route.complete ? "complete: doing every route step solves the problem" : `not complete; gap: ${plan.route.gap ?? "(not said)"}`) : "(not set: set it with plan_update)";
  return `${how}\n\n${scope}\n\n${tell}\n\nThe current plan:\nGoal: ${plan.goal || "(not set)"}\nOutlook: ${plan.outlook || "(not set)"}\nRoute: ${route}\nSteps:\n${steps || "(none)"}${proved}${dead}`;
}
