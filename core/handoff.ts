// Handing a problem between this computer and GitHub's machines, both ways.
//
// To the cloud: the project folder (its Lean files, notes and plan) and the chat
// so far go on a `handoff/<slug>-<time>` branch of the Mack repo as
// research/<slug>/notebook/, and the Research run workflow starts in assistant
// mode from it. The session works, saves after every turn, and opens a pull
// request with its notebook.
//
// Back here: the newest research pull request for the problem (or main, once it
// is merged) is read, and its notebook is written into the project folder; its
// conversation comes back as a new chat.
//
// Only the repo's owner may do either: the token's account is checked here, and
// the workflow refuses to run for anyone else.

import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative, sep } from "node:path";
import type { ChatSession } from "./chat/agent";
import { confine } from "./chat/tools";
import { NOTEBOOK, RESEARCH_DIR, type ResearchProblem } from "./research-store";

export const HANDOFF = { owner: "JorgeOchoaReyes", repo: "Mack", workflow: "research-run.yml" } as const;
/** Where the notebook keeps the conversation it continues from (scripts/run-research-agent.ts). */
export const SESSION_FILE = ".mack/session.json";

/** What is never sent: version control, build output, dependencies, and anything too large for a notebook. */
const SKIP_DIRS = new Set([".git", ".lake", "node_modules", "lake-packages", "build", ".venv", "__pycache__", "dist"]);
export const MAX_FILE = 2 * 1024 * 1024;
export const MAX_TOTAL = 25 * 1024 * 1024;

type Fetcher = typeof fetch;

async function gh<T>(token: string, method: string, path: string, body?: unknown, f: Fetcher = fetch): Promise<T> {
  const res = await f(`https://api.github.com${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "Mack", ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(`GitHub returned ${res.status}${j.message ? `: ${j.message}` : ""}`);
  }
  // Starting a workflow answers 204 with no body.
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** Throws unless the token belongs to the repo's owner: only they may hand work to and from its machines. */
export async function assertOwner(token: string, f: Fetcher = fetch): Promise<string> {
  if (!token) throw new Error("Connect your GitHub account in Settings first.");
  const login = (await gh<{ login: string }>(token, "GET", "/user", undefined, f)).login;
  if (login.toLowerCase() !== HANDOFF.owner.toLowerCase()) throw new Error(`Only the owner of ${HANDOFF.owner}/${HANDOFF.repo} can hand work to GitHub's machines; this GitHub account is ${login}.`);
  return login;
}

/** The project's files to send, relative to its folder, skipping what is never sent. */
export async function projectFiles(folder: string): Promise<{ path: string; content: Buffer }[]> {
  const out: { path: string; content: Buffer }[] = [];
  let total = 0;
  const walk = async (dir: string): Promise<void> => {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      if (e.isSymbolicLink()) continue;
      const full = join(dir, e.name);
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) await walk(full);
        continue;
      }
      const rel = relative(folder, full).split(sep).join("/");
      // The cloud's own conversation file is written from the chat, not copied from a stale one.
      if (rel === SESSION_FILE) continue;
      const size = (await stat(full)).size;
      if (size > MAX_FILE) continue;
      total += size;
      if (total > MAX_TOTAL) throw new Error(`The project folder is over ${MAX_TOTAL / 1024 / 1024} MB; move large files out of it before handing it to GitHub.`);
      out.push({ path: rel, content: await readFile(full) });
    }
  };
  await walk(folder);
  return out;
}

export type HandoffSettings = { provider: "cheaperinference" | "openrouter" | "fireworks" | "gemini"; model: string; effort: "low" | "medium" | "high"; hours: number; budget: number; parallel?: number };

/**
 * Send the project to GitHub and start a research session on it. Returns the branch it went on and the page that
 * lists the workflow's runs.
 */
