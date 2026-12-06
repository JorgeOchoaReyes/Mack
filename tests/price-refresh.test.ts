import { describe, expect, it } from "vitest";
import { mergePublished } from "../core/model/metered";

const promo = { input: 0.9, output: 4.5 };
const now = { input: 1.8, output: 9 };

describe("catalogue prices stay current", () => {
  it("updates a price that came from the same catalogue, and fills in missing ones", () => {
    const r = mergePublished({ carbon: promo }, { carbon: { provider: "cheaperinference", at: 1 } }, { carbon: now, flash: { input: 0.08, output: 0.33 } }, "cheaperinference", 5);
    expect(r.prices).toEqual({ carbon: now, flash: { input: 0.08, output: 0.33 } });
    expect(r.from.carbon).toEqual({ provider: "cheaperinference", at: 5 });
    expect(r.changed.sort()).toEqual(["carbon", "flash"]);
  });

  it("keeps a price the person entered, and says the catalogue now lists another", () => {
    const r = mergePublished({ carbon: promo }, {}, { carbon: now }, "cheaperinference");
    expect(r.prices.carbon).toEqual(promo);
    expect(r.differs).toEqual(["carbon"]);
  });

  it("another provider's catalogue does not overwrite a price from the first", () => {
    const r = mergePublished({ carbon: promo }, { carbon: { provider: "openrouter", at: 1 } }, { carbon: now }, "cheaperinference");
    expect(r.prices.carbon).toEqual(promo);
  });

  it("the first refresh adopts every price the catalogue publishes, so stale ones saved before tracking are fixed", () => {
    const r = mergePublished({ carbon: promo, mine: { input: 1, output: 2 } }, {}, { carbon: now }, "cheaperinference", 9, true);
    expect(r.prices).toEqual({ carbon: now, mine: { input: 1, output: 2 } });
    expect(r.from).toEqual({ carbon: { provider: "cheaperinference", at: 9 } });
  });
});
