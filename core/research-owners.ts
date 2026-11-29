// Who may change a research problem (research/<slug>/). Each problem belongs to
// the GitHub account that shared it (problem.json's `by`); a problem without
// one belongs to the repo's owner. Anyone may propose a change as a pull
// request, but a change to someone else's problem passes only once its owner
// approves it, and only its owner (or the repo's owner) may hand it to someone
// else. A new problem must name its own author as its owner. The research
// workflow's own pull requests (github-actions[bot]) act for the repo's owner,
// who alone can start them.

export const REPO_OWNER = "JorgeOchoaReyes";
const BOTS = new Set(["github-actions[bot]"]);

const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** The research problems a pull request touches: the <slug> of every changed research/<slug>/… path. */
export function touchedProblems(paths: string[]): string[] {
  return [...new Set(paths.flatMap((p) => /^research\/([^/]+)\//.exec(p)?.[1] ?? []))].sort();
}

export type OwnershipVerdict = { ok: boolean; rows: { slug: string; owner: string; verdict: string; ok: boolean }[] };

/**
 * Whether the pull request may change each problem it touches. `base` is each problem's owner on the base branch
 * (null: the problem is new; undefined `by`: the repo owner's); `head`, the owner its problem.json names after the
 * change (null when the problem is removed); `approvers`, the accounts whose latest review approves the head.
 */
export function ownershipVerdict(o: {
  slugs: string[];
  base: Record<string, { by?: string } | null>;
  head: Record<string, { by?: string } | null>;
  author: string;
  approvers: string[];
  repoOwner?: string;
}): OwnershipVerdict {
  const repoOwner = o.repoOwner ?? REPO_OWNER;
  const actsForRepo = same(o.author, repoOwner) || BOTS.has(o.author);
  const rows = o.slugs.map((slug) => {
    const before = o.base[slug];
    const after = o.head[slug];
    if (before === null || before === undefined) {
      // A new problem: its author owns it.
      if (!after) return { slug, owner: o.author, ok: true, verdict: "no problem.json yet" };
      if (!after.by) return { slug, owner: repoOwner, ok: actsForRepo, verdict: actsForRepo ? "new, owned by the repo's owner" : `a new problem must name its owner: add "by": "${o.author}" to problem.json` };
      const ok = same(after.by, o.author) || actsForRepo;
      return { slug, owner: after.by, ok, verdict: ok ? `new, owned by @${after.by}` : `a new problem must be owned by its author (@${o.author}), not @${after.by}` };
    }
    const owner = before.by ?? repoOwner;
    const ownerActs = same(o.author, owner) || actsForRepo;
    // Handing a problem over (or removing it) is its owner's call.
    const newOwner = after === null ? "(removed)" : (after?.by ?? repoOwner);
    if (!same(newOwner, owner) && !ownerActs) return { slug, owner, ok: false, verdict: after === null ? `only @${owner} may remove it` : `only @${owner} may change its owner (to @${newOwner})` };
    if (ownerActs) return { slug, owner, ok: true, verdict: `changed by its owner${same(o.author, owner) ? "" : "'s side"}` };
    const approved = o.approvers.some((a) => same(a, owner) || same(a, repoOwner));
    return { slug, owner, ok: approved, verdict: approved ? `approved by @${o.approvers.find((a) => same(a, owner)) ?? repoOwner}` : `waiting for @${owner} to approve this pull request` };
  });
  return { ok: rows.every((r) => r.ok), rows };
}

/** The accounts whose latest review on the pull request approves it (a later "changes requested" or dismissal undoes an approval). */
export function approversOf(reviews: { user?: { login?: string } | null; state?: string }[]): string[] {
  const last = new Map<string, string>();
  for (const r of reviews) {
    const who = r.user?.login;
    if (!who || r.state === "COMMENTED") continue;
    last.set(who, r.state ?? "");
  }
  return [...last].filter(([, s]) => s === "APPROVED").map(([who]) => who);
}
