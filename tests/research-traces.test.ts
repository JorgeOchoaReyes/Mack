import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { keepTrace, MAX_TRACE_BYTES, readTrace, tracesProblem } from "../core/research-traces";
import { researchChatPage, researchTracePage, type SharedResearch } from "../core/bench/site";
import { copyDraft } from "../core/share";

const line = (n: number, extra: Record<string, unknown> = {}) => JSON.stringify({ problem: "odd", n, outcome: n === 2 ? "solved" : "rejected", kind: "proof", ms: 1000, tokens: 10, thinking: "think", reply: "reply", candidate: "theorem x : True := trivial", lean: "ok", ...extra });

describe("research traces in the repo", () => {
  it("keeps a session's trace compressed beside its results and reads it back", () => {
    const dir = mkdtempSync(join(tmpdir(), "mack-trace-"));
    const file = join(dir, "scratch.jsonl");
    writeFileSync(file, `${line(1)}\n${line(2)}\n`);
    expect(keepTrace(dir, "s1", join(dir, "missing.jsonl"))).toBeUndefined();
    const rel = keepTrace(dir, "s1", file)!;
    expect(rel).toBe("traces/s1.jsonl.gz");
    expect(readTrace(join(dir, rel)).map((x) => x.outcome)).toEqual(["rejected", "solved"]);
    expect(readFileSync(join(dir, rel)).subarray(0, 2)).toEqual(Buffer.from([0x1f, 0x8b]));
  });

  it("lets CI refuse anything else in a traces folder", () => {
    expect(tracesProblem("d", ["s1.jsonl.gz"], () => 10)).toBe("");
    expect(tracesProblem("d", ["notes.txt"], () => 10)).toMatch(/only/);
    expect(tracesProblem("d", ["s1.jsonl.gz"], () => MAX_TRACE_BYTES + 1)).toMatch(/over/);
  });

  it("renders a session's trace and the assistant's conversation, keys masked", () => {
    const item: SharedResearch = {
      problem: { slug: "odd", title: "Odd perfect numbers", goal: "g" },
      progress: { lemmas: [], sessions: [{ id: "s1", at: "2026-11-29T00:00:00Z", method: "research", provider: "p", model: "m", attempts: 2, ms: 60000, usd: 0.1, outcome: "open", newLemmas: [], trace: "traces/s1.jsonl.gz" }] },
      conversation: [{ role: "user", content: "go" }, { role: "assistant", content: `key sk-ant-api03-${"a".repeat(90)}` }, { role: "tool", results: [{ name: "check_lean", ok: true, output: "fine" }] }],
    };
    const attempts = [JSON.parse(line(1)), JSON.parse(line(2, { thinking: "x".repeat(10_000) }))];
    const trace = researchTracePage(item, "s1", attempts, "https://github.com/o/r");
    expect(trace).toContain("Session s1: every attempt");
    expect(trace).toContain("more characters in the full trace");
    expect(trace).toContain("https://github.com/o/r/raw/main/research/odd/traces/s1.jsonl.gz");
    const chat = researchChatPage(item, "https://github.com/o/r");
    expect(chat).toContain("check_lean");
    expect(chat).not.toContain("a".repeat(90));
  });
});

describe("a shared chat's conversation", () => {
  it("is kept as valid JSON with its secrets masked", () => {
    const session = JSON.stringify({ id: "s", messages: [{ role: "user", content: `my key "sk-ant-api03-${"b".repeat(90)}"` }] });
    const d = copyDraft({ slug: "odd", title: "Odd", plan: { goal: "", outlook: "", steps: [], updatedAt: 1 }, folder: {}, chat: "# c", session, contributor: "me" });
    const kept = JSON.parse(String(d.files["notebook/.mack/session.json"]));
    expect(kept.messages[0].content).not.toContain("b".repeat(90));
  });
});
