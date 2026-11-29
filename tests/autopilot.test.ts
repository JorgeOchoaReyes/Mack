import { describe, expect, it } from "vitest";
import { autopilotNext, EXTEND_PLAN, FAILED_TURN, lastAssistantText, MAKE_PLAN, MAX_EXTEND_ASKS, namedNextWork } from "../core/chat/autopilot";
import type { Plan, PlanStep } from "../core/chat/plan";

const step = (id: string, status: PlanStep["status"]): PlanStep => ({ id, title: `step ${id}`, kind: "lean", status });
const plan = (...steps: PlanStep[]): Plan => ({ goal: "g", outlook: "", steps, updatedAt: 1 });
const REPLY = "The structural skeleton is proved. The next piece of real content, and the natural follow-up: ω(N) ≥ 3. Combined with the prime-power exclusion that gives three primes.";

describe("Autopilot between turns", () => {
  it("makes a plan, then works through its open steps", () => {
    expect(autopilotNext({ plan: plan(), failed: false, extendAsks: 0 })).toEqual({ message: MAKE_PLAN, extendAsks: 0 });
    const r = autopilotNext({ plan: plan(step("1", "done"), step("2", "todo")), failed: false, extendAsks: 1 });
    expect(r).toMatchObject({ extendAsks: 0 });
    expect("message" in r && r.message).toContain("2: step 2");
    expect(autopilotNext({ plan: plan(step("1", "todo")), failed: true, extendAsks: 1 })).toEqual({ message: FAILED_TURN, extendAsks: 1 });
  });

  it("does not stop at a finished plan: it asks for the next goal, then again with the work the model itself named", () => {
    const done = plan(step("1", "done"), step("2", "stuck"));
    const first = autopilotNext({ plan: done, failed: false, extendAsks: 0, lastReply: REPLY });
    expect(first).toEqual({ message: EXTEND_PLAN, extendAsks: 1 });
    expect(EXTEND_PLAN).toMatch(/not the work/);
    const second = autopilotNext({ plan: done, failed: false, extendAsks: 1, lastReply: REPLY });
    expect(second).toMatchObject({ extendAsks: 2 });
    expect("message" in second && second.message).toContain("ω(N) ≥ 3");
    expect(autopilotNext({ plan: done, failed: false, extendAsks: MAX_EXTEND_ASKS, lastReply: REPLY })).toHaveProperty("stop");
  });

  it("finds the further work a reply names, outside code blocks", () => {
    expect(namedNextWork(REPLY)).toMatch(/^The next piece of real content.*ω\(N\) ≥ 3\.$/);
    expect(namedNextWork("All proved.\n```lean\n-- next\n```")).toBeUndefined();
    expect(lastAssistantText([{ role: "assistant", content: "a" }, { role: "user", content: "b" }, { role: "assistant", content: " " }])).toBe("a");
  });
});

describe("Stop", () => {
  it("ends a running tool call at once instead of waiting for it", async () => {
    const { untilStopped } = await import("../core/chat/agent");
    const ctl = new AbortController();
    const never = new Promise<never>(() => undefined);
    const call = { name: "start_proof", args: { file: "A.lean" } };
    const r = untilStopped(never, call, ctl.signal);
    ctl.abort();
    expect(await r).toMatchObject({ name: "start_proof", ok: false, output: expect.stringMatching(/Stopped/) });
    const done = { ...call, ok: true, output: "fine", protected: false };
    expect(await untilStopped(Promise.resolve(done), call, new AbortController().signal)).toBe(done);
  });
});
