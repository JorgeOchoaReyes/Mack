// `node dist-electron/scripts/import-problems.js <formal-conjectures checkout> [--ref <commit>]`
// Builds the problem catalogue (core/problems.ts) from a checkout of
// google-deepmind/formal-conjectures: problems/index.json and one
// problems/files/<file>.json per upstream file, every statement proved only by
// `sorry`, unchecked (`checked: false`). scripts/check-problems.ts then keeps
// only those that compile against Mack's Lean.

import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { frozenObjection } from "../core/lean/rules";
import { CATALOG_DIR, estimateDifficulty, goalOf, catalogFileName, collectionOf, excerptOf, FC_REPO, parseConjectureFile, POINTS, problemId, titleOf, type CatalogEntry, type CatalogFile, type CatalogIndex } from "../core/problems";

const [root, ...rest] = process.argv.slice(2);
if (!root || !existsSync(join(root, "FormalConjectures"))) {
  console.error("usage: import-problems <formal-conjectures checkout> [--ref <commit>]");
  process.exit(2);
}
const refArg = rest.indexOf("--ref");
const ref = refArg >= 0 ? rest[refArg + 1] : execFileSync("git", ["-C", root, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();

const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : f.endsWith(".lean") ? [join(dir, f)] : []));
// Test files and the scratch area are not problems.
const files = walk(join(root, "FormalConjectures"))
  .map((f) => relative(root, f).replace(/\\/g, "/"))
  .filter((f) => !/^FormalConjectures\/(Test|Scratch|Subsets)\//.test(f))
  .sort();

rmSync(join(CATALOG_DIR, "files"), { recursive: true, force: true });
mkdirSync(join(CATALOG_DIR, "files"), { recursive: true });
const entries: CatalogEntry[] = [];
const seen = new Set<string>();
const rejected = new Map<string, number>();
for (const path of files) {
  const { context, problems: found } = parseConjectureFile(readFileSync(join(root, path), "utf8"), path);
  if (!found.length) continue;
  const name = catalogFileName(path);
  const file: CatalogFile = { path, context, problems: [] };
  for (const p of found) {
    const id = problemId(p.decl);
    if (seen.has(id)) continue;
    // Only a goal Mack's strict verifier could ever accept a proof of: the same check it makes of a frozen file.
    const why = frozenObjection(goalOf(file, p));
    if (why) {
      rejected.set(why.split(/[;:\n]/)[0], (rejected.get(why.split(/[;:\n]/)[0]) ?? 0) + 1);
      continue;
    }
    seen.add(id);
    file.problems.push({ id, decl: p.decl, statement: p.statement, at: p.at });
    entries.push({
      id,
      decl: p.decl,
      title: titleOf(p.decl, path),
      kind: p.kind,
      points: POINTS[p.kind],
      collection: collectionOf(path),
      excerpt: excerptOf(p.doc),
      ...(p.ams.length ? { ams: p.ams } : {}),
      ...estimateDifficulty(p.kind, p.statement, file.context.slice(0, p.at), p.ams),
      file: name,
      source: { repo: FC_REPO, ref, path, line: p.line },
    });
  }
  if (file.problems.length) writeFileSync(join(CATALOG_DIR, "files", `${name}.json`), `${JSON.stringify(file)}\n`);
}
const index: CatalogIndex = { source: { repo: FC_REPO, ref, importedAt: new Date().toISOString() }, checked: false, count: entries.length, problems: entries };
writeFileSync(join(CATALOG_DIR, "index.json"), `${JSON.stringify(index)}\n`);
// formal-conjectures is Apache-2.0: its license goes with what is copied from it.
if (existsSync(join(root, "LICENSE"))) copyFileSync(join(root, "LICENSE"), join(CATALOG_DIR, "LICENSE-formal-conjectures"));
const by = (k: string) => entries.filter((e) => e.kind === k).length;
const levels = ["starter", "moderate", "hard", "research"].map((d) => `${entries.filter((e) => e.difficulty === d).length} ${d}`).join(", ");
console.log(`difficulty (estimated): ${levels}`);
console.log(`imported ${entries.length} problems (${by("open")} open, ${by("known")} known, ${by("exercise")} exercises) from ${files.length} files at ${ref}`);
for (const [why, n] of [...rejected].sort((a, b) => b[1] - a[1])) console.log(`  left out ${n}: ${why}`);