export async function sendToCloud(
  o: { token: string; folder: string; slug: string; problem: ResearchProblem; session?: ChatSession; settings: HandoffSettings; now?: Date },
  f: Fetcher = fetch,
): Promise<{ branch: string; runs: string }> {
  await assertOwner(o.token, f);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(o.slug)) throw new Error(`"${o.slug}" is not a problem folder name`);
  if (!(o.settings.hours > 0 && o.settings.hours <= 5.5)) throw new Error("Hours must be more than 0 and at most 5.5.");
  const repo = `/repos/${HANDOFF.owner}/${HANDOFF.repo}`;
  const base = await gh<{ object: { sha: string } }>(o.token, "GET", `${repo}/git/ref/heads/main`, undefined, f);
  const commit = await gh<{ tree: { sha: string } }>(o.token, "GET", `${repo}/git/commits/${base.object.sha}`, undefined, f);
  const root = `${RESEARCH_DIR}/${o.slug}`;
  const files: { path: string; content: Buffer }[] = [
    { path: `${root}/problem.json`, content: Buffer.from(`${JSON.stringify({ ...o.problem, slug: o.slug }, null, 2)}\n`) },
    ...(await projectFiles(o.folder)).map((x) => ({ path: `${root}/${NOTEBOOK}/${x.path}`, content: x.content })),
    ...(o.session ? [{ path: `${root}/${NOTEBOOK}/${SESSION_FILE}`, content: Buffer.from(JSON.stringify({ ...o.session, id: "cloud", auto: true })) }] : []),
  ];
  const tree = [];
  for (const x of files) {
    const blob = await gh<{ sha: string }>(o.token, "POST", `${repo}/git/blobs`, { content: x.content.toString("base64"), encoding: "base64" }, f);
    tree.push({ path: x.path, mode: "100644", type: "blob", sha: blob.sha });
  }
  const newTree = await gh<{ sha: string }>(o.token, "POST", `${repo}/git/trees`, { base_tree: commit.tree.sha, tree }, f);
  const made = await gh<{ sha: string }>(o.token, "POST", `${repo}/git/commits`, { message: `Hand off ${o.problem.title} to a research session`, tree: newTree.sha, parents: [base.object.sha] }, f);
  const stamp = (o.now ?? new Date()).toISOString().replace(/[-:]/g, "").slice(0, 13).toLowerCase();
  const branch = `handoff/${o.slug}-${stamp}`;
  await gh(o.token, "POST", `${repo}/git/refs`, { ref: `refs/heads/${branch}`, sha: made.sha }, f);
  const s = o.settings;
  await gh(
    o.token,
    "POST",
    `${repo}/actions/workflows/${HANDOFF.workflow}/dispatches`,
    {
      ref: "main",
      inputs: { problem: o.slug, mode: "assistant", provider: s.provider, model: "custom", custom_model: s.model, effort: s.effort, hours: String(s.hours), budget: String(s.budget), parallel: String(s.parallel ?? 4), from_branch: branch },
    },
    f,
  );
  return { branch, runs: `https://github.com/${HANDOFF.owner}/${HANDOFF.repo}/actions/workflows/${HANDOFF.workflow}` };
}

/** Where the newest results for a problem are: its newest open research pull request, else main. */
export async function latestSource(token: string, slug: string, f: Fetcher = fetch): Promise<{ ref: string; label: string; url?: string }> {
  const repo = `/repos/${HANDOFF.owner}/${HANDOFF.repo}`;
  const pulls = await gh<{ number: number; html_url: string; head: { ref: string; sha: string }; updated_at: string }[]>(token, "GET", `${repo}/pulls?state=open&per_page=100&sort=updated&direction=desc`, undefined, f);
  // A cloud session's pull request (research/<slug>-<run>), or work shared from Mack (research-share/<slug>-<time>).
  const mine = pulls.filter((p) => p.head.ref.startsWith(`research/${slug}-`) || p.head.ref.startsWith(`research-share/${slug}-`));
  if (mine.length) return { ref: mine[0].head.sha, label: `pull request #${mine[0].number}`, url: mine[0].html_url };
  return { ref: "main", label: "main" };
}

/**
 * Bring the cloud's notebook for a problem into the project folder: every file it has is written (a local file of
 * the same name is replaced; files only here are kept). Returns what came, and the cloud's conversation when it has one.
 */
export async function pullFromCloud(o: { token: string; folder: string; slug: string }, f: Fetcher = fetch): Promise<{ from: string; url?: string; files: string[]; session?: ChatSession }> {
  await assertOwner(o.token, f);
  const src = await latestSource(o.token, o.slug, f);
  const got = await pullNotebook({ token: o.token, repo: `${HANDOFF.owner}/${HANDOFF.repo}`, ref: src.ref, slug: o.slug, folder: o.folder, label: src.label }, f);
  return { from: src.label, ...(src.url ? { url: src.url } : {}), ...got };
}

