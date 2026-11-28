// `node dist-electron/scripts/verify-research.js <lean workspace> [research/<slug> …]`
// Checks research progress (core/research-store.ts) before it can be merged or
// published: Goal.lean states a theorem proved by `sorry` that Lean accepts;
// Lemmas.lean is exactly Goal.lean's preamble and progress.json's lemmas, and Lean
// checks it with no errors, no sorry and only the standard axioms; and Proof.lean,
// when present, proves Goal.lean exactly (Mack's strict verifier). With no folders
// it checks every problem. Exit code 1 when any fails. Writes a Markdown report to
// $GITHUB_STEP_SUMMARY when set.

import { appendFileSync, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { checkFromRun } from "../core/lean/check";
import { leanRunner } from "../core/lean/runner";
import { describeRejection, pristineType, verifyText } from "../core/lean/verify";
import { axiomsProbe, lemmaFileProblem, lemmasFile, RESEARCH_DIR, RESEARCH_FILES, type ResearchProgress } from "../core/research-store";

const [workspace, ...given] = process.argv.slice(2);
if (!workspace) {
  console.error("usage: verify-research <lean workspace> [research/<slug> …]");
  process.exit(2);
}
const run = leanRunner({ workspace, timeoutMs: 30 * 60_000 });
const all = existsSync(RESEARCH_DIR) ? readdirSync(RESEARCH_DIR).map((d) => join(RESEARCH_DIR, d)).filter((d) => statSync(d).isDirectory()) : [];
const folders = [...new Set(given.length ? given : all)];

async function check(dir: string): Promise<string | null> {
  if (!existsSync(dir)) return null; // Removed by this change.
  const extra = readdirSync(dir).filter((f) => !(RESEARCH_FILES as readonly string[]).includes(f));
  if (extra.length) return `unexpected files: ${extra.join(", ")} (a problem folder holds only ${RESEARCH_FILES.join(", ")})`;
  for (const f of ["problem.json", "Goal.lean"]) if (!existsSync(join(dir, f))) return `missing ${f}`;
  const goal = readFileSync(join(dir, "Goal.lean"), "utf8");
  if (!/\bsorry\b/.test(goal)) return "Goal.lean must state the theorem proved by `sorry`";
  const pristine = await pristineType(goal, run);
  if (!pristine.ok) return `Goal.lean does not check: ${pristine.reason}`;

  const progress: ResearchProgress = existsSync(join(dir, "progress.json")) ? JSON.parse(readFileSync(join(dir, "progress.json"), "utf8")) : { lemmas: [], sessions: [] };
  if (progress.lemmas.length) {
    const expected = lemmasFile(goal, progress.lemmas);
    const file = existsSync(join(dir, "Lemmas.lean")) ? readFileSync(join(dir, "Lemmas.lean"), "utf8") : "";
    if (file !== expected) return "Lemmas.lean is not Goal.lean's preamble followed by progress.json's lemmas (regenerate it with run-research)";
    const names = progress.lemmas.map((l) => l.name);
    const marker = `mack-research-${randomBytes(12).toString("hex")}`;
    const c = checkFromRun(await run(axiomsProbe(file, names, marker)));
    const why = lemmaFileProblem(file, names, c.output, c.errors.map((e) => e.message), marker);
    if (why) return why;
  }
  if (existsSync(join(dir, "Proof.lean"))) {
    const v = await verifyText(goal, pristine.type, readFileSync(join(dir, "Proof.lean"), "utf8"), run);
    if (!v.ok) return `Proof.lean does not prove Goal.lean: ${describeRejection(v.rejection)}`;
  }
  return "";
}

void (async () => {
  const rows: string[] = [];
  let failed = 0;
  for (const dir of folders) {
    const problem = await check(dir).catch((e: Error) => `could not check: ${e.message}`);
    if (problem === null) continue;
    if (problem) failed++;
    rows.push(`| \`${dir}\` | ${problem ? `❌ ${problem.replace(/\|/g, "\\|")}` : "✅ checked by Lean"} |`);
    console.log(`${problem ? "FAIL" : "ok  "} ${dir}${problem ? `: ${problem}` : ""}`);
  }
  const md = ["## Research progress", "", "| Problem | Result |", "|---|---|", ...(rows.length ? rows : ["| (none) | nothing to check |"]), ""].join("\n");
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  process.exit(failed ? 1 : 0);
})();
