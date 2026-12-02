import { describe, expect, it } from "vitest";
import { leanWritten } from "../src/components/chat/Activity";

const write = (path: string, ok = true) => ({ name: "write_file", args: { path, content: "" }, ok, output: "", protected: false });

describe("Open in Prove chips", () => {
  it("lists each .lean file written once, without scratch in .mack/", () => {
    expect(leanWritten([write("TensorRank/Terracini.lean"), write(".mack/scratch/TensorRank/Terracini.lean"), write("./TensorRank/Terracini.lean"), write("notes.md"), write("Bad.lean", false)])).toEqual(["TensorRank/Terracini.lean"]);
  });
});
