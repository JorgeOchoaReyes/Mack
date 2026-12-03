import { describe, expect, it } from "vitest";
import { freshLiveness, nextLiveness, toolCallsIn, toolNamesIn, toolWords } from "../src/components/chat/LiveStatus";

describe("the live line", () => {
  it("counts what the model sends and keeps its thinking", () => {
    let l = freshLiveness(0);
    l = nextLiveness(l, { type: "thinking", text: "Let me see" }, 1000);
    l = nextLiveness(l, { type: "delta", text: "Hello" }, 2000);
    expect(l).toMatchObject({ outputAt: 2000, chars: 15, thinking: "Let me see", phase: { kind: "model" } });
  });

  it("follows tool calls until the last one finishes, then waits for the model again", () => {
    let l = freshLiveness(0);
    l = nextLiveness(l, { type: "assistant", content: "```tool\n{}\n```\n```tool\n{}\n```" }, 10);
    expect(l.phase).toMatchObject({ kind: "tools", left: 2, of: 2 });
    l = nextLiveness(l, { type: "tool" }, 20);
    expect(l.phase).toMatchObject({ kind: "tools", left: 1, of: 2 });
    l = nextLiveness(l, { type: "tool" }, 30);
    expect(l).toMatchObject({ phase: { kind: "model" }, stepAt: 30, chars: 0, thinking: "" });
  });

  it("finds tool calls in a reply", () => {
    expect(toolCallsIn("text ```tool\n{}\n``` more ```tool\n{}\n```")).toBe(2);
    expect(toolCallsIn("no calls")).toBe(0);
  });

  it("names the running tool in words", () => {
    const reply = 'I will run it.\n```tool\n{"name": "start_proof", "args": {"path": "A.lean"}}\n```\n```tool\n{"name":"check_lean","args":{}}\n```';
    expect(toolNamesIn(reply)).toEqual(["start_proof", "check_lean"]);
    expect(toolWords("start_proof")).toBe("Proof run");
    expect(toolWords("mystery")).toBe("Running a tool");
  });
});
