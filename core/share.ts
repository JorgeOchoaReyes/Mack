// Sharing a chat's work as a pull request on the Mack repo (research/<slug>/),
// built locally from the problem folder and the chat; nothing is sent here.
//
// Two shapes:
// - "copy": the folder (its Lean files, notes and plan) and the chat go into
//   research/<slug>/notebook/, where CI checks every result on its Proved list
//   with the strict verifier before it can be merged.
// - "link": the work stays in the person's own repository; Mack keeps only
//   research/<slug>/problem.json, which names that repository, so the research
//   page points readers to it. Nothing there is checked by Mack's CI.

import type { Plan } from "./chat/plan";
import type { ResearchProblem } from "./research-store";
import { maskSecrets } from "./secrets";

/** The most a paper's PDF may add to a share. */
export const MAX_PAPER_PDF = 10 * 1024 * 1024;

/**
 * The part of a project folder that goes into a notebook: text files, each one masked for secrets, and the PDFs Mack
 * built of its papers (paper/*.pdf) as they are. Other binary files stay behind.
 */
export function notebookText(files: { path: string; content: Buffer }[]): Record<string, string | Buffer> {
  const out: Record<string, string | Buffer> = {};
  for (const f of files) {
    if (/^paper\/[^/]+\.pdf$/i.test(f.path) && f.content.length <= MAX_PAPER_PDF) {
      out[f.path] = f.content;
      continue;
    }
    if (f.content.includes(0)) continue; // Binary: images, archives, build output.
    const text = f.content.toString("utf8");
    if (text.includes("�")) continue; // Not UTF-8.
    out[f.path] = maskSecrets(text);
  }
  return out;
}

/** Every string inside a JSON value masked for secrets, so the result is still valid JSON. */
export function maskStrings(x: unknown): unknown {
  if (typeof x === "string") return maskSecrets(x);
  if (Array.isArray(x)) return x.map(maskStrings);
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, maskStrings(v)]));
  return x;
}

export type ShareDraft = { files: Record<string, string | Buffer>; title: string; body: string };

/** The problem as research/<slug>/problem.json holds it. */
export function shareProblem(o: { slug: string; title: string; plan: Plan; link?: ResearchProblem["link"]; contributor?: string; catalog?: string; solution?: string }): ResearchProblem {
  const goal = o.plan.goal.trim() || o.title;
  return {
    slug: o.slug,
    title: o.title,
    goal,
    ...(o.contributor ? { by: o.contributor } : {}),
    ...(o.catalog ? { catalog: o.catalog } : {}),
    ...(o.catalog && o.solution ? { solution: o.solution } : {}),
    ...(o.link ? { link: o.link } : {}),
  };
}

/** Everything a "copy" pull request adds under research/<slug>/: the problem, the folder as its notebook, and the chat. */
export function copyDraft(o: { slug: string; title: string; plan: Plan; folder: Record<string, string | Buffer>; chat?: string; session?: string; contributor: string; catalog?: string; solution?: string }): ShareDraft {
  const files: Record<string, string | Buffer> = { "problem.json": `${JSON.stringify(shareProblem(o), null, 2)}\n` };
  for (const [path, text] of Object.entries(o.folder)) files[`notebook/${path}`] = text;
  if (o.chat) files["notebook/CHAT.md"] = maskSecrets(o.chat);
  // The conversation as data too: the site renders it, and Bring results back opens it as a chat.
  if (o.session) files["notebook/.mack/session.json"] = JSON.stringify(maskStrings(JSON.parse(o.session)));
  const proved = o.plan.proved ?? [];
  return {
    files,
    title: o.catalog && o.solution ? `Solved: ${o.title}` : `Research: ${o.title}`,
    body: [
      `Work on **${o.title}** shared from Mack by @${o.contributor}.`,
      "",
      ...(o.catalog
        ? [
            o.solution
              ? `This claims to **solve catalogue problem \`${o.catalog}\`**: \`${o.solution}\` is the proof. CI checks it against the catalogue's statement as main holds it; once merged, the site credits @${o.contributor}.`
              : `This is work on catalogue problem \`${o.catalog}\`: once merged, the site credits @${o.contributor} for the results Lean verified.`,
            "",
          ]
        : []),
      `Goal: ${shareProblem(o).goal}`,
      "",
      proved.length
        ? `Proved, as Lean decided (CI checks each one again with the strict verifier before this can be merged):\n${proved.map((p) => `- \`${p.theorem ?? p.file}\`${p.summary ? `: ${p.summary}` : ""}`).join("\n")}`
        : "Nothing on the Proved list yet: this shares notes, statements and the plan.",
      "",
      Object.keys(o.folder).some((f) => f.startsWith("paper/")) ? `It includes the paper Mack wrote of these results: ${Object.keys(o.folder).filter((f) => f.startsWith("paper/")).map((f) => `\`notebook/${f}\``).join(", ")}.\n` : "",
      `It adds \`research/${o.slug}/\`: the problem folder as \`notebook/\`${o.chat ? ", and the conversation as `notebook/CHAT.md` and `notebook/.mack/session.json` (secrets masked)" : ""}. The research page shows the conversation.`,
    ].join("\n"),
  };
}

/** A "link" pull request: only problem.json, naming the repository that keeps the work. */
export function linkDraft(o: { slug: string; title: string; plan: Plan; repo: string; url: string; contributor: string }): ShareDraft {
  const link = { repo: o.repo, url: o.url, contributor: o.contributor };
  return {
    files: { "problem.json": `${JSON.stringify(shareProblem({ ...o, link }), null, 2)}\n` },
    title: `Research link: ${o.title}`,
    body: [
      `Work on **${o.title}** by @${o.contributor}, kept in their own repository: ${o.url}`,
      "",
      `This adds \`research/${o.slug}/problem.json\` only, so the research page lists the problem and links to that repository. Its results are not checked by this repo's CI.`,
    ].join("\n"),
  };
}
