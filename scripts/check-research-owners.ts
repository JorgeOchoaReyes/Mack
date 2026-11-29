// CI: may this pull request change the research problems it touches? Each problem
// belongs to the account that shared it (core/research-owners.ts); a change to
// someone else's problem passes once its owner approves the pull request. Runs on
// every pull request and review (.github/workflows/research-owners.yml); writes a
// table to $GITHUB_STEP_SUMMARY and exits 1 while something is not allowed yet.

import { appendFileSync, readFileSync } from "node:fs";
import { approversOf, ownershipVerdict, touchedProblems } from "../core/research-owners";

const repo = process.env.GITHUB_REPOSITORY ?? "";
const token = process.env.GITHUB_TOKEN ?? "";
const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH ?? "", "utf8")) as {
  pull_request: { number: number; user: { login: string }; base: { sha: string }; head: { sha: string; repo?: { full_name?: string } | null } };
};
const pr = event.pull_request;

async function gh<T>(path: string): Promise<T | null> {
  const res = await fetch(`https://api.github.com${path}`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "Mack CI" } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub returned ${res.status} for ${path}`);
  return (await res.json()) as T;
}

/** problem.json's owner at a commit: null when the problem's folder is not there. */
async function problemAt(slug: string, ref: string, from = repo): Promise<{ by?: string } | null> {
  const folder = await gh<unknown[]>(`/repos/${from}/contents/research/${encodeURIComponent(slug)}?ref=${ref}`);
  if (!folder) return null;
  const file = await gh<{ content: string }>(`/repos/${from}/contents/research/${encodeURIComponent(slug)}/problem.json?ref=${ref}`);
  if (!file) return {};
  try {
    const by = (JSON.parse(Buffer.from(file.content, "base64").toString("utf8")) as { by?: unknown }).by;
    return typeof by === "string" ? { by } : {};
  } catch {
    return {};
  }
}

void (async () => {
  const paths: string[] = [];
  for (let page = 1; ; page++) {
    const files = (await gh<{ filename: string; previous_filename?: string }[]>(`/repos/${repo}/pulls/${pr.number}/files?per_page=100&page=${page}`)) ?? [];
    for (const f of files) paths.push(f.filename, ...(f.previous_filename ? [f.previous_filename] : []));
    if (files.length < 100) break;
  }
  const slugs = touchedProblems(paths);
  if (!slugs.length) {
    console.log("No research problem is touched.");
    return;
  }
  const headRepo = pr.head.repo?.full_name ?? repo;
  const base: Record<string, { by?: string } | null> = {};
  const head: Record<string, { by?: string } | null> = {};
  for (const slug of slugs) {
    base[slug] = await problemAt(slug, pr.base.sha);
    head[slug] = await problemAt(slug, pr.head.sha, headRepo);
  }
  const reviews = (await gh<{ user?: { login?: string }; state?: string; commit_id?: string }[]>(`/repos/${repo}/pulls/${pr.number}/reviews?per_page=100`)) ?? [];
  // Only an approval of the commit being checked counts: a later push needs the owner's eyes again.
  const approvers = approversOf(reviews.filter((r) => r.state !== "APPROVED" || r.commit_id === pr.head.sha));
  const v = ownershipVerdict({ slugs, base, head, author: pr.user.login, approvers });
  const md = ["## Research problem owners", "", "| Problem | Owner | |", "|---|---|---|", ...v.rows.map((r) => `| \`${r.slug}\` | @${r.owner} | ${r.ok ? "✅" : "⏳"} ${r.verdict} |`), ""].join("\n");
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  console.log(md);
  process.exit(v.ok ? 0 : 1);
})().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
