import { describe, expect, it } from "vitest";
import { approversOf, ownershipVerdict, touchedProblems } from "../core/research-owners";

const v = (o: Partial<Parameters<typeof ownershipVerdict>[0]> & { author: string }) =>
  ownershipVerdict({ slugs: ["odd"], base: { odd: { by: "alice" } }, head: { odd: { by: "alice" } }, approvers: [], repoOwner: "JorgeOchoaReyes", ...o });

describe("who may change a research problem", () => {
  it("finds the problems a pull request touches", () => {
    expect(touchedProblems(["research/odd/notebook/A.lean", "research/odd/problem.json", "research/erdos/problem.json", "README.md", "research/README.md"])).toEqual(["erdos", "odd"]);
  });

  it("lets the owner change their own problem", () => {
    expect(v({ author: "alice" }).ok).toBe(true);
    expect(v({ author: "Alice" }).ok).toBe(true);
  });

  it("holds someone else's change until the owner approves it", () => {
    const waiting = v({ author: "bob" });
    expect(waiting.ok).toBe(false);
    expect(waiting.rows[0].verdict).toBe("waiting for @alice to approve this pull request");
    expect(v({ author: "bob", approvers: ["carol"] }).ok).toBe(false);
    expect(v({ author: "bob", approvers: ["alice"] }).ok).toBe(true);
    // The repo's owner can always approve.
    expect(v({ author: "bob", approvers: ["JorgeOchoaReyes"] }).ok).toBe(true);
  });

  it("never lets anyone but the owner take or remove a problem, even with approvals elsewhere", () => {
    expect(v({ author: "bob", head: { odd: { by: "bob" } }, approvers: ["carol"] }).rows[0].verdict).toBe("only @alice may change its owner (to @bob)");
    expect(v({ author: "bob", head: { odd: null } }).ok).toBe(false);
    expect(v({ author: "alice", head: { odd: { by: "bob" } } }).ok).toBe(true);
  });

  it("gives a problem with no owner to the repo's owner, whose (and the research workflow's) changes pass", () => {
    const legacy = { base: { odd: {} }, head: { odd: {} } };
    expect(v({ author: "bob", ...legacy }).rows[0].verdict).toBe("waiting for @JorgeOchoaReyes to approve this pull request");
    expect(v({ author: "JorgeOchoaReyes", ...legacy }).ok).toBe(true);
    expect(v({ author: "github-actions[bot]", ...legacy }).ok).toBe(true);
  });

  it("makes a new problem its author's", () => {
    expect(v({ author: "bob", base: { odd: null }, head: { odd: { by: "bob" } } }).ok).toBe(true);
    expect(v({ author: "bob", base: { odd: null }, head: { odd: { by: "alice" } } }).ok).toBe(false);
    expect(v({ author: "bob", base: { odd: null }, head: { odd: {} } }).rows[0].verdict).toMatch(/must name its owner/);
  });

  it("counts only each reviewer's latest approval", () => {
    expect(approversOf([{ user: { login: "alice" }, state: "APPROVED" }, { user: { login: "alice" }, state: "CHANGES_REQUESTED" }, { user: { login: "bob" }, state: "APPROVED" }, { user: { login: "bob" }, state: "COMMENTED" }])).toEqual(["bob"]);
  });
});
