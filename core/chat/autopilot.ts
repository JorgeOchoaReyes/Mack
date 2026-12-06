// What Autopilot says between turns, on this computer (electron/chat.ts) and on
// GitHub's machines (scripts/run-research-agent.ts) alike.
//
// A finished plan is not finished work. On an open problem the model tends to
// reach its own small goal, write a summary naming the next result, and stop.
// So when every step is done Autopilot asks it to set the next goal and go on,
// more firmly each time, and stops only after it has refused MAX_EXTEND_ASKS times.

import type { Plan } from "./plan";

/** Turns in a row that made no tool call, after which Autopilot stops instead of paying for more of them. */
export const MAX_IDLE_TURNS = 2;

export const IDLE_TURN =
  'Your last turn made no tool call, so nothing was done. Your tools are the ones listed in your instructions and they work: the problem folder is open to them, with paths relative to it. If you are unsure what is there, call `list_files` with {"path": "."}. Do not ask for file access or other tools; take the next step with a tool call now.';

/** Whether the last turn was one Autopilot started and it made no tool call (a person's own turn never counts). */
export function idleAutopilotTurn(messages: { role: string; source?: string }[]): boolean {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role === "tool") return false;
    if (m.role === "user" && (m.source === undefined || m.source === "auto" || m.source === "person")) return m.source === "auto";
  }
  return false;
}

/** Turns in a row Autopilot asks for new steps on a finished plan before it stops. */
export const MAX_EXTEND_ASKS = 2;

export const FAILED_TURN =
  "The last turn failed with an error (above). Continue from where it stopped: take the next step with your tools, working around the error if it was caused by a call you made.";
export const MAKE_PLAN =
  "Make the plan with plan_update, following \"Making the plan\" in your instructions: goal and outlook, what is known, the statement frozen in Lean, then a direct attempt on it with start_proof \"decompose\", and partial results for a problem out of reach. Plan a sketch and lemmas only after the direct attempt fails, from what it reported. Then start on the first step with your tools in this same turn.";

const STOP_ONLY_IF =
  "Stop only if the problem itself (not just this plan's goal) is completely solved and verified, or if you cannot go on without something only the person can give (a key, a file, a decision with real cost); then say exactly that.";

/** Sent once when a fresh plan has no Lean step: a plan of reading and thinking alone proves nothing. */
export const REWORK_PLAN =
  'The plan has no Lean step yet, so nothing in it can be proved. Rework it with plan_update following "Making the plan" in your instructions: freeze the main statement in Lean and attempt it directly with start_proof "decompose"; plan a sketch and lemmas only if that fails. Then start on the first step in this same turn.';

export const EXTEND_PLAN = `Every step of the plan is done, stuck or dropped. That ends this plan, not the work: do not write a summary and stop. If the plan's goal is reached but the problem is still open, set the next, larger goal with plan_update and add its steps; the next result your last report points to is the obvious first one. Build the new steps the way "Making the plan" in your instructions says: freeze the next result and attempt it directly first with start_proof "decompose"; sketch it and add lemmas only for what that attempt could not prove. Then start the first new step with your tools in this same turn. ${STOP_ONLY_IF}`;

/** A sentence of the reply that names further work, to hand back to the model. */
export function namedNextWork(reply: string): string | undefined {
  const text = reply.replace(/```[\s\S]*?```/g, " ").replace(/\s+/g, " ");
  const m = /[^.!?]*\b(next|follow-up|natural continuation|remains? open|still open|not (?:yet )?done)\b[^.!?]*[.!?]?/i.exec(text);
  return m ? m[0].trim().slice(0, 300) : undefined;
}

export function extendAgain(lastReply?: string): string {
  const named = lastReply ? namedNextWork(lastReply) : undefined;
  return `You added no new plan step, so no work is happening: Autopilot is on and the person expects you to keep going on your own.${named ? ` Your last reply names further work: "${named}"` : ""} Add the next steps with plan_update now and make the tool call for the first one in this same turn. ${STOP_ONLY_IF}`;
}

export type AutoNext = { stop: string } | { message: string; extendAsks: number };

/**
 * The message that starts Autopilot's next turn, or why it stops. `extendAsks` counts the turns in a row it has
 * asked for new steps on a finished plan; `idle`, the turns in a row that made no tool call.
 */
/** Every this many Autopilot turns, the main goal is checked against what is proved: the small pieces are for it. */
export const GOAL_EVERY = 5;

/** The main goal, as the plan states it, for the messages that keep it in view. */
export const GOAL_CHARS = 600;
const goalOf = (plan: Plan) => {
  const goal = plan.goal.trim().replace(/\s+/g, " ");
  // A long goal is cut at a word, and says so, instead of mid-word ("…building verifi").
  return goal.length <= GOAL_CHARS ? goal : `${goal.slice(0, GOAL_CHARS).replace(/\s+\S*$/, "")}…`;
};

