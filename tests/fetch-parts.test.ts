import { describe, expect, it } from "vitest";
import { PAGE_PART, pagePart } from "../core/chat/web";

describe("reading a long web page in parts", () => {
  const url = "https://en.wikipedia.org/wiki/List_of_unsolved_problems_in_mathematics";
  const page = Array.from({ length: 50_000 }, (_, i) => String.fromCharCode(97 + (i % 26))).join("");

  it("returns the first part and says how to read the next", () => {
    const first = pagePart(page, url);
    expect(first.startsWith(page.slice(0, PAGE_PART))).toBe(true);
    expect(first).toContain(`"offset": ${PAGE_PART}`);
    expect(first).toContain("30,000 more characters");
  });

  it("returns a later part from its offset, and the last part says nothing more", () => {
    const second = pagePart(page, url, PAGE_PART);
    expect(second).toContain("Characters 20,000–40,000 of 50,000");
    const last = pagePart(page, url, 40_000);
    expect(last).not.toContain("more characters");
    expect(pagePart(page, url, 60_000)).toMatch(/nothing at offset 60000/);
    expect(pagePart("short", url)).toBe("short");
  });
});
