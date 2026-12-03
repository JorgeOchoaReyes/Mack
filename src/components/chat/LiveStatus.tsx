import { Brain, Square, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** How long without any output from the model before the line warns that it may be stuck. */
export const QUIET_MS = 120_000;
/** Tools (a Lean check, a proof run) may run quietly for long; they warn much later. */
export const QUIET_TOOLS_MS = 10 * 60_000;
/** How much of the live thinking is kept for the popup. */
const KEEP = 4000;

/** What the chat is doing right now, updated from its events: is output still arriving, or is it stuck? */
export type Liveness = {
  /** When this turn started. */
  turnAt: number;
  /** When the current model call or tool batch started. */
  stepAt: number;
  /** The last time anything arrived (a piece of the answer or of the thinking, or a tool's result). */
  outputAt: number;
  /** Characters the model sent in this call, answer and thinking. */
  chars: number;
  /** The model is answering, or its tool calls are running (with how many are left, and which, in order). */
  phase: { kind: "model" } | { kind: "tools"; left: number; of: number; names?: string[] };
  /** The model's thinking in this call, its last part, when the provider sends it. */
  thinking: string;
};

export const freshLiveness = (now = Date.now()): Liveness => ({ turnAt: now, stepAt: now, outputAt: now, chars: 0, phase: { kind: "model" }, thinking: "" });

/** The tool calls in an assistant reply (each is a ```tool block, however the model made it). */
export const toolCallsIn = (text: string) => (text.match(/```tool\b/g) ?? []).length;

/** The tools a reply calls, in order, by name. */
export const toolNamesIn = (text: string) => [...text.matchAll(/```tool\b[\s\S]*?"name"\s*:\s*"([A-Za-z_]+)"/g)].map((m) => m[1]);

/** What a running tool is doing, in words. */
const TOOL_WORDS: [RegExp, string][] = [
  [/^start_proof$/, "Proof run"],
  [/^discovery_start$/, "Proof search over lemmas"],
  [/^construction_search$/, "Construction search"],
  [/^ultramath_/, "Ultramath swarm"],
  [/^verify_lean$/, "Strict verifier"],
  [/^check_statement$/, "Statement check"],
  [/^check_lean$/, "Lean check"],
  [/^search_mathlib$/, "Searching Mathlib"],
  [/^(web_search|fetch_url|http_request)$/, "Reading the web"],
  [/^shell_/, "Running a command"],
  [/^run_agent$/, "Sub-agent"],
  [/^(write_file|read_file|list_files|remove_file)$/, "Files"],
];
export const toolWords = (name?: string) => (name && TOOL_WORDS.find(([re]) => re.test(name))?.[1]) || "Running a tool";

/** The next state after a chat event. */
export function nextLiveness(l: Liveness, e: { type: string; text?: string; content?: string; chars?: number }, now = Date.now()): Liveness {
  if (e.type === "progress") return { ...l, outputAt: now, chars: l.chars + (e.chars ?? 0), phase: { kind: "model" } };
  if (e.type === "delta" || e.type === "thinking") {
    const text = e.text ?? "";
    return {
      ...l,
      outputAt: now,
      chars: l.chars + text.length,
      phase: { kind: "model" },
      thinking: e.type === "thinking" ? (l.thinking + text).slice(-KEEP) : l.thinking,
    };
  }
  if (e.type === "assistant") {
    const n = toolCallsIn(e.content ?? "");
    return { ...l, stepAt: now, outputAt: now, chars: 0, thinking: "", phase: n ? { kind: "tools", left: n, of: n, names: toolNamesIn(e.content ?? "") } : { kind: "model" } };
  }
  if (e.type === "tool") {
    if (l.phase.kind === "tools" && l.phase.left > 1) return { ...l, outputAt: now, phase: { ...l.phase, left: l.phase.left - 1 } };
    // The last tool finished: the model is asked again.
    return { ...l, stepAt: now, outputAt: now, chars: 0, thinking: "", phase: { kind: "model" } };
  }
  return l;
}

const seconds = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
};

