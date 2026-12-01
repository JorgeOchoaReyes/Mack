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
import { axiomsProbe, lemmaFileProblem, lemmasFile, NOTEBOOK, RESEARCH_DIR, RESEARCH_FILES, type ResearchProblem, type ResearchProgress } from "../core/research-store";
import { readPlan } from "../core/chat/plan";
import { confine } from "../core/chat/tools";
import { TRACES, tracesProblem } from "../core/research-traces";
import { CATALOG_DIR, goalOf, type CatalogFile, type CatalogIndex } from "../core/problems";

// The catalogue a claimed solution is checked against: main's (the workflow extracts it from the base branch), never
// the copy in the pull request, which could have changed the statement.
const CATALOG = process.env.CATALOG || CATALOG_DIR;
// On a pull request: the account that opened it. Work credited to someone else (problem.json's `by`) is refused,
// unless the repo's owner opened it.
const PR_AUTHOR = (process.env.PR_AUTHOR ?? "").toLowerCase();
const OWNER = (process.env.REPO_OWNER ?? "").toLowerCase();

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
  if (!existsSync(join(dir, "problem.json"))) return "missing problem.json";
  const notebook = join(dir, NOTEBOOK);
  // A link to work kept in another repository holds only problem.json: there is nothing here to check.
  const problem = JSON.parse(readFileSync(join(dir, "problem.json"), "utf8")) as ResearchProblem;
  if (problem.link) {
    if (extra.length || readdirSync(dir).length !== 1) return "a linked problem holds only problem.json";
    if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(problem.link.url)) return `problem.json's link must be a GitHub repository URL, not ${problem.link.url}`;
    return "";
  }
  // A problem given in words has a notebook and may have no Goal.lean; one given in Lean has a goal.
  const traces = join(dir, TRACES);
  if (existsSync(traces)) {
    const why = tracesProblem(dir, readdirSync(traces), (n) => statSync(join(traces, n)).size);
    if (why) return why;
  }
  if (!existsSync(join(dir, "Goal.lean"))) return existsSync(notebook) ? checkNotebook(notebook) : "missing Goal.lean (or a notebook, for a problem given in words)";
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
  if (problem.catalog || problem.solution) {
    const why = await checkCatalogClaim(dir, problem);
    if (why) return why;
  }
  if (existsSync(join(dir, "Proof.lean"))) {
    const v = await verifyText(goal, pristine.type, readFileSync(join(dir, "Proof.lean"), "utf8"), run);
    if (!v.ok) return `Proof.lean does not prove Goal.lean: ${describeRejection(v.rejection)}`;
  }
  return existsSync(notebook) ? checkNotebook(notebook) : "";
}

/** A catalogue problem and the solution claimed for it: the proof must prove main's statement, unchanged. */
async function checkCatalogClaim(dir: string, problem: ResearchProblem): Promise<string> {
  if (PR_AUTHOR && problem.by && problem.by.toLowerCase() !== PR_AUTHOR && PR_AUTHOR !== OWNER) {
    return `problem.json credits @${problem.by}, but @${PR_AUTHOR} opened this pull request: work is credited to the account that shares it`;
  }
  if (!problem.catalog) return "problem.json names a solution but no catalogue problem (`catalog`)";
  let index: CatalogIndex;
  try {
    index = JSON.parse(readFileSync(join(CATALOG, "index.json"), "utf8")) as CatalogIndex;
  } catch {
    return `the problem catalogue is not at ${CATALOG}`;
  }
  const entry = index.problems.find((e) => e.id === problem.catalog);
  if (!entry) return `\`${problem.catalog}\` is not in the problem catalogue`;
  if (!problem.solution) return "";
  const file = JSON.parse(readFileSync(join(CATALOG, "files", `${entry.file}.json`), "utf8")) as CatalogFile;
  const statement = file.problems.find((p) => p.id === entry.id)?.statement;
  if (!statement) return `\`${entry.id}\` is missing from the catalogue's ${entry.file}.json`;
  let proof: string;
  try {
    proof = readFileSync(await confine(dir, problem.solution), "utf8");
  } catch (e) {
    return `the solution ${problem.solution}: ${(e as Error).message}`;
  }
  const goal = goalOf(file, statement);
  const pristine = await pristineType(goal, run);
  if (!pristine.ok) return `the catalogue's statement of ${entry.id} does not check: ${pristine.reason}`;
  const v = await verifyText(goal, pristine.type, proof, run);
  if (!v.ok) return `${problem.solution} does not prove the catalogue's ${entry.id}: ${describeRejection(v.rejection)}`;
  console.log(`  ${dir} solves ${entry.id} (${entry.points} points)`);
  return "";
}

/** Every result on the notebook's Proved list: its statement and proof files exist, and the strict verifier accepts the pair. */
async function checkNotebook(notebook: string): Promise<string> {
  const plan = await readPlan(notebook);
  for (const p of plan.proved ?? []) {
    if (!p.proof) return `${p.file} is on the Proved list without a proof file`;
    let statement: string;
    let proof: string;
    try {
      statement = readFileSync(await confine(notebook, p.file), "utf8");
      proof = readFileSync(await confine(notebook, p.proof), "utf8");
    } catch (e) {
      return `${p.file}: ${(e as Error).message}`;
    }
    if (!/\bsorry\b/.test(statement)) return `${p.file} must state its theorem proved by \`sorry\``;
    const pristine = await pristineType(statement, run);
    if (!pristine.ok) return `${p.file} does not check: ${pristine.reason}`;
    const v = await verifyText(statement, pristine.type, proof, run);
    if (!v.ok) return `${p.proof} does not prove ${p.file}: ${describeRejection(v.rejection)}`;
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
