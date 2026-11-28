import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { assertOwner, projectFiles, pullFromCloud, sendToCloud } from "../core/handoff";

type Call = { method: string; path: string; body?: Record<string, unknown> };

/** A fake GitHub: answers by path, records every call. */
function fakeGitHub(login: string, extra: (c: Call) => unknown = () => undefined) {
  const calls: Call[] = [];
  const f = (async (url: string, init?: RequestInit) => {
    const path = url.replace("https://api.github.com", "");
    const c: Call = { method: init?.method ?? "GET", path, body: init?.body ? JSON.parse(String(init.body)) : undefined };
    calls.push(c);
    const json = (x: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(x), { status });
    if (path === "/user") return json({ login });
    if (path.endsWith("/git/ref/heads/main")) return json({ object: { sha: "base" } });
    if (path.endsWith("/git/commits/base")) return json({ tree: { sha: "basetree" } });
    if (path.endsWith("/git/blobs") && c.method === "POST") return json({ sha: `blob${calls.length}` });
    if (path.endsWith("/git/trees")) return json({ sha: "tree" });
    if (path.endsWith("/git/commits")) return json({ sha: "commit" });
    if (path.endsWith("/git/refs")) return json({ ref: "x" });
    if (path.endsWith("/dispatches")) return json(null, 204);
    const r = extra(c);
    if (r !== undefined) return json(r);
    return json({ message: "Not Found" }, 404);
  }) as unknown as typeof fetch;
  return { calls, f };
}

const project = () => {
  const dir = mkdtempSync(join(tmpdir(), "mack-handoff-"));
  writeFileSync(join(dir, "Euler.lean"), "theorem t : True := by sorry\n");
  mkdirSync(join(dir, ".mack"));
  writeFileSync(join(dir, ".mack", "plan.json"), JSON.stringify({ goal: "g", outlook: "", steps: [], updatedAt: 1 }));
  mkdirSync(join(dir, ".git"));
  writeFileSync(join(dir, ".git", "HEAD"), "ref: refs/heads/main\n");
  return dir;
};

describe("handing a problem to GitHub's machines", () => {
  it("is refused for anyone but the repo's owner", async () => {
    await expect(assertOwner("t", fakeGitHub("someone-else").f)).rejects.toThrow(/Only the owner of JorgeOchoaReyes\/Mack/);
    await expect(assertOwner("", fakeGitHub("JorgeOchoaReyes").f)).rejects.toThrow(/Connect your GitHub account/);
    await expect(assertOwner("t", fakeGitHub("jorgeochoareyes").f)).resolves.toBe("jorgeochoareyes");
  });

  it("sends the folder (not .git) and the chat as the problem's notebook, then starts an assistant session from that branch", async () => {
    const dir = project();
    expect((await projectFiles(dir)).map((x) => x.path).sort()).toEqual([".mack/plan.json", "Euler.lean"]);
    const gh = fakeGitHub("JorgeOchoaReyes");
    const session = { id: "s1", projectId: "p", title: "t", startedAt: 1, updatedAt: 1, messages: [{ role: "user" as const, content: "work on it", at: 1 }] };
    const r = await sendToCloud({ token: "t", folder: dir, slug: "odd-perfect-numbers", problem: { slug: "x", title: "Odd perfect numbers", goal: "Work towards it." }, session, settings: { provider: "cheaperinference", model: "deepseek-v4.1-flash", effort: "high", hours: 2, budget: 5 }, now: new Date("2026-11-28T22:30:00Z") }, gh.f);
    expect(r.branch).toBe("handoff/odd-perfect-numbers-20261128t2230");
    const tree = gh.calls.find((c) => c.path.endsWith("/git/trees"))!.body!.tree as { path: string }[];
    expect(tree.map((t) => t.path).sort()).toEqual([
      "research/odd-perfect-numbers/notebook/.mack/plan.json",
      "research/odd-perfect-numbers/notebook/.mack/session.json",
      "research/odd-perfect-numbers/notebook/Euler.lean",
      "research/odd-perfect-numbers/problem.json",
    ]);
    const dispatch = gh.calls.find((c) => c.path.endsWith("/actions/workflows/research-run.yml/dispatches"))!;
    expect(dispatch.body).toMatchObject({ ref: "main", inputs: { problem: "odd-perfect-numbers", mode: "assistant", provider: "cheaperinference", model: "custom", custom_model: "deepseek-v4.1-flash", effort: "high", hours: "2", budget: "5", from_branch: r.branch } });
  });

  it("starts nothing for someone else", async () => {
    const gh = fakeGitHub("someone-else");
    await expect(sendToCloud({ token: "t", folder: project(), slug: "p", problem: { slug: "p", title: "P", goal: "g" }, settings: { provider: "cheaperinference", model: "m", effort: "high", hours: 1, budget: 1 } }, gh.f)).rejects.toThrow(/Only the owner/);
    expect(gh.calls.some((c) => c.method === "POST")).toBe(false);
  });
});