/** What the plan says about solving the whole problem, for the goal check: the route left, or the gap to close. */
function route(plan: Plan): string {
  const left = plan.steps.filter((s) => s.role === "route" && s.status !== "done" && s.status !== "dropped");
  if (!plan.route) return 'The plan does not yet say whether it solves the problem: set its route with plan_update (complete, or the gap) and mark route and partial steps. ';
  if (!plan.route.complete) return `The plan does not solve the problem yet; its gap: "${plan.route.gap ?? "not said"}". Work toward closing the gap, or say why it cannot be closed now. `;
  return left.length ? `The route to a full solution has ${left.length} step${left.length === 1 ? "" : "s"} left (${left.map((s) => s.id).join(", ")}). ` : "Every route step is done: assemble the main theorem now. ";
}

/** Sent every GOAL_EVERY turns while steps remain: try the main result now, or name what blocks it and make that next. */
export function goalCheck(plan: Plan): string {
  const proved = (plan.proved ?? []).map((p) => p.theorem ?? p.file);
  return `Goal check. The main goal is: "${goalOf(plan) || "the problem itself"}". ${proved.length ? `Lean has proved ${proved.length} result${proved.length === 1 ? "" : "s"} so far (${proved.slice(-8).join(", ")}).` : "Nothing is proved yet."} In this turn, either attempt the main theorem (or the largest part of it within reach) from what is proved, with your tools, or, if it is not yet within reach, say in one sentence exactly which missing piece blocks it and make that piece the next plan step with plan_update. ${route(plan)}Then carry on.`;
}

/** Asks for the route of a plan made before plans had one: what solves the problem, and what does not. */
export const SCOPE_PLAN =
  'Scope the plan by what solves the problem, as "The plan" in your instructions says: with plan_update, give every step its role ("route" for a piece of the full solution, "partial" for progress that does not finish it, none for groundwork), add or reorder steps so the route ends with the main theorem, and set route to {complete: true} only if doing every route step solves the problem; otherwise {complete: false, gap: "..."} naming what no step covers yet. Send every step. Then say in two sentences whether the plan can solve the problem and what the gap is, and carry on with the next step.';

export function autopilotNext(o: { plan: Plan; failed: boolean; extendAsks: number; lastReply?: string; idle?: number; turn?: number; scopeAsked?: boolean }): AutoNext {
  if (o.failed) return { message: FAILED_TURN, extendAsks: o.extendAsks };
  // Turns that only talk (claiming no access, or describing work) cost money and do nothing: correct once, then stop.
  if ((o.idle ?? 0) >= MAX_IDLE_TURNS) return { stop: `the assistant made no tool call in ${MAX_IDLE_TURNS} turns in a row` };
  if ((o.idle ?? 0) > 0 && o.extendAsks === 0) return { message: IDLE_TURN, extendAsks: 0 };
  const open = o.plan.steps.filter((x) => x.status === "todo" || x.status === "doing");
  if (!o.plan.steps.length) return { message: MAKE_PLAN, extendAsks: 0 };
  // A fresh plan (nothing started) without a single Lean step is sent back once, before work starts on it.
  if (open.length && !o.plan.steps.some((x) => x.kind === "lean") && o.plan.steps.every((x) => x.status === "todo")) return { message: REWORK_PLAN, extendAsks: 0 };
  // A plan made before plans had a route is scoped once, at once; the goal check asks again later if needed.
  if (open.length && !o.plan.route && !o.scopeAsked) return { message: SCOPE_PLAN, extendAsks: 0 };
  if (open.length && o.turn && o.turn % GOAL_EVERY === 0) return { message: goalCheck(o.plan), extendAsks: 0 };
  const goal = goalOf(o.plan);
  if (open.length)
    return {
      message: `Continue with the plan${goal ? ` toward the main goal ("${goal}")` : ""}: take the next open step (${open[0].id}: ${open[0].title}), or the most useful one, with your tools in this turn, and report briefly, saying how it moves the main goal forward. If it is a statement nothing has tried yet, attempt it directly with start_proof "decompose" first; split it into a sketch and lemmas with plan_update only if that fails, from what the attempt reported.`,
      extendAsks: 0,
    };
  if (o.extendAsks >= MAX_EXTEND_ASKS)
    return { stop: `every plan step is done, stuck or dropped, and the assistant added no new step after being asked ${MAX_EXTEND_ASKS} times` };
  return { message: o.extendAsks === 0 ? EXTEND_PLAN : extendAgain(o.lastReply), extendAsks: o.extendAsks + 1 };
}

/** The last thing the assistant said in words, for `autopilotNext`. */
export function lastAssistantText(messages: { role: string; content?: unknown }[]): string | undefined {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role === "assistant" && typeof m.content === "string" && m.content.trim()) return m.content;
  }
  return undefined;
}
