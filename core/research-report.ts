// What went wrong in a research session, from its trace (core/research-traces.ts):
// how its attempts ended, what Lean said when it refused them, grouped into the
// failures that recur, and how much was spent on attempts that repeated an
// earlier one word for word. The point is to see where the time and money go, so
// the next change to Mack goes after the biggest loss.

import { attemptKind, FAILURES, type FailureKind } from "./bench/bench";
import type { TraceAttempt } from "./research-traces";

/** A failure kind's label and what would fix it: the benchmark's own classification (core/bench/bench.ts). */
function kindOf(a: TraceAttempt): { id: string; label: string; hint: string } {
  // The trace records each attempt's kind as the benchmark classified it; an older line without one is read again.
  const id = a.kind && a.kind in FAILURES ? (a.kind as FailureKind) : attemptKind({ outcome: a.outcome ?? "", detail: a.lean ?? "" });
  const f = FAILURES[id] ?? FAILURES.other;
  return { id, label: f.label, hint: f.fix };
}

export type FailureCount = { id: string; label: string; hint: string; count: number; example?: string };

export type SessionReport = {
  attempts: number;
  /** Attempts Lean accepted. */
  accepted: number;
  /** How the attempts ended, by outcome, most first. */
  outcomes: { outcome: string; count: number }[];
  /** Lean's refusals by kind, most first; "Other" collects the rest. */
  failures: FailureCount[];
  /** Attempts whose candidate was the same, word for word, as an earlier one. */
  repeated: number;
  tokens: number;
  ms: number;
  /** The single most common way attempts failed, in a sentence: where the next improvement should go. */
  verdict: string;
};

const ACCEPTED = /^(verified|solved|accepted)$/i;

/** The report of one session's attempts. */
export function sessionReport(attempts: TraceAttempt[]): SessionReport {
  const outcomes = new Map<string, number>();
  const failures = new Map<string, FailureCount>();
  const seen = new Set<string>();
  let accepted = 0;
  let repeated = 0;
  let tokens = 0;
  let ms = 0;
  for (const a of attempts) {
    const outcome = a.outcome ?? "unknown";
    outcomes.set(outcome, (outcomes.get(outcome) ?? 0) + 1);
    tokens += a.tokens ?? 0;
    ms += a.ms ?? 0;
    const key = (a.candidate ?? "").replace(/\s+/g, " ").trim();
    if (key) {
      if (seen.has(key)) repeated++;
      seen.add(key);
    }
    if (ACCEPTED.test(outcome)) {
      accepted++;
      continue;
    }
    const kind = kindOf(a);
    const cur = failures.get(kind.id) ?? { ...kind, count: 0 };
    cur.count++;
    if (!cur.example && a.lean) cur.example = a.lean.trim().split("\n").find((l) => l.trim())?.slice(0, 200);
    failures.set(kind.id, cur);
  }
  const fails = [...failures.values()].sort((x, y) => y.count - x.count);
  const failed = attempts.length - accepted;
  const top = fails[0];
  const verdict = !attempts.length
    ? "No attempts were recorded."
    : !failed
      ? "Every attempt Lean saw was accepted."
      : `${Math.round((100 * top.count) / failed)}% of the failed attempts were "${top.label}": ${top.hint}.${repeated ? ` ${repeated} attempt${repeated === 1 ? "" : "s"} repeated an earlier one word for word.` : ""}`;
  return {
    attempts: attempts.length,
    accepted,
    outcomes: [...outcomes].map(([outcome, count]) => ({ outcome, count })).sort((x, y) => y.count - x.count),
    failures: fails,
    repeated,
    tokens,
    ms,
    verdict,
  };
}

/** Several sessions' reports as one: for a benchmark run, or every session of a problem. */
export function mergeReports(reports: SessionReport[]): SessionReport {
  const merged = sessionReport([]);
  const failures = new Map<string, FailureCount>();
  const outcomes = new Map<string, number>();
  for (const r of reports) {
    merged.attempts += r.attempts;
    merged.accepted += r.accepted;
    merged.repeated += r.repeated;
    merged.tokens += r.tokens;
    merged.ms += r.ms;
    for (const o of r.outcomes) outcomes.set(o.outcome, (outcomes.get(o.outcome) ?? 0) + o.count);
    for (const f of r.failures) {
      const cur = failures.get(f.id) ?? { ...f, count: 0 };
      cur.count += f.count;
      failures.set(f.id, cur);
    }
  }
  merged.outcomes = [...outcomes].map(([outcome, count]) => ({ outcome, count })).sort((x, y) => y.count - x.count);
  merged.failures = [...failures.values()].sort((x, y) => y.count - x.count);
  const failed = merged.attempts - merged.accepted;
  const top = merged.failures[0];
  merged.verdict = !merged.attempts ? "No attempts were recorded." : !failed ? "Every attempt Lean saw was accepted." : `${Math.round((100 * top.count) / failed)}% of the failed attempts were "${top.label}": ${top.hint}.${merged.repeated ? ` ${merged.repeated} attempts repeated an earlier one word for word.` : ""}`;
  return merged;
}

/** The report as Markdown, for a workflow's summary or the command line. */
export function reportMarkdown(title: string, r: SessionReport): string {
  return [
    `### ${title}`,
    "",
    `${r.attempts} attempts, ${r.accepted} accepted by Lean${r.repeated ? `, ${r.repeated} repeated word for word` : ""}. ${r.verdict}`,
    "",
    "| Why Lean refused | Attempts | Example |",
    "|---|---|---|",
    ...(r.failures.length ? r.failures.map((f) => `| ${f.label} | ${f.count} | ${(f.example ?? "").replace(/\|/g, "\\|")} |`) : ["| (none) | 0 | |"]),
    "",
  ].join("\n");
}