/**
 * The line under the chat while it works: what it is doing, for how long, how much the model has sent and when output
 * last arrived, in green while it keeps coming and amber after a long silence. Clicking it opens a small popup with
 * the model's live thinking.
 */
export function LiveStatus({ live, status, model, onStop }: { live: Liveness; status: string; model: string; onStop: () => void }) {
  const [now, setNow] = useState(Date.now());
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const tools = live.phase.kind === "tools";
  const quiet = now - live.outputAt;
  const stuck = quiet > (tools ? QUIET_TOOLS_MS : QUIET_MS);
  const label =
    live.phase.kind === "tools"
      ? `${toolWords(live.phase.names?.[live.phase.of - live.phase.left])}${live.phase.of > 1 ? ` · ${live.phase.of - live.phase.left + 1} of ${live.phase.of}` : ""}`
      : live.thinking
        ? "Thinking"
        : live.chars
          ? "Writing"
          : "Waiting for the model";
  // Mack's own notes ("The model's reply was empty…") go on a line of their own, under the short label.
  const note = status && status !== "Thinking…" && status !== "Thinking" ? status : "";
  const tokens = Math.round(live.chars / 4);
  return (
    <div className="live-wrap">
      <div className={`live-line ${stuck ? "stuck" : ""}`}>
        <span className="live-main">
          <span className="dots">
            <i />
            <i />
            <i />
          </span>
          <b>{label}</b>
        </span>
        <span className="live-sep">·</span>
        <span className="live-num">{seconds(now - live.stepAt)}</span>
        {!tools && tokens > 0 && (
          <>
            <span className="live-sep">·</span>
            <span className="live-num">{tokens.toLocaleString("en-US")} tokens so far</span>
          </>
        )}
        {stuck ? (
          <>
            <span className="live-pill warn" title="A model can think for a while before it sends anything. Mack gives up on a reply that stops for 3 minutes once it has started, or that takes over 20 minutes; Stop ends it now.">no output for {seconds(quiet)} · may be stuck</span>
            <button type="button" className="live-btn" onClick={onStop} title="Stop this turn; then send your message again, or 'continue'">
              <Square size={10} /> Stop
            </button>
          </>
        ) : (
          !tools && <span className="live-pill">{quiet < 3000 ? "output arriving" : `last output ${seconds(quiet)} ago`}</span>
        )}
        <button type="button" className={`live-think ${open ? "on" : ""}`} onClick={() => setOpen(!open)} title="See what the model is thinking right now" aria-expanded={open}>
          <Brain size={13} /> {open ? "Hide thinking" : "Show thinking"}
        </button>
      </div>
      {note && <div className="live-note">{note}</div>}
      {open && <ThinkingPeek live={live} model={model} now={now} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** The popup: the last lines of the model's thinking, following as it streams. */
function ThinkingPeek({ live, model, now, onClose }: { live: Liveness; model: string; now: number; onClose: () => void }) {
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (body.current) body.current.scrollTop = body.current.scrollHeight;
  }, [live.thinking]);
  const tools = live.phase.kind === "tools";
  return (
    <div className="peek fade-in" role="dialog" aria-label="Live thinking">
      <div className="peek-head">
        <Brain size={13} />
        <span>
          Live thinking · <code>{model}</code>
        </span>
        <span className="peek-meta">{live.chars ? `${Math.round(live.chars / 4).toLocaleString("en-US")} tokens · ` : ""}turn {seconds(now - live.turnAt)}</span>
        <button type="button" className="icon-btn" onClick={onClose} title="Close">
          <X size={12} />
        </button>
      </div>
      <div className="peek-body" ref={body}>
        {live.thinking.trim() ? (
          live.thinking.trim()
        ) : (
          <span className="muted">
            {tools
              ? "The model asked for tools and is waiting for them to finish; its thinking for the next step shows here once it starts."
              : live.chars
                ? "This model is not sending its thinking text, only its answer: the token count and the last output time above show it is working."
                : "Nothing from the model yet for this step. If this stays empty for long, it may be stuck."}
          </span>
        )}
      </div>
    </div>
  );
}
