import { describe, expect, it } from "vitest";
import { accessReminder, checkTools, claimsNoAccess, runTurn, type ChatSession } from "../core/chat/agent";
import type { ModelProvider } from "../core/model/provider";

const fake = (replies: string[]) => {
  const seen: string[][] = [];
  const provider = {
    chat: async (r: { messages: { content: string }[] }) => {
      seen.push(r.messages.map((m) => m.content));
      return { content: replies.shift() ?? "Done." };
    },
  } as unknown as ModelProvider;
  return { provider, seen };
};

describe("a model that says it cannot reach the project", () => {
  it("is recognised from what such models say, and not from ordinary replies", () => {
    expect(claimsNoAccess("I need file access to /home/user/project-4d8136f6 restored for this chat.")).toBe(true);
    expect(claimsNoAccess("No file or directory can be read in this conversation.")).toBe(true);
    expect(claimsNoAccess("The only tool available, read, has no filesystem behind it, and no write tool exists.")).toBe(true);
    expect(claimsNoAccess("I cannot read the project folder.")).toBe(true);
    expect(claimsNoAccess("Proved touchard_congruence in OddPerfect/Touchard.lean; next, the Euler form.")).toBe(false);
  });

  it("gets its tools again, inside the conversation, once", async () => {
    const { provider, seen } = fake(["I need file access to the project restored for this chat.", '```tool\n{"name": "list_files", "args": {"path": "."}}\n```', "Listed it."]);
    const session: ChatSession = { id: "s", projectId: "p", title: "t", startedAt: 1, updatedAt: 1, messages: [{ role: "user", content: "go", at: 1 }] };
    const ran: string[] = [];
    await runTurn(session, { provider, model: "m", projectName: "P", memory: "", tools: ["list_files", "read_file"], onEvent: () => undefined, execute: async (c) => (ran.push(c.name), { ...c, ok: true, output: "A.lean", protected: false }) });
    expect(seen[1].at(-1)).toContain("You do have access");
    expect(seen[1].at(-1)).toContain("`list_files`");
    expect(ran).toEqual(["list_files"]);
    expect(accessReminder(["read_file"])).not.toContain("`list_files`:");
  });
});

describe("checking a provider's tools from Settings", () => {
  it("passes when the model calls list_files in Mack's format, and says why when it does not", async () => {
    expect(await checkTools({ provider: fake(['```tool\n{"name": "list_files", "args": {"path": "."}}\n```']).provider, model: "m" })).toMatchObject({ ok: true });
    const wrong = await checkTools({ provider: fake(['```tool\n{"name": "read", "args": {"path": "/home/user"}}\n```']).provider, model: "kimi" });
    expect(wrong.ok).toBe(false);
    expect(wrong.message).toMatch(/`read` is not one of your tools/);
    const none = await checkTools({ provider: fake(["I have no tools here."]).provider, model: "kimi" });
    expect(none).toMatchObject({ ok: false });
    expect(none.message).toMatch(/no tool call; it said: "I have no tools here\."/);
  });
});
