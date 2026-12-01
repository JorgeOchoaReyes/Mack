import { describe, expect, it } from "vitest";
import { addDeadEnds, MAX_DEAD_ENDS, normalizePlan, planPrompt, readPlan, writePlan, type Plan } from "../core/chat/plan";
import { needsReferee, refereeMessage, refereePlan, refereeRequest } from "../core/chat/referee";
import type { ModelProvider } from "../core/model/provider";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base: Plan = { goal: "Erdős–Straus for every n", outlook: "", steps: [], updatedAt: 1 };

describe("the dead-end memory", () => {
  it("records what plan_update names and what goes stuck with a reason, and only grows", () => {
    let p = normalizePlan({ steps: [{ id: "s1", title: "Prove n ≡ 1 mod 24 by one identity", kind: "lean", status: "doing" }], deadEnds: [{ what: "omega on the full statement", why: "times out: the search space is too big" }] }, base);
    expect(p.deadEnds?.map((d) => d.what)).toEqual(["omega on the full statement"]);
    p = normalizePlan({ steps: [{ id: "s1", title: "Prove n ≡ 1 mod 24 by one identity", kind: "lean", status: "stuck", result: "no polynomial identity of degree ≤ 3 covers the class" }] }, p);
    expect(p.deadEnds?.map((d) => d.what)).toEqual(["omega on the full statement", "Prove n ≡ 1 mod 24 by one identity"]);
    // A later call without deadEnds does not erase them.
    p = normalizePlan({ goal: "new goal" }, p);
    expect(p.deadEnds).toHaveLength(2);
    expect(planPrompt(p)).toMatch(/Tried and failed[\s\S]*omega on the full statement: times out/);
  });

  it("keeps one entry per approach and at most a bounded number", () => {
    const many = Array.from({ length: MAX_DEAD_ENDS + 5 }, (_, i) => ({ what: `idea ${i}`, why: "no" }));
    expect(addDeadEnds(undefined, many)).toHaveLength(MAX_DEAD_ENDS);
    expect(addDeadEnds([{ what: "Idea A", why: "old", at: 1 }], [{ what: "idea a", why: "new" }])?.map((d) => d.why)).toEqual(["new"]);
  });

  it("survives being saved and read back, with the referee's mark", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mack-dead-"));
    await writePlan(dir, { ...base, deadEnds: [{ what: "x", why: "y", at: 5 }], refereedAt: 9 });
    expect(await readPlan(dir)).toMatchObject({ deadEnds: [{ what: "x", why: "y", at: 5 }], refereedAt: 9 });
  });
});

describe("the plan referee", () => {
  const plan: Plan = { ...base, steps: [{ id: "s1", title: "Prove even n", kind: "lean", status: "todo" }, { id: "s2", title: "Read Mordell", kind: "read", status: "todo" }], deadEnds: [{ what: "brute force", why: "too slow", at: 1 }] };

  it("checks each new plan with Lean work once, before anything starts", () => {
    expect(needsReferee(plan)).toBe(true);
    expect(needsReferee({ ...plan, refereedAt: 1 })).toBe(false);
    expect(needsReferee({ ...plan, steps: [{ ...plan.steps[0], status: "doing" }] })).toBe(false);
    expect(needsReferee({ ...plan, steps: [plan.steps[1]] })).toBe(false);
  });

  it("sees only the problem and the plan, and its critique goes back to be acted on", async () => {
    const seen: string[] = [];
    const provider = { chat: async (r: { messages: { content: string }[] }) => (seen.push(r.messages[1].content), { content: "<think>hm</think>- s1: false for n = 0; add 2 ≤ n." }) } as unknown as ModelProvider;
    const critique = await refereePlan({ provider, model: "m", problem: "Erdős–Straus", plan });
    expect(critique).toBe("- s1: false for n = 0; add 2 ≤ n.");
    expect(seen[0]).toBe(refereeRequest("Erdős–Straus", plan));
    expect(seen[0]).toMatch(/Already tried and failed:\n- brute force: too slow/);
    expect(refereeMessage(critique)).toMatch(/Fix the plan with plan_update[\s\S]*start on the first step/);
  });
});

describe("Autopilot's research rules", () => {
  it("computes first, goes wide, and records dead ends", async () => {
    const { AUTO_PROMPT } = await import("../core/chat/agent");
    expect(AUTO_PROMPT).toMatch(/Compute first, then prove/);
    expect(AUTO_PROMPT).toMatch(/#eval/);
    expect(AUTO_PROMPT).toMatch(/Go wide, not deep/);
    expect(AUTO_PROMPT).toMatch(/deadEnds/);
  });
});