describe("bringing results back", () => {
  it("writes the newest research pull request's notebook into the folder and returns its conversation", async () => {
    const dir = project();
    const b64 = (s: string) => Buffer.from(s).toString("base64");
    const blobs: Record<string, string> = { a: b64("theorem new_lemma : True := trivial\n"), b: b64(JSON.stringify({ goal: "g2", outlook: "", steps: [], updatedAt: 2 })), c: b64(JSON.stringify({ id: "cloud", messages: [{ role: "user", content: "hi", at: 1 }] })), d: b64("pwned") };
    const gh = fakeGitHub("JorgeOchoaReyes", (c) => {
      if (c.path.includes("/pulls?")) return [{ number: 7, html_url: "https://github.com/x/pull/7", head: { ref: "research/odd-123", sha: "headsha" }, updated_at: "" }];
      if (c.path.includes("/git/trees/headsha")) return { truncated: false, tree: [
        { path: "research/odd/notebook/New.lean", type: "blob", sha: "a", size: 10 },
        { path: "research/odd/notebook/.mack/plan.json", type: "blob", sha: "b", size: 10 },
        { path: "research/odd/notebook/.mack/session.json", type: "blob", sha: "c", size: 10 },
        { path: "research/odd/notebook/../../../escape.txt", type: "blob", sha: "d", size: 5 },
        { path: "research/other/notebook/X.lean", type: "blob", sha: "a", size: 10 },
      ] };
      const m = /\/git\/blobs\/(\w+)$/.exec(c.path);
      if (m) return { content: blobs[m[1]], encoding: "base64" };
      return undefined;
    });
    await expect(pullFromCloud({ token: "t", folder: dir, slug: "odd" }, gh.f)).rejects.toThrow(/leaves the project folder/);
    // Nothing was written before the bad path was caught.
    expect(existsSync(join(dir, "New.lean"))).toBe(false);
    // Without the escaping entry it brings everything in.
    const gh2 = fakeGitHub("JorgeOchoaReyes", (c) => {
      if (c.path.includes("/pulls?")) return [{ number: 7, html_url: "https://github.com/x/pull/7", head: { ref: "research/odd-123", sha: "headsha" }, updated_at: "" }];
      if (c.path.includes("/git/trees/headsha")) return { truncated: false, tree: [
        { path: "research/odd/notebook/New.lean", type: "blob", sha: "a", size: 10 },
        { path: "research/odd/notebook/.mack/plan.json", type: "blob", sha: "b", size: 10 },
        { path: "research/odd/notebook/.mack/session.json", type: "blob", sha: "c", size: 10 },
      ] };
      const m = /\/git\/blobs\/(\w+)$/.exec(c.path);
      if (m) return { content: blobs[m[1]], encoding: "base64" };
      return undefined;
    });
    const got = await pullFromCloud({ token: "t", folder: dir, slug: "odd" }, gh2.f);
    expect(got.from).toBe("pull request #7");
    expect(got.files.sort()).toEqual([".mack/plan.json", "New.lean"]);
    expect(readFileSync(join(dir, "New.lean"), "utf8")).toContain("new_lemma");
    expect(JSON.parse(readFileSync(join(dir, ".mack", "plan.json"), "utf8")).goal).toBe("g2");
    expect(existsSync(join(dir, ".mack", "session.json"))).toBe(false);
    expect(got.session?.messages).toHaveLength(1);
    expect(existsSync(join(dir, "Euler.lean"))).toBe(true);
  });
});
