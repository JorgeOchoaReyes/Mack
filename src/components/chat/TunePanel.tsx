import { RotateCcw, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { api, errorText, type Settings } from "../../api";
import { TUNABLE, type Overrides, type TunableKey, type Tuning } from "../../../core/tune";
import { Button } from "../ui";

/** The person's own value of a tunable setting, as the tuning names it. */
function own(settings: Settings, key: TunableKey): string | number | boolean {
  if (key === "leanSeconds") return Math.round(settings.timeoutMs / 1000);
  return (settings as unknown as Record<string, string | number | boolean>)[key];
}

const shown = (v: string | number | boolean) => (v === true ? "on" : v === false ? "off" : String(v));
const KEYS = Object.keys(TUNABLE) as TunableKey[];

/**
 * /tunetoproblem: settings for this chat only. Propose asks the main model once for settings that suit this chat's
 * problem; every value can be edited before Apply, and Reset goes back to the person's own settings.
 */
export function TunePanel({ projectId, sessionId, tuning, settings, onChanged, onClose }: { projectId: string; sessionId?: string; tuning?: Tuning; settings: Settings; onChanged: () => void; onClose: () => void }) {
  // The settings being reviewed: a fresh proposal, or the chat's own tuning opened for editing.
  const [draft, setDraft] = useState<Tuning | null>(null);
  const [busy, setBusy] = useState<"" | "propose" | "apply">("");
  const [error, setError] = useState("");
  const run = async (what: "propose" | "apply", f: () => Promise<void>) => {
    setBusy(what);
    setError("");
    try {
      await f();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy("");
    }
  };
  const propose = () => run("propose", async () => setDraft(await api.proposeTuning(projectId)));
  const apply = (t: Tuning | null) =>
    run("apply", async () => {
      if (!sessionId) throw new Error("Send a first message so this chat exists, then tune it.");
      await api.setTuning(projectId, sessionId, t);
      setDraft(null);
      onChanged();
    });
  const set = (key: TunableKey, value: string | number | boolean) => {
    if (!draft) return;
    const overrides: Overrides = { ...draft.overrides };
    if (value === own(settings, key)) delete overrides[key];
    else overrides[key] = value;
    setDraft({ ...draft, overrides });
  };

  const applied = tuning ? (Object.keys(tuning.overrides) as TunableKey[]) : [];
  return (
    <div className="chat-panel">
      <div className="row gap-sm">
        <SlidersHorizontal size={16} />
        <b>Settings for this chat</b>
        <button className="icon-btn" style={{ marginLeft: "auto" }} onClick={onClose} aria-label="Close">
          <X size={15} />
        </button>
      </div>

      {draft ? (
        <>
          {draft.summary && <p className="small">{draft.summary}</p>}
          <div className="tune-list tune-grid">
            {KEYS.map((k) => {
              const d = TUNABLE[k];
              const mine = own(settings, k);
              const value = draft.overrides[k] ?? mine;
              const changed = k in draft.overrides;
              return (
                <div key={k} className={`tune-row ${changed ? "changed" : ""}`}>
                  <div className="tune-head">
                    <b>{d.label}</b>
                    <span className="tune-edit">
                      <span className="muted small">yours {shown(mine)}</span>
                      {d.kind === "int" ? (
                        <input className="input tune-input" type="number" min={d.min} max={d.max} value={Number(value)} onChange={(e) => set(k, Math.max(d.min, Math.min(d.max, Math.round(Number(e.target.value) || d.min))))} />
                      ) : (
                        <select className="input tune-input" value={shown(value)} onChange={(e) => set(k, d.kind === "bool" ? e.target.value === "on" : e.target.value)}>
                          {(d.kind === "bool" ? ["on", "off"] : d.values).map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      )}
                    </span>
                  </div>
                  {changed && draft.why[k] && <div className="muted small">{draft.why[k]}</div>}
                </div>
              );
            })}
          </div>
          <p className="muted small">Applies to this chat only, and the proof runs it starts. Every other chat keeps your settings.</p>
          <div className="row gap-sm tune-actions">
            <Button size="sm" variant="primary" loading={busy === "apply"} onClick={() => void apply(draft)}>
              Apply to this chat
            </Button>
            <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => setDraft(null)}>
              Cancel
            </Button>
          </div>
        </>
      ) : tuning ? (
        <>
          {tuning.summary && <p className="small">{tuning.summary}</p>}
          {applied.length ? (
            <div className="tune-list">
              {applied.map((k) => (
                <div key={k} className="tune-row">
                  <div className="tune-head">
                    <b>{TUNABLE[k].label}</b>
                    <span className="muted small">
                      yours {shown(own(settings, k))} → <b className="tune-value">{shown(tuning.overrides[k]!)}</b>
                    </span>
                  </div>
                  {tuning.why[k] && <div className="muted small">{tuning.why[k]}</div>}
                </div>
              ))}
            </div>
          ) : (
            <p className="muted small">This chat is tuned, but every value matches your settings.</p>
          )}
          <p className="muted small">In use for this chat and the proof runs it starts.</p>
          <div className="row gap-sm">
            <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => setDraft(tuning)}>
              Edit
            </Button>
            <Button size="sm" variant="secondary" loading={busy === "propose"} onClick={() => void propose()}>
              <Sparkles size={13} /> Propose again
            </Button>
            <Button size="sm" variant="secondary" loading={busy === "apply"} onClick={() => void apply(null)}>
              <RotateCcw size={13} /> Reset to my settings
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="muted small">This chat uses your settings. Mack can propose settings that suit this problem: thinking levels, attempts, splitting, the Lean deadline. You review and edit them before they apply, and they apply to this chat only.</p>
          <div className="row gap-sm">
            <Button size="sm" variant="primary" loading={busy === "propose"} onClick={() => void propose()}>
              <Sparkles size={13} /> Propose settings for this problem
            </Button>
          </div>
        </>
      )}
      {error && <div className="notice notice-bad small">{error}</div>}
    </div>
  );
}
