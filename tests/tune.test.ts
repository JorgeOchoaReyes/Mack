import { describe, expect, it } from "vitest";
import { applyTuning, cleanOverrides, parseTuning, tuneRequest, TUNE_SYSTEM, type TunableSettings } from "../core/tune";

const mine: TunableSettings = { chatEffort: "medium", proofEffort: "default", maxAttempts: 8, parallelAttempts: 1, decomposeAttempts: 16, decomposeDepth: 2, decomposeRounds: 2, premiseSelection: true, easierFirst: false, proofIdea: true, timeoutMs: 120_000 };

describe("per-problem tuning", () => {
  it("keeps only known settings, within bounds, that differ from the person's", () => {
    const reply = '```json\n{"summary": "A short irrationality proof with infinite sums.", "settings": {"proofEffort": {"value": "high", "why": "lemmas need an idea"}, "parallelAttempts": {"value": 99, "why": "faster"}, "maxAttempts": {"value": 8}, "leanSeconds": {"value": 180, "why": "tsum proofs are slow"}, "mode": {"value": "ultramath"}, "chatEffort": {"value": "max"}}}\n```';
    const t = parseTuning(reply, mine, "gemini-4-carbon", 1);
    expect(t.overrides).toEqual({ proofEffort: "high", parallelAttempts: 8, leanSeconds: 180 });
    expect(t.why.proofEffort).toBe("lemmas need an idea");
    expect(t.summary).toContain("irrationality");
  });

  it("lays the tuning over the person's settings, Lean deadline in milliseconds", () => {
    const t = parseTuning('{"settings": {"leanSeconds": 180, "easierFirst": true}}', mine, "m");
    const s = applyTuning({ ...mine, other: "kept" }, t);
    expect(s).toMatchObject({ timeoutMs: 180_000, easierFirst: true, maxAttempts: 8, other: "kept" });
    expect(applyTuning(mine, null)).toBe(mine);
  });

  it("refuses a reply with no settings", () => {
    expect(() => parseTuning("I think the defaults are fine.", mine, "m")).toThrow();
  });

  it("tells the tuner the problem, its kind and the current settings, and every key it may set", () => {
    const r = tuneRequest({ title: "Erdős problem 270 (variant linear)", statement: "theorem t : Irrational (series id) := by sorry", kind: "known", difficulty: "starter" }, mine);
    expect(r).toContain("known result");
    expect(r).toContain('"leanSeconds": 120');
    for (const k of ["chatEffort", "proofEffort", "decomposeDepth", "leanSeconds"]) expect(TUNE_SYSTEM).toContain(k);
  });

  it("an edited tuning keeps known keys within bounds and drops values equal to the person's", () => {
    expect(cleanOverrides({ maxAttempts: 500, chatEffort: "medium", proofEffort: "high", leanSeconds: "200", bogus: 1 }, mine)).toEqual({ maxAttempts: 48, proofEffort: "high", leanSeconds: 200 });
  });
});