/** research/<slug>/notebook/ at one commit of a repository, written into a folder; its conversation is returned, not written. */
export async function pullNotebook(o: { token: string; repo: string; ref: string; slug: string; folder: string; label: string }, f: Fetcher = fetch): Promise<{ files: string[]; session?: ChatSession }> {
  const repo = `/repos/${o.repo}`;
  const prefix = `${RESEARCH_DIR}/${o.slug}/${NOTEBOOK}/`;
  const tree = await gh<{ tree: { path: string; type: string; sha: string; size?: number }[]; truncated: boolean }>(o.token, "GET", `${repo}/git/trees/${encodeURIComponent(o.ref)}?recursive=1`, undefined, f);
  const wanted = tree.tree.filter((t) => t.type === "blob" && t.path.startsWith(prefix) && (t.size ?? 0) <= MAX_FILE);
  if (!wanted.length) throw new Error(`No research notebook for ${o.slug} on ${o.label} yet: run a session first.`);
  // Every path must stay inside the project folder, whatever the tree says: all are checked before anything is written.
  const targets = new Map<string, string>();
  for (const t of wanted) {
    const rel = t.path.slice(prefix.length);
    if (rel !== SESSION_FILE) targets.set(t.sha + rel, await confine(o.folder, rel));
  }
  const files: string[] = [];
  let session: ChatSession | undefined;
  for (const t of wanted) {
    const rel = t.path.slice(prefix.length);
    const blob = await gh<{ content: string; encoding: string }>(o.token, "GET", `${repo}/git/blobs/${t.sha}`, undefined, f);
    const content = Buffer.from(blob.content, blob.encoding === "base64" ? "base64" : "utf8");
    if (rel === SESSION_FILE) {
      session = JSON.parse(content.toString("utf8")) as ChatSession;
      continue;
    }
    const target = targets.get(t.sha + rel)!;
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, content);
    files.push(rel);
  }
  return { files, ...(session ? { session } : {}) };
}

/** A pull request number from what a person pastes: a URL of a pull request on the Mack repo, `#123` or `123`. */
export function prNumber(text: string): number | undefined {
  const t = text.trim();
  const url = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)/i.exec(t);
  if (url) return url[1].toLowerCase() === HANDOFF.owner.toLowerCase() && url[2].toLowerCase() === HANDOFF.repo.toLowerCase() ? Number(url[3]) : undefined;
  const n = /^#?(\d+)$/.exec(t);
  return n ? Number(n[1]) : undefined;
}

/**
 * What an open (or merged) pull request on the Mack repo holds for one research problem: the problem folder it
 * changes, its problem.json, and the commit to read it at (the head of the pull request, on whichever fork it is).
 */
export async function researchPr(token: string, number: number, f: Fetcher = fetch): Promise<{ slug: string; problem: ResearchProblem; repo: string; ref: string; url: string; state: string }> {
  const repo = `/repos/${HANDOFF.owner}/${HANDOFF.repo}`;
  const pr = await gh<{ html_url: string; state: string; merged_at: string | null; head: { sha: string; repo: { full_name: string } | null } }>(token, "GET", `${repo}/pulls/${number}`, undefined, f);
  const changed = await gh<{ filename: string }[]>(token, "GET", `${repo}/pulls/${number}/files?per_page=100`, undefined, f);
  const slugs = [...new Set(changed.map((c) => /^research\/([a-z0-9][a-z0-9-]*)\//.exec(c.filename)?.[1]).filter((x): x is string => !!x))];
  if (!slugs.length) throw new Error(`Pull request #${number} changes no research problem (research/<problem>/).`);
  if (slugs.length > 1) throw new Error(`Pull request #${number} changes several research problems (${slugs.join(", ")}); Mack opens one at a time.`);
  // A merged pull request's branch may be gone: read its merge on main instead.
  const merged = !!pr.merged_at;
  const from = merged || !pr.head.repo ? `${HANDOFF.owner}/${HANDOFF.repo}` : pr.head.repo.full_name;
  const ref = merged ? "main" : pr.head.sha;
  const file = await gh<{ content: string }>(token, "GET", `/repos/${from}/contents/${RESEARCH_DIR}/${slugs[0]}/problem.json?ref=${encodeURIComponent(ref)}`, undefined, f);
  const problem = JSON.parse(Buffer.from(file.content, "base64").toString("utf8")) as ResearchProblem;
  return { slug: slugs[0], problem, repo: from, ref, url: pr.html_url, state: merged ? "merged" : pr.state };
}
