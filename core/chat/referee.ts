// A second look at a fresh plan, before Autopilot spends on it. A separate model
// call, with none of the chat's history, reads only the problem and the plan and
// says what is wrong with it: steps that are false as stated, too big for one
// turn, or no help to the main goal; what is missing (a computation that would
// show the pattern, the known proof route); and the order. Its critique goes back
// to the assistant, which fixes the plan before starting. Once per new plan.

import type { ModelProvider, ReasoningEffort } from "../model/provider";
import type { Plan } from "./plan";

export const REFEREE_PROMPT = `You referee a plan for working on a mathematics problem with Lean 4 and Mathlib, before any work is done on it. You see only the problem and the plan. Be brief and concrete: at most eight bullet points, most important first, each naming the step it is about.

Check:
- Is each Lean step's claim true as stated? A false lemma wastes every attempt on it. Watch for missing hypotheses (n = 0, n = 1, division by zero in ℕ, natural-number subtraction).
- Is each step small enough to prove in one turn or one proof run? If not, say how to split it.
- Does each step move the main goal forward? Name steps that are easy but useless.
- What is missing: a computation that would reveal the pattern or the formula first (small cases in Python, a search for identities or witnesses), the known proof route from the literature, a weaker or special case to fall back on.
- Is the order right: what is known first, the statement frozen in Lean, easiest useful lemmas first, the main theorem last?
- Does it repeat an approach listed as already failed?

If the plan is sound, say so in one line. Reply with the bullet points only.`;

/** Whether a plan should be refereed now: it is new (nothing started), has Lean work, and has not been checked. */
export function needsReferee(plan: Plan): boolean {
  return !plan.refereedAt && plan.steps.length > 0 && plan.steps.some((s) => s.kind === "lean") && plan.steps.every((s) => s.status === "todo");
}

/** The problem and the plan as the referee reads them. */
export function refereeRequest(problem: string, plan: Plan): string {
  const steps = plan.steps.map((s) => `- ${s.id} [${s.kind}${s.via ? ` via ${s.via}` : ""}] ${s.title}${s.why ? ` (why: ${s.why})` : ""}`).join("\n");
  const dead = plan.deadEnds?.length ? `\n\nAlready tried and failed:\n${plan.deadEnds.map((d) => `- ${d.what}${d.why ? `: ${d.why}` : ""}`).join("\n")}` : "";
  return `Problem: ${problem}\nGoal: ${plan.goal || "(not set)"}\nOutlook: ${plan.outlook || "(not set)"}\n\nPlan:\n${steps}${dead}`;
}

/** The referee's critique of a plan: a separate call with no chat history. */
export async function refereePlan(o: { provider: ModelProvider; model: string; problem: string; plan: Plan; effort?: ReasoningEffort; signal?: AbortSignal }): Promise<string> {
  const r = await o.provider.chat({
    model: o.model,
    messages: [
      { role: "system", content: REFEREE_PROMPT },
      { role: "user", content: refereeRequest(o.problem, o.plan) },
    ],
    maxTokens: 6000,
    temperature: 0.2,
    reasoningEffort: o.effort ?? "medium",
    signal: o.signal,
  });
  return r.content.replace(/<think>[\s\S]*?<\/think>/g, "").trim().slice(0, 4000);
}

/** The Autopilot message that hands the critique back: fix the plan first, then start. */
export function refereeMessage(critique: string): string {
  return `A referee who sees only the problem and your plan checked it before any work starts:\n\n${critique}\n\nFix the plan with plan_update where the referee is right (split, reorder, add or drop steps, correct a false claim); where you disagree, say why in one sentence. Then start on the first step with your tools in this same turn.`;
}
