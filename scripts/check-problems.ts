// `node dist-electron/scripts/check-problems.js <lean workspace> [--parallel 4] [--prune] [--base <checked catalogue>]`
// Checks every problem in the catalogue (problems/, core/problems.ts) with Lean:
// its Goal.lean must state a theorem Lean accepts with Mack's Mathlib, exactly
// as Mack's strict verifier reads it (pristineType). With --prune, the problems
// that fail are removed and the index is marked checked; without it, the exit
// code is 1 when any fails. With --base (the catalogue main holds, already
// checked), a problem whose Goal.lean is the same there is not checked again:
// a change to titles, points or difficulty takes minutes, not an hour.
// A summary goes to $GITHUB_STEP_SUMMARY.

import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { leanRunner, setLeanSlots } from "../core/lean/runner";
import { pristineType } from "../core/lean/verify";
import { CATALOG_DIR, goalOf, type CatalogFile, type CatalogIndex } from "../core/problems";

const args = process.argv.slice(2);
const workspace = args[0];
if (!workspace) {
  console.error("usage: check-problems <lean workspace> [--parallel N] [--prune]");
  process.exit(2);
}
const parallel = Math.max(1, Number(args[args.indexOf("--parallel") + 1]) || 4);
const prune = args.includes("--prune");
const baseDir = args.includes("--base") ? args[args.indexOf("--base") + 1] : "";
setLeanSlots(parallel);
const run = leanRunner({ workspace, timeoutMs: 5 * 60_000 });

const indexFile = join(CATALOG_DIR, "index.json");
const index = JSON.parse(readFileSync(indexFile, "utf8")) as CatalogIndex;
const files = new Map<string, CatalogFile>();
for (const e of index.problems) {
  if (!files.has(e.file)) files.set(e.file, JSON.parse(readFileSync(join(CATALOG_DIR, "files", `${e.file}.json`), "utf8")) as CatalogFile);
}

/** The goals main's checked catalogue already holds, by problem id: a goal the same there has passed Lean. */
function checkedGoals(dir: string): Map<string, string> {
  const out = new Map<string, string>();
  if (!dir || !existsSync(join(dir, "index.json"))) return out;
  const base = JSON.parse(readFileSync(join(dir, "index.json"), "utf8")) as CatalogIndex;
  if (!base.checked) return out;
  const baseFiles = new Map<string, CatalogFile>();
  for (const e of base.problems) {
    const path = join(dir, "files", `${e.file}.json`);
    if (!baseFiles.has(e.file) && existsSync(path)) baseFiles.set(e.file, JSON.parse(readFileSync(path, "utf8")) as CatalogFile);
    const f = baseFiles.get(e.file);
    const p = f?.problems.find((x) => x.id === e.id);
    if (f && p) out.set(e.id, goalOf(f, p));
  }
  return out;
}

void (async () => {
  const failed = new Map<string, string>();
  const known = checkedGoals(baseDir);
  let done = 0;
  const started = Date.now();
  // A problem whose goal main has already checked, unchanged, is not checked again.
  const queue = index.problems.filter((e) => {
    const f = files.get(e.file)!;
    const p = f.problems.find((x) => x.id === e.id);
    return !(p && known.get(e.id) === goalOf(f, p));
  });
  const skipped = index.problems.length - queue.length;
  if (skipped) console.log(`${skipped} problems are unchanged from the checked catalogue and are not checked again; ${queue.length} to check.`);
  await Promise.all(
    Array.from({ length: parallel }, async () => {
      for (let e = queue.shift(); e; e = queue.shift()) {
        const file = files.get(e.file)!;
        const p = file.problems.find((x) => x.id === e.id);
        const r = p ? await pristineType(goalOf(file, p), run) : { ok: false as const, reason: "missing from its file" };
        if (!r.ok) {
          // Lean's first error with the lines that explain it ("Function expected at\n  Foo\nterm has type …").
          const lines = r.reason.split("\n");
          const at = Math.max(0, lines.findIndex((l) => /error/i.test(l)));
          failed.set(e.id, lines.slice(at, at + 4).join(" ⏎ ").slice(0, 400));
        }
        if (++done % 100 === 0) console.log(`${done}/${queue.length} checked, ${failed.size} failed, ${Math.round((Date.now() - started) / 1000)} s`);
      }
    }),
  );
  console.log(`${index.problems.length - failed.size} of ${index.problems.length} problems check with Lean.`);
  for (const [id, why] of failed) console.log(`FAIL ${id}: ${why}`);
  if (prune) {
    const kept = index.problems.filter((e) => !failed.has(e.id));
    for (const [name, f] of files) {
      f.problems = f.problems.filter((p) => !failed.has(p.id));
      const path = join(CATALOG_DIR, "files", `${name}.json`);
      if (f.problems.length) writeFileSync(path, `${JSON.stringify(f)}\n`);
      else if (existsSync(path)) rmSync(path);
    }
    writeFileSync(indexFile, `${JSON.stringify({ ...index, checked: true, count: kept.length, problems: kept } satisfies CatalogIndex)}\n`);
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      [`## Problem catalogue`, "", `${index.problems.length - failed.size} of ${index.problems.length} problems check with Lean${prune ? "; the rest were removed" : ""}.`, "", ...[...failed].slice(0, 200).map(([id, why]) => `- \`${id}\`: ${why.replace(/\|/g, "\\|")}`), ""].join("\n"),
    );
  }
  process.exit(!prune && failed.size ? 1 : 0);
})();
