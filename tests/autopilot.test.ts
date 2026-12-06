import { describe, expect, it } from "vitest";
import { autopilotNext, EXTEND_PLAN, FAILED_TURN, lastAssistantText, MAKE_PLAN, MAX_EXTEND_ASKS, namedNextWork } from "../core/chat/autopilot";
import type { Plan, PlanStep } from "../core/chat/plan";

const step = (id: string, status: PlanStep["status"]): PlanStep => ({ id, title: `step ${id}`, kind: "lean", status });
const plan = (...steps: PlanStep[]): Plan => ({ goal: "g", outlook: "", steps, updatedAt: 1 });
const REPLY = "The structural skeleton is proved. The next piece of real content, and the natural follow-up: ω(N) ≥ 3. Combined with the prime-power exclusion that gives three primes.";

describe("Autopilot between turns", () => {
  it("makes a plan, then works through its open steps", () => {
    expect(autopilotNext({ scopeAsked: true, plan: plan(), failed: false, extendAsks: 0 })).toEqual({ message: MAKE_PLAN, extendAsks: 0 });
    const r = autopilotNext({ scopeAsked: true, plan: plan(step("1", "done"), step("2", "todo")), failed: false, extendAsks: 1 });
    expect(r).toMatchObject({ extendAsks: 0 });
    expect("message" in r && r.message).toContain("2: step 2");
    expect(autopilotNext({ scopeAsked: true, plan: plan(step("1", "todo")), failed: true, extendAsks: 1 })).toEqual({ message: FAILED_TURN, extendAsks: 1 });
  });

  it("does not stop at a finished plan: it asks for the next goal, then again with the work the model itself named", () => {
    const done = plan(step("1", "done"), step("2", "stuck"));
    const first = autopilotNext({ scopeAsked: true, plan: done, failed: false, extendAsks: 0, lastReply: REPLY });
    expect(first).toEqual({ message: EXTEND_PLAN, extendAsks: 1 });
    expect(EXTEND_PLAN).toMatch(/not the work/);
    const second = autopilotNext({ scopeAsked: true, plan: done, failed: false, extendAsks: 1, lastReply: REPLY });
    expect(second).toMatchObject({ extendAsks: 2 });
    expect("message" in second && second.message).toContain("ω(N) ≥ 3");
    expect(autopilotNext({ scopeAsked: true, plan: done, failed: false, extendAsks: MAX_EXTEND_ASKS, lastReply: REPLY })).toHaveProperty("stop");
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

describe("Autopilot turns that do nothing", () => {
  it("corrects a turn with no tool call once, then stops instead of paying for more", async () => {
    const { IDLE_TURN, MAX_IDLE_TURNS, idleAutopilotTurn } = await import("../core/chat/autopilot");
    const open = plan(step("s9", "todo"));
    expect(autopilotNext({ scopeAsked: true, plan: open, failed: false, extendAsks: 0, idle: 1 })).toEqual({ message: IDLE_TURN, extendAsks: 0 });
    expect(IDLE_TURN).toMatch(/list_files/);
    expect(autopilotNext({ scopeAsked: true, plan: open, failed: false, extendAsks: 0, idle: MAX_IDLE_TURNS })).toHaveProperty("stop");
    expect(autopilotNext({ scopeAsked: true, plan: open, failed: false, extendAsks: 0, idle: 0 })).toMatchObject({ extendAsks: 0 });
    const said = { role: "assistant", content: "I need file access restored." };
    expect(idleAutopilotTurn([{ role: "user", source: "auto" }, said])).toBe(true);
    expect(idleAutopilotTurn([{ role: "user", source: "auto" }, said, { role: "tool" }, said])).toBe(false);
    expect(idleAutopilotTurn([{ role: "user", source: "person" }, said])).toBe(false);
    expect(idleAutopilotTurn([{ role: "user", source: "auto" }, said, { role: "user", source: "mack" }, said])).toBe(true);
  });

  it("answers a call to a tool that does not exist with the tools that do", async () => {
    const { parseToolCalls } = await import("../core/chat/tools");
    const r = parseToolCalls('```tool\n{"name": "read", "args": {"path": "/home/user/x"}}\n```', ["list_files", "read_file"]);
    expect(r.errors[0]).toMatch(/`read` is not one of your tools.*list_files, read_file/);
  });
});

describe("Autopilot tries first and splits only what fails", () => {
  it("tells the model to attempt a statement directly, and to sketch and split only on failure", async () => {
    const { AUTO_PROMPT } = await import("../core/chat/agent");
    expect(AUTO_PROMPT).toMatch(/Try first, split only what fails/);
    expect(AUTO_PROMPT).toMatch(/fails twice is too big or false/);
    expect(AUTO_PROMPT).toMatch(/compiles with only those \\`sorry\\`s|compiles with only those `sorry`s/);
    expect(MAKE_PLAN).toMatch(/direct attempt on it with start_proof "decompose"/);
    expect(EXTEND_PLAN).toMatch(/attempt it directly first/);
    const r = autopilotNext({ scopeAsked: true, plan: plan(step("1", "todo")), failed: false, extendAsks: 0 });
    expect("message" in r && r.message).toMatch(/attempt it directly with start_proof "decompose" first/);
  });
});

describe("Autopilot's plan", () => {
  it("follows a recipe, and a fresh plan without a Lean step is sent back once", async () => {
    const { AUTO_PROMPT } = await import("../core/chat/agent");
    const { REWORK_PLAN } = await import("../core/chat/autopilot");
    expect(AUTO_PROMPT).toMatch(/# Making the plan[\s\S]*Direct attempt[\s\S]*Sketch from what failed[\s\S]*Screen the steps[\s\S]*Assembly[\s\S]*Partial results/);
    expect(MAKE_PLAN).toMatch(/Making the plan/);
    const words = (status: PlanStep["status"]): PlanStep => ({ id: "1", title: "read", kind: "read", status });
    expect(autopilotNext({ scopeAsked: true, plan: plan(words("todo")), failed: false, extendAsks: 0 })).toEqual({ message: REWORK_PLAN, extendAsks: 0 });
    // Once work on it started, the plan is left to the model.
    const going = autopilotNext({ scopeAsked: true, plan: plan(words("done"), words("todo")), failed: false, extendAsks: 0 });
    expect("message" in going && going.message).toMatch(/^Continue with the plan/);
  });
});

describe("Autopilot keeps the main goal in view", () => {
  it("names the goal every turn, and every few turns asks to attempt it or name what blocks it", async () => {
    const { GOAL_EVERY, goalCheck } = await import("../core/chat/autopilot");
    const p: Plan = { goal: "Prove the Erdős–Straus conjecture for every n", outlook: "", steps: [step("s1", "done"), step("s2", "todo")], updatedAt: 1, proved: [{ file: "A.lean", theorem: "erdosStraus_mod24", how: "verify_lean", at: 1 }] as Plan["proved"] };
    const normal = autopilotNext({ scopeAsked: true, plan: p, failed: false, extendAsks: 0, turn: 1 });
    expect("message" in normal && normal.message).toContain('toward the main goal ("Prove the Erdős–Straus conjecture for every n")');
    expect("message" in normal && normal.message).toContain("how it moves the main goal forward");
    const check = autopilotNext({ scopeAsked: true, plan: p, failed: false, extendAsks: 0, turn: GOAL_EVERY });
    expect(check).toEqual({ message: goalCheck(p), extendAsks: 0 });
    expect(goalCheck(p)).toMatch(/erdosStraus_mod24[\s\S]*attempt the main theorem[\s\S]*missing piece/);
    // Not instead of an error, a missing plan or an idle correction.
    expect(autopilotNext({ scopeAsked: true, plan: p, failed: true, extendAsks: 0, turn: GOAL_EVERY })).toMatchObject({ message: FAILED_TURN });
    const { AUTO_PROMPT } = await import("../core/chat/agent");
    expect(AUTO_PROMPT).toMatch(/Keep the main goal in view/);
  });
});

describe("the main goal in Autopilot's messages", () => {
  it("keeps a goal whole up to GOAL_CHARS, and cuts a longer one at a word with an ellipsis", async () => {
    const { autopilotNext, GOAL_CHARS } = await import("../core/chat/autopilot");
    const step = { id: "s1", title: "first", kind: "lean" as const, status: "todo" as const };
    const say = (goal: string) => {
      const r = autopilotNext({ scopeAsked: true, plan: { goal, outlook: "", steps: [step], updatedAt: 1 }, failed: false, extendAsks: 0, turn: 1 });
      return "message" in r ? r.message : "";
    };
    const mid = `Prove Friedland's conjecture on the generic rank of complex 3-tensors in the critical range, building verified lemmas first. ${"More detail. ".repeat(20)}`.trim();
    expect(mid.length).toBeGreaterThan(300);
    expect(say(mid)).toContain(mid);
    const long = `${"word ".repeat(200)}end`;
    const m = /main goal \("([^"]*)"\)/.exec(say(long))![1];
    expect(m.endsWith("word…")).toBe(true);
    expect(m.length).toBeLessThanOrEqual(GOAL_CHARS + 1);
  });
});
