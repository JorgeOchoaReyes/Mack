import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execute, HAND_PROOF_LINES, type ExecutorContext } from "../core/chat/executor";

let root = "";
const statement = "import Mathlib\n\ntheorem t (n : ℕ) : n ≤ n + 1 := by\n  sorry\n";
const proof = (lines: number) => statement.replace("  sorry\n", Array.from({ length: lines }, (_, i) => `  have h${i} : True := trivial\n`).join("") + "  omega\n");
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "mack-gate-"));
  await mkdir(join(root, "Lemma"), { recursive: true });
  await writeFile(join(root, "Lemma/T.lean"), statement);
});
afterAll(async () => rm(root, { recursive: true, force: true }));

function ctx(ran: string[]): ExecutorContext {
  return {
    root,
    policy: { start_proof: "allow" },
    ask: async () => true,
    proverFirst: { ran: (p) => ran.includes(p), mark: (p) => ran.push(p) },
    startProof: async () => "no verified proof",
  };
}
const write = (c: ExecutorContext, content: string) => execute({ name: "write_file", args: { path: ".mack/scratch/Lemma/T.lean", content } }, c);

describe("proofs go to the prover first", () => {
  it("holds back a long proof by hand of a lemma no proof run has had", async () => {
    const r = await write(ctx([]), proof(HAND_PROOF_LINES + 3));
    expect(r.ok).toBe(false);
    expect(r.output).toContain("start_proof");
  });

  it("lets a short proof through", async () => {
    expect((await write(ctx([]), proof(2))).ok).toBe(true);
  });

  it("lets a long proof through once a proof run was started on the lemma", async () => {
    const c = ctx([]);
    expect((await execute({ name: "start_proof", args: { path: "Lemma/T.lean" } }, c)).ok).toBe(true);
    expect((await write(c, proof(HAND_PROOF_LINES + 3))).ok).toBe(true);
    expect(await readFile(join(root, ".mack/scratch/Lemma/T.lean"), "utf8")).toContain("omega");
  });

  it("does nothing without a prover, or for files that are not a lemma's scratch proof", async () => {
    const none: ExecutorContext = { root, policy: {}, ask: async () => true };
    expect((await execute({ name: "write_file", args: { path: ".mack/scratch/Lemma/T.lean", content: proof(20) } }, none)).ok).toBe(true);
    expect((await execute({ name: "write_file", args: { path: "Notes.lean", content: proof(20) } }, ctx([]))).ok).toBe(true);
  });
});
