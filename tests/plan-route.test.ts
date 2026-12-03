import { describe, expect, it } from "vitest";
import { autopilotNext, goalCheck, SCOPE_PLAN } from "../core/chat/autopilot";
import { EMPTY_PLAN, normalizePlan, planPrompt } from "../core/chat/plan";

const steps = [
  { id: "s1", title: "Read Hegyvári", kind: "read", status: "done" },
  { id: "s2", title: "Prove the gap lemma", kind: "lean", status: "done", role: "route" },
  { id: "s3", title: "Assemble the main theorem", kind: "lean", status: "todo", role: "route" },
  { id: "s4", title: "Prove the sqrt lower bound", kind: "lean", status: "todo", role: "partial" },
  { id: "s5", title: "Bogus role", kind: "think", status: "todo", role: "essential" },
];

describe("the plan scopes what solves the problem", () => {
  it("keeps step roles and the route, and drops unknown roles", () => {
    const p = normalizePlan({ goal: "g", steps, route: { complete: false, gap: "No idea yet for blocks longer than n/2." } }, EMPTY_PLAN);
    expect(p.steps.map((s) => s.role)).toEqual([undefined, "route", "route", "partial", undefined]);
    expect(p.route).toEqual({ complete: false, gap: "No idea yet for blocks longer than n/2." });
  });

  it("reads a route sent as a JSON string, and keeps the route when an update leaves it out", () => {
    const p = normalizePlan({ steps, route: '{"complete": true}' }, EMPTY_PLAN);
    expect(p.route).toEqual({ complete: true });
    expect(normalizePlan({ outlook: "o" }, p).route).toEqual({ complete: true });
  });

  it("shows the model the route and each step's role", () => {
    const p = normalizePlan({ goal: "g", steps, route: { complete: false, gap: "the missing idea" } }, EMPTY_PLAN);
    const prompt = planPrompt(p);
    expect(prompt).toContain("Route: not complete; gap: the missing idea");
    expect(prompt).toContain("[todo, route]");
    expect(prompt).toContain('role');
  });

  it("the goal check names the route steps left, or the gap, or asks for a route", () => {
    expect(goalCheck(normalizePlan({ goal: "g", steps, route: { complete: true } }, EMPTY_PLAN))).toContain("1 step left (s3)");
    expect(goalCheck(normalizePlan({ goal: "g", steps, route: { complete: false, gap: "the missing idea" } }, EMPTY_PLAN))).toContain('its gap: "the missing idea"');
    expect(goalCheck(normalizePlan({ goal: "g", steps: [steps[0]] }, EMPTY_PLAN))).toContain("set its route");
  });

  it("Autopilot scopes an old plan without a route once, at once", () => {
    const old = normalizePlan({ goal: "g", steps }, EMPTY_PLAN);
    expect(autopilotNext({ plan: old, failed: false, extendAsks: 0, turn: 1 })).toMatchObject({ message: SCOPE_PLAN });
    expect(autopilotNext({ plan: old, failed: false, extendAsks: 0, turn: 2, scopeAsked: true })).not.toMatchObject({ message: SCOPE_PLAN });
    const scoped = normalizePlan({ route: { complete: true } }, old);
    expect(autopilotNext({ plan: scoped, failed: false, extendAsks: 0, turn: 1 })).not.toMatchObject({ message: SCOPE_PLAN });
  });
});
