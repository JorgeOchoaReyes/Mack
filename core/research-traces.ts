// A research session's full trace, kept in the repo beside its results:
// research/<slug>/traces/<session>.jsonl.gz, one JSON line per attempt (the
// thinking, the reply, the Lean and Lean's verdict; scripts/cloud-host.ts
// writes it, keys masked). The site renders each one as a page.

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";

export const TRACES = "traces";
/** The most one trace may take in the repo, compressed. */
export const MAX_TRACE_BYTES = 20 * 1024 * 1024;
/** What each attempt's thinking is cut to when a trace would be larger than that. */
const THINKING_CUT = 20_000;

/** One attempt as the trace holds it (electron/bench-run.ts TraceLine); every field may be missing in an older line. */
export type TraceAttempt = { problem?: string; n?: number; model?: string; at?: string; outcome?: string; kind?: string; ms?: number; tokens?: number; thinking?: string; reply?: string; candidate?: string; lean?: string };

/**
 * Compress a session's trace file into the problem folder. Returns its path relative to the folder, or undefined when
 * there is no trace. A trace too large even compressed keeps its attempts with their thinking cut.
 */
export function keepTrace(dir: string, sessionId: string, file: string): string | undefined {
  if (!existsSync(file) || statSync(file).size === 0) return undefined;
  const raw = readFileSync(file);
  let gz = gzipSync(raw, { level: 9 });
  if (gz.length > MAX_TRACE_BYTES) {
    const cut = raw
      .toString("utf8")
      .split("\n")
      .filter(Boolean)
      .map((l) => {
        try {
          const x = JSON.parse(l) as TraceAttempt;
          if (x.thinking && x.thinking.length > THINKING_CUT) x.thinking = `${x.thinking.slice(0, THINKING_CUT)}\n… (cut to keep the trace under ${MAX_TRACE_BYTES / 1024 / 1024} MB)`;
          return JSON.stringify(x);
        } catch {
          return "";
        }
      })
      .filter(Boolean)
      .join("\n");
    gz = gzipSync(Buffer.from(`${cut}\n`), { level: 9 });
    if (gz.length > MAX_TRACE_BYTES) return undefined;
  }
  mkdirSync(join(dir, TRACES), { recursive: true });
  const rel = `${TRACES}/${sessionId}.jsonl.gz`;
  writeFileSync(join(dir, rel), gz);
  return rel;
}

/** The attempts of a kept trace. */
export function readTrace(path: string): TraceAttempt[] {
  return gunzipSync(readFileSync(path))
    .toString("utf8")
    .split("\n")
    .filter(Boolean)
    .flatMap((l) => {
      try {
        return [JSON.parse(l) as TraceAttempt];
      } catch {
        return [];
      }
    });
}

/** Why a problem's traces folder is not as it should be, or "" when it is. */
export function tracesProblem(dir: string, names: string[], size: (name: string) => number): string {
  for (const n of names) {
    if (!/^[A-Za-z0-9][A-Za-z0-9_.-]*\.jsonl\.gz$/.test(n)) return `${TRACES}/${n}: a traces folder holds only <session>.jsonl.gz files`;
    if (size(n) > MAX_TRACE_BYTES) return `${TRACES}/${n} is over ${MAX_TRACE_BYTES / 1024 / 1024} MB`;
  }
  return "";
}
