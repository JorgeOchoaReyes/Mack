import { afterEach, describe, expect, it, vi } from "vitest";
import { openCommunityPr } from "../core/github";

type Call = { method: string; path: string; body?: Record<string, unknown> };

/** A fake GitHub holding research/odd/ (owned by `by`) on main, seen by `login`. */
function fakeGitHub(login: string, by: string | undefined) {
  const calls: Call[] = [];
  const b64 = (s: string) => Buffer.from(s).toString("base64");
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const path = url.replace("https://api.github.com", "");
    const c: Call = { method: init?.method ?? "GET", path, body: init?.body ? JSON.parse(String(init.body)) : undefined };
    calls.push(c);
    const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status });
    if (path === "/user") return json({ login });
    if (path === "/repos/JorgeOchoaReyes/Mack") return json({ default_branch: "main" });
    if (path.includes("/forks")) return json({ name: "Mack", owner: { login } });
    if (path.includes("/merge-upstream")) return json({});
    if (path.endsWith("/git/ref/heads/main")) return json({ object: { sha: "base" } });
    if (path.startsWith("/repos/JorgeOchoaReyes/Mack/contents/research?")) return json([{ name: "odd", type: "dir" }]);
    if (path.includes("/contents/research/odd/problem.json")) return json({ content: b64(JSON.stringify({ slug: "odd", title: "Odd", goal: "g", ...(by ? { by } : {}) })) });
    if (path.endsWith("/git/commits/base")) return json({ tree: { sha: "basetree" } });
    if (path.includes("/git/trees/base?recursive=1"))
      return json({ tree: [{ path: "research/odd/problem.json", type: "blob" }, { path: "research/odd/notebook/Old.lean", type: "blob" }, { path: "research/odd/notebook/Keep.lean", type: "blob" }, { path: "research/odd/traces/s1.jsonl.gz", type: "blob" }] });
    if (path.endsWith("/git/blobs")) return json({ sha: `blob${calls.length}` });
    if (path.endsWith("/git/trees")) return json({ sha: "tree" });
    if (path.endsWith("/git/commits")) return json({ sha: "commit" });
    if (path.endsWith("/git/refs")) return json({ ref: "x" });
    if (path.endsWith("/pulls")) return json({ html_url: "https://github.com/JorgeOchoaReyes/Mack/pull/1" });
    return json({ message: "Not Found" }, 404);
  });
  return calls;
}
afterEach(() => vi.unstubAllGlobals());

const update = {
  slug: "odd",
  ownerFile: "problem.json",
  prune: "notebook/",
  canUpdate: (f: string | undefined, login: string) => {
    const by = f ? (JSON.parse(f) as { by?: string }).by : undefined;
    return by ? by === login : login === "JorgeOchoaReyes";
  },
};
const make = (slug: string, _login: string, updating: boolean) => ({ files: { "problem.json": "{}", "notebook/Keep.lean": "x", "notebook/New.lean": "y" }, title: updating ? `update ${slug}` : `new ${slug}`, body: "b" });

describe("sharing a problem again", () => {
  it("updates its own folder in a new pull request, removing from the notebook what the folder no longer has", async () => {
    const calls = fakeGitHub("alice", "alice");
    const r = await openCommunityPr("t", { owner: "JorgeOchoaReyes", repo: "Mack", dir: "research" }, "odd", make, "research-share", update);
    expect(r).toMatchObject({ slug: "odd", updated: true });
    const tree = calls.find((c) => c.path.endsWith("/git/trees") && c.method === "POST")!.body!.tree as { path: string; sha: string | null }[];
    expect(tree.filter((t) => t.sha === null).map((t) => t.path)).toEqual(["research/odd/notebook/Old.lean"]);
    expect(tree.map((t) => t.path)).not.toContain("research/odd/traces/s1.jsonl.gz");
    expect(calls.find((c) => c.path.endsWith("/pulls"))!.body!.title).toBe("update odd");
  });

  it("gives someone else's problem a new folder instead, and lets the repo's owner update one that names no one", async () => {
    fakeGitHub("bob", "alice");
    expect(await openCommunityPr("t", { owner: "JorgeOchoaReyes", repo: "Mack", dir: "research" }, "odd", make, "research-share", update)).toMatchObject({ slug: "odd-2", updated: false });
    fakeGitHub("JorgeOchoaReyes", undefined);
    expect(await openCommunityPr("t", { owner: "JorgeOchoaReyes", repo: "Mack", dir: "research" }, "odd", make, "research-share", update)).toMatchObject({ slug: "odd", updated: true });
  });
});
