import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readPlan, writePlan } from "../core/chat/plan";

describe("a cleared plan", () => {
  it("keeps its Proved list empty, not missing, so it is not rebuilt from old chats", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mack-plan-"));
    await writePlan(dir, { goal: "", outlook: "", steps: [], updatedAt: 1, proved: [] });
    const back = await readPlan(dir);
    expect(back.proved).toEqual([]);
    expect(back.steps).toEqual([]);
  });
});
