import { describe, expect, it } from "vitest";
import { copyDraft, linkDraft, notebookText } from "../core/share";
import type { Plan } from "../core/chat/plan";

const plan: Plan = { goal: "Necessary conditions for odd perfect numbers", outlook: "", steps: [], updatedAt: 1, proved: [{ file: "OddPerfect/Touchard.lean", proof: "OddPerfect/TouchardProof.lean", theorem: "touchard_congruence", how: "verify_lean", at: 1 }] as Plan["proved"] };

describe("sharing a chat's work on the Mack repo", () => {
  it("copies the folder's text files and the chat into a notebook, secrets masked", () => {
    const folder = notebookText([
      { path: "Euler.lean", content: Buffer.from("theorem t : True := trivial\n") },
      { path: "pic.png", content: Buffer.from([0x89, 0x50, 0x00, 0x01]) },
      { path: "notes.md", content: Buffer.from("key sk-ant-api03-" + "a".repeat(90)) },
    ]);
    expect(Object.keys(folder).sort()).toEqual(["Euler.lean", "notes.md"]);
    expect(folder["notes.md"]).not.toContain("a".repeat(90));
    const d = copyDraft({ slug: "odd-perfect", title: "Odd perfect numbers", plan, folder, chat: "# Chat", contributor: "someone" });
    expect(Object.keys(d.files).sort()).toEqual(["notebook/CHAT.md", "notebook/Euler.lean", "notebook/notes.md", "problem.json"]);
    expect(JSON.parse(d.files["problem.json"])).toEqual({ slug: "odd-perfect", title: "Odd perfect numbers", goal: plan.goal });
    expect(d.body).toContain("touchard_congruence");
  });

  it("links to the person's own repository with problem.json alone", () => {
    const d = linkDraft({ slug: "odd-perfect", title: "Odd perfect numbers", plan, repo: "someone/odd", url: "https://github.com/someone/odd", contributor: "someone" });
    expect(Object.keys(d.files)).toEqual(["problem.json"]);
    expect(JSON.parse(d.files["problem.json"]).link).toEqual({ repo: "someone/odd", url: "https://github.com/someone/odd", contributor: "someone" });
  });
});
