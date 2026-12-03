import { History, AlarmClock, BookOpen, BookOpenCheck, Bot, Calculator, ChevronRight, FileCheck2, FileCode, FileText, GitPullRequest, Globe, MessagesSquare, Network, Route, Rows3, Shapes, Terminal, Users, CircleCheck, CircleDashed, CircleDot, CircleSlash, Lightbulb, OctagonAlert, PenLine, ShieldCheck, Sparkles, X, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { api, type ChatWire, type SavedWalkthrough, type Plan, type PlanStep, type Proved, type StepKind, type StepStatus, type StepVia } from "../api";
import { ProofPathView } from "./ProofPathView";
import { ShareProofDialog } from "./ShareProofDialog";
import { timeAgo } from "./ui";

/** Each kind of step, said the way a newcomer would say it. */
const KIND: Record<StepKind, { label: string; icon: LucideIcon; hint: string }> = {
  lean: { label: "Prove in Lean", icon: ShieldCheck, hint: "Lean is a proof checker: a computer checks every line, so a verified step is certain, not taken on trust." },
  read: { label: "Read", icon: BookOpen, hint: "Find out what mathematicians already know: papers, books, known results." },
  compute: { label: "Compute", icon: Calculator, hint: "Try examples or search with a program. Evidence, not proof." },
  think: { label: "Think", icon: Lightbulb, hint: "Work out an idea: a reduction, a special case, a way in." },
  write: { label: "Write up", icon: PenLine, hint: "Put what we found into words, with what is and is not proved." },
};

/** The Mack feature a step uses, and what it is, for someone who has not met it yet. */
const VIA: Record<StepVia, { label: string; icon: LucideIcon; hint: string }> = {
  chat: { label: "In the chat", icon: MessagesSquare, hint: "Worked out in the conversation with you." },
  web: { label: "Web & papers", icon: Globe, hint: "Searches the web and reads papers and PDFs, and saves notes in the problem folder." },
  python: { label: "Python", icon: Terminal, hint: "Runs a program on your computer to test examples or search numerically. Evidence, not proof." },
  construction: { label: "Construction search", icon: Shapes, hint: "Evolves programs that build an object, such as a counterexample or a better configuration, scored by an evaluator. Evidence, not proof." },
  lean_check: { label: "Lean statement", icon: FileCheck2, hint: "Writes the exact claim in Lean and checks it compiles, so everyone agrees what is being proved." },
  proof_run: { label: "Proof run", icon: Network, hint: "The model tries to prove one Lean statement; Lean's verifier decides. Shown under Proof attempts." },
  proof_search: { label: "Proof search", icon: Rows3, hint: "A long search for proofs of several Lean statements at once. Shown under Proof searches." },
  ultramath: { label: "Ultramath swarm", icon: Users, hint: "Several AI agents attack one hard question from different directions, sharing what they find." },
  agents: { label: "Helper agent", icon: Bot, hint: "A helper does a side task in parallel, like reading one paper." },
  reminder: { label: "Check back later", icon: AlarmClock, hint: "Long work runs on its own; the assistant comes back to it when it is due." },
  pull_request: { label: "Pull request", icon: GitPullRequest, hint: "Publishes finished work to GitHub for review." },
};

const STATUS: Record<StepStatus, { label: string; icon: LucideIcon }> = {
  todo: { label: "To do", icon: CircleDashed },
  doing: { label: "In progress", icon: CircleDot },
  done: { label: "Done", icon: CircleCheck },
  stuck: { label: "Stuck", icon: OctagonAlert },
  dropped: { label: "Dropped", icon: CircleSlash },
};

/** The first sentence of a passage: what the outlook says when it is folded. */
function firstSentence(text: string): string {
  const m = /^.*?[.!?](\s|$)/s.exec(text);
  return (m ? m[0] : text).trim();
}

/**
 * The problem's plan beside the chat, short by default: the goal, a one-line outlook and one line per step.
 * Everything else (the full outlook, why a step matters, what came of it) opens on a click.
 */
export function PlanView({ projectId, onAsk, onClose, onOpenInProve, onOpenRun, onShowMe, savedKey, onOpenWalkthroughs, paperRequest, onPaperStarted }: { projectId: string; onAsk: (text: string) => void; onClose: () => void; onOpenInProve?: (path: string) => void; onOpenRun?: (id: string) => void; onShowMe?: (file: string, savedId?: string) => void; savedKey?: number; onOpenWalkthroughs?: () => void; paperRequest?: number; onPaperStarted?: () => void }) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [goalOpen, setGoalOpen] = useState(false);
  const [openSteps, setOpenSteps] = useState<Set<string>>(new Set());
  const [showFinished, setShowFinished] = useState(false);
  const [showDead, setShowDead] = useState(false);
  const [pathOf, setPathOf] = useState<Proved | null>(null);
  const [shareOf, setShareOf] = useState<Proved | null>(null);
  const writePaper = async () => {
    setPaper({ busy: true });
    try {
      setPaper({ busy: false, done: await api.writePaper(projectId) });
    } catch (e) {
      setPaper({ busy: false, error: e instanceof Error ? e.message : String(e) });
    }
  };
  // The chat's /paper command: each new request starts one.
  useEffect(() => {
    if (!paperRequest) return;
    onPaperStarted?.();
    void writePaper();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paperRequest]);
  // The Proved list folds like the finished steps; it starts folded once it is long, and the choice is kept per problem.
  const foldKey = `mack.plan.provedOpen.${projectId}`;
  const [provedChoice, setProvedChoice] = useState<boolean | null>(() => {
    try {
      const v = localStorage.getItem(foldKey);
      return v === null ? null : v === "1";
    } catch {
      return null;
    }
  });
  const setProvedOpen = (open: boolean) => {
    setProvedChoice(open);
    try {
      localStorage.setItem(foldKey, open ? "1" : "0");
    } catch {
      // Storage unavailable: the choice lasts until the panel closes.
    }
  };
  const [paper, setPaper] = useState<{ busy: boolean; error?: string; done?: Awaited<ReturnType<typeof api.writePaper>> }>({ busy: false });
  // Each proved result is one line until opened: its statement, where it came from and the rest of its actions.
  const [openProved, setOpenProved] = useState<Set<string>>(new Set());
  const toggleProved = (file: string) =>
    setOpenProved((prev) => {
      const next = new Set(prev);
      if (next.has(file)) next.delete(file);
      else next.add(file);
      return next;
    });
  // Walkthroughs kept in the problem folder, to review again.
  const [saved, setSaved] = useState<SavedWalkthrough[]>([]);
  const [showSaved, setShowSaved] = useState(false);
  useEffect(() => {
    let live = true;
    void api.showmeList(projectId).then((l) => live && setSaved(l)).catch(() => live && setSaved([]));
    return () => {
      live = false;
    };
  }, [projectId, savedKey, plan?.updatedAt]);

  useEffect(() => {
    let live = true;
    void api.getPlan(projectId).then((p) => live && setPlan(p)).catch(() => live && setPlan(null));
    const off = api.onChatEvent((w: ChatWire) => {
      if ("plan" in w && w.projectId === projectId) setPlan(w.plan);
    });
    return () => {
      live = false;
      off();
    };
  }, [projectId]);

  const toggle = (id: string) =>
    setOpenSteps((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const steps = plan?.steps ?? [];
  const counted = steps.filter((s) => s.status !== "dropped");
  const done = counted.filter((s) => s.status === "done").length;
  const verified = steps.filter((s) => s.verified).length;
  const finished = steps.filter((s) => s.status === "done" || s.status === "dropped");
  const ahead = steps.filter((s) => s.status !== "done" && s.status !== "dropped");
  const proved = [...(plan?.proved ?? [])].reverse();
  const provedOpen = provedChoice ?? proved.length <= 4;
  const empty = !plan || (!plan.goal && !steps.length && !proved.length && !saved.length);

  return (
    <aside className="plan">
      {pathOf && <ProofPathView projectId={projectId} proved={pathOf} onClose={() => setPathOf(null)} onOpenInProve={onOpenInProve} onOpenRun={onOpenRun} />}
      {shareOf && <ShareProofDialog projectId={projectId} proved={shareOf} onClose={() => setShareOf(null)} />}
      {(paper.busy || paper.error || paper.done) && (
        <div className="plan-paper">
          {paper.busy && <div className="notice small">Writing a paper of what Lean verified…</div>}
          {paper.error && <div className="notice notice-bad small">{paper.error}</div>}
          {paper.done && (
            <div className="notice notice-ok small">
              <b>{paper.done.title}</b>: {paper.done.results} verified result{paper.done.results === 1 ? "" : "s"}, ${paper.done.usd.toFixed(2)}.{" "}
              {paper.done.pdf && (
                <button className="link small" onClick={() => void api.openPaper(projectId, paper.done!.pdf!)}>
                  Open PDF
                </button>
              )}{" "}
              <button className="link small" onClick={() => void api.openPaper(projectId, paper.done!.tex)}>
                Open .tex
              </button>
              {!paper.done.pdf && (
                <div>{paper.done.buildError ? `The PDF did not build with ${paper.done.engine}: ${paper.done.buildError}` : "No LaTeX is installed, so there is no PDF: compile the .tex with Tectonic, XeLaTeX or Overleaf."}</div>
              )}
              {paper.done.unmentioned.length > 0 && <div>Not named in the text (only in the appendix): {paper.done.unmentioned.join(", ")}.</div>}
            </div>
          )}
        </div>
      )}
      <div className="plan-head">
        <span className="plan-head-title">Plan</span>
        {counted.length > 0 && (
          <>
            <span className="plan-head-count" title={verified ? `${verified} step${verified === 1 ? "" : "s"} checked by Lean` : undefined}>
              {done}/{counted.length} done{verified ? ` · ${verified}` : ""}
              {verified > 0 && <ShieldCheck size={11} className="ok" style={{ marginLeft: 2, verticalAlign: -1 }} />}
            </span>
            <div className="plan-bar">
              <span style={{ width: `${(done / counted.length) * 100}%` }} />
            </div>
          </>
        )}
        {(steps.length > 0 || !!plan?.goal || proved.length > 0) && (
          <button
            className="link small"
            title="Empty the plan: its goal, steps and Proved list. The Lean files stay in the problem folder."
            style={counted.length ? undefined : { marginLeft: "auto" }}
            onClick={async () => {
              if (!window.confirm("Clear this plan? Its goal, every step and the Proved list are removed. The Lean files stay in the problem folder.")) return;
              setPlan(await api.clearPlan(projectId));
            }}
          >
            Clear
          </button>
        )}
        <button className="icon-btn" title="Hide the plan" onClick={onClose} style={counted.length || steps.length || plan?.goal || proved.length ? undefined : { marginLeft: "auto" }}>
          <X size={14} />
        </button>
      </div>

      {empty ? (
        <div className="plan-empty">
          <Sparkles size={18} className="accent" />
          <p>No plan yet. Tell the assistant about the problem: it writes down the goal, says honestly how hard it is, and breaks the work into steps you can follow here.</p>
          <button className="link small" onClick={() => onAsk("Make a plan for this problem: explain it in plain words, tell me honestly how hard it is and what is already known, and break the work into steps.")}>
            Ask for a plan
          </button>
        </div>
      ) : (
        <div className="plan-body">
          {plan.goal && (
            <button className={`plan-goal ${goalOpen ? "" : "clamped"}`} title={goalOpen ? undefined : "Show all"} onClick={() => setGoalOpen(!goalOpen)}>
              {plan.goal}
            </button>
          )}
          {plan.outlook && (
            <details className="plan-outlook">
              <summary>
                <ChevronRight size={13} className="chev" />
                <span>
                  <b>Where we stand: </b>
                  {firstSentence(plan.outlook)}
                </span>
              </summary>
              {plan.outlook !== firstSentence(plan.outlook) && <p>{plan.outlook.slice(firstSentence(plan.outlook).length).trim()}</p>}
            </details>
          )}

          <RouteCard plan={plan} onAsk={onAsk} />

          {proved.length > 0 && (
            <section className="plan-proved" aria-label="Proved by Lean">
              <button
                className="plan-proved-head"
                aria-expanded={provedOpen}
                title={`A Lean verifier checked each of these proofs line by line; Mack records them from the verifier itself. Click to ${provedOpen ? "fold" : "show"} the list.`}
                onClick={() => setProvedOpen(!provedOpen)}
              >
                <ChevronRight size={12} className="chev" style={{ transform: provedOpen ? "rotate(90deg)" : undefined }} />
                <ShieldCheck size={13} /> Proved by Lean <span className="plan-proved-count">{proved.length}</span>
              </button>
              <div className="plan-proved-bar">
                {onShowMe && proved.length > 1 && (
                  <button className="plan-pill" title="One guided walkthrough that connects every result here into the full answer, with a map of how they depend on each other" onClick={() => onShowMe("*")}>
                    <BookOpenCheck size={12} /> Whole proof
                  </button>
                )}
                <button
                  className="plan-pill"
                  disabled={paper.busy}
                  title="Write a LaTeX paper whose theorems are exactly these results, with every Lean proof in an appendix. Uses the chat's model; a PDF too when LaTeX is installed."
                  onClick={() => void writePaper()}
                >
                  <FileText size={12} /> {paper.busy ? "Writing…" : "Write paper"}
                </button>
              </div>
              {provedOpen && <ul>
                {proved.map((x) => {
                  const open = openProved.has(x.file);
                  return (
                    <li key={x.file} className={open ? "open" : ""}>
                      <div className="plan-proved-row">
                        <button className="plan-proved-toggle" aria-expanded={open} title={open ? "Show less" : "Show the statement, where it came from, and more actions"} onClick={() => toggleProved(x.file)}>
                          <ChevronRight size={12} className="chev" />
                          <code>{x.theorem ?? x.file.split("/").pop()}</code>
                        </button>
                        {onShowMe && (
                          <button className="icon-btn plan-showme" aria-label={`Show me ${x.theorem ?? x.file}`} title="Show me: a guided walk through this proof, step by step, with pictures" onClick={() => onShowMe(x.file)}>
                            <BookOpenCheck size={14} />
                          </button>
                        )}
                      </div>
                      <div className={`plan-proved-what ${open ? "" : "clamp"}`}>{x.summary ?? x.file}</div>
                      {open && (
                        <>
                          <div className="plan-proved-meta muted">
                            {x.file} · {x.how === "proof_run" ? `proof run ${x.proof ?? ""}` : "checked in the chat"} · {timeAgo(x.at)}
                          </div>
                          <div className="plan-proved-actions">
                            {onOpenInProve && (
                              <button className="link small" title={`Open ${x.file} in the Lean editor`} onClick={() => onOpenInProve(x.file)}>
                                <FileCode size={11} /> Open
                              </button>
                            )}
                            <button className="link small" title="See every attempt, Lean check and verdict on the way to this proof" onClick={() => setPathOf(x)}>
                              <Route size={11} /> How it got there
                            </button>
                            <button className="link small" onClick={() => onAsk(`Explain in plain words what ${x.theorem ?? x.file} (in ${x.file}) proves: what it says with a small example, how it answers my question, how the proof works, and what is still not proved.`)}>
                              <MessagesSquare size={11} /> Explain
                            </button>
                            <button className="link small" title="Open a pull request that adds this proof to the community proofs in the Mack repo" onClick={() => setShareOf(x)}>
                              <Users size={11} /> Share
                            </button>
                          </div>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>}
            </section>
          )}

          {onOpenWalkthroughs && saved.length > 0 ? (
            <button className="plan-group plan-walkthroughs-link" title="Every walkthrough written for this problem, earlier versions included, on the Walkthroughs screen" onClick={onOpenWalkthroughs}>
              <History size={12} /> Saved walkthroughs ({saved.length})
              <ChevronRight size={12} className="plan-go" />
            </button>
          ) : onShowMe && saved.length > 0 && (
            <section className="plan-saved" aria-label="Saved walkthroughs">
              <button className="plan-group" onClick={() => setShowSaved(!showSaved)} title="Every Show me walkthrough written for this problem is kept in its folder (.mack/showme/), including earlier versions">
                <ChevronRight size={12} style={{ transform: showSaved ? "rotate(90deg)" : undefined }} />
                <History size={12} /> Saved walkthroughs ({saved.length})
              </button>
              {showSaved && (
                <ul className="plan-saved-list">
                  {saved.map((w) => (
                    <li key={w.id}>
                      <button className="plan-saved-row" title={w.idea} onClick={() => onShowMe(w.file, w.id)}>
                        <BookOpenCheck size={12} className="accent" />
                        <span className="plan-saved-name">{w.file === "*" ? "The whole proof" : <code>{w.theorem ?? w.file.split("/").pop()}</code>}</span>
                        <span className="muted small">
                          {w.steps} steps · {timeAgo(w.createdAt)}
                          {w.current ? "" : " · earlier proof"}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <ol className="plan-steps">
            {ahead.map((s) => (
              <Step key={s.id} step={s} open={openSteps.has(s.id)} onToggle={() => toggle(s.id)} />
            ))}
          </ol>

          {finished.length > 0 && (
            <>
              <button className="plan-group" onClick={() => setShowFinished(!showFinished)}>
                <ChevronRight size={12} style={{ transform: showFinished ? "rotate(90deg)" : undefined }} />
                Done ({finished.length})
              </button>
              {showFinished && (
                <ol className="plan-steps">
                  {finished.map((s) => (
                    <Step key={s.id} step={s} open={openSteps.has(s.id)} onToggle={() => toggle(s.id)} />
                  ))}
                </ol>
              )}
            </>
          )}

          {(plan.deadEnds?.length ?? 0) > 0 && (
            <>
              <button className="plan-group" title="Approaches that were tried and did not work, and why. The assistant reads this list every turn and does not repeat them as they were." onClick={() => setShowDead(!showDead)}>
                <ChevronRight size={12} style={{ transform: showDead ? "rotate(90deg)" : undefined }} />
                Tried and failed ({plan.deadEnds!.length})
              </button>
              {showDead && (
                <ul className="plan-dead">
                  {[...plan.deadEnds!].reverse().map((d) => (
                    <li key={d.what}>
                      <b>{d.what}</b>
                      {d.why && <span className="muted"> — {d.why}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {plan.updatedAt > 0 && <div className="muted small" style={{ paddingLeft: 8 }}>Updated {timeAgo(plan.updatedAt)}</div>}
        </div>
      )}
    </aside>
  );
}

function Step({ step, open, onToggle }: { step: PlanStep; open: boolean; onToggle: () => void }) {
  const kind = KIND[step.kind];
  const via = step.via && step.via !== "chat" ? VIA[step.via] : undefined;
  const RowIcon = via?.icon ?? kind.icon;
  const status = STATUS[step.status];
  return (
    <li className={`plan-step status-${step.status} ${open ? "open" : ""}`}>
      <button className="plan-step-row" onClick={onToggle} aria-expanded={open} title={open ? undefined : step.title}>
        <status.icon size={15} className="plan-step-status" aria-label={status.label} />
        <span className="plan-step-title">{step.title}</span>
        <span className="plan-step-icons">
          {step.role && (
            <span className={`plan-role role-${step.role}`} title={step.role === "route" ? "A piece of the full solution: the problem is solved once every route step is done" : "Real progress, but it does not finish the problem on its own"}>
              {step.role === "route" ? "route" : "partial"}
            </span>
          )}
          {step.verified ? <ShieldCheck size={13} className="is-verified" aria-label="Verified by Lean" /> : <RowIcon size={13} className={step.kind === "lean" ? "is-lean" : ""} aria-label={via?.label ?? kind.label} />}
        </span>
      </button>
      {open && (
        <div className="plan-step-detail">
          <div className="plan-step-meta">
            <span className={`plan-kind kind-${step.kind}`} title={kind.hint}>
              <kind.icon size={11} /> {kind.label}
            </span>
            {via && (
              <span className="plan-kind plan-via" title={via.hint}>
                <via.icon size={11} /> {via.label}
              </span>
            )}
            {step.verified ? (
              <span className="plan-verified" title="A Lean verifier accepted this proof: it is machine-checked.">
                <ShieldCheck size={11} /> Verified by Lean
              </span>
            ) : (
              <span className="muted">{status.label}</span>
            )}
          </div>
          <div className="muted small">{via?.hint ?? kind.hint}</div>
          {step.why && (
            <div>
              <div className="plan-detail-label">Why</div>
              <div className="plan-step-why">{step.why}</div>
            </div>
          )}
          {step.result && (
            <div>
              <div className="plan-detail-label">What came of it</div>
              <div className="plan-step-result">{step.result}</div>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * Whether the plan can solve the problem: the route's progress when doing every route step solves it, or the gap no
 * step covers yet. Shown under the outlook, so the person sees it before the steps.
 */
/** What the scope buttons send: the first scoping of a plan, and a re-check of one that has a route. */
const SCOPE_ASK =
  "Scope the plan by what solves the problem: mark which steps are on the route to a full solution and which are only partial progress, and say whether the route solves the problem or what the gap is. Then carry on.";
const RESCOPE_ASK =
  "Re-check the plan's route: given what we have proved and learned, does doing every route step still solve the problem, or what exactly is the gap now? Update the step roles and the route, then carry on.";

function RouteCard({ plan, onAsk }: { plan: Plan; onAsk: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  const route = plan.steps.filter((s) => s.role === "route" && s.status !== "dropped");
  const partial = plan.steps.filter((s) => s.role === "partial" && s.status !== "dropped");
  const done = (xs: PlanStep[]) => xs.filter((s) => s.status === "done").length;
  if (!plan.route && !route.length) {
    if (!plan.steps.length) return null;
    return (
      <div className="plan-route unknown" title="The assistant sets this when it scopes the plan: which steps make up a full solution, and what is missing">
        <Route size={13} /> <span>The plan does not say yet whether it solves the problem.</span>
        <button className="plan-route-ask" onClick={() => onAsk(SCOPE_ASK)} title="Ask the assistant to mark the route to a full solution and the gap">
          Scope it
        </button>
      </div>
    );
  }
  const complete = plan.route?.complete === true;
  const n = route.length;
  const k = done(route);
  return (
    <section className={`plan-route ${complete ? "complete" : "gap"}`} aria-label="To solve it">
      <button className="plan-route-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Route size={13} />
        <span className="plan-route-title">
          <b>To solve it: </b>
          {complete ? (n ? `${k} of ${n} route step${n === 1 ? "" : "s"} done` : "a full route") : "no full route yet"}
        </span>
        <ChevronRight size={12} className="chev" style={{ transform: open ? "rotate(90deg)" : undefined }} />
      </button>
      {complete && n > 0 && (
        <div className="plan-route-bar" aria-hidden>
          <span style={{ width: `${(k / n) * 100}%` }} />
        </div>
      )}
      {!complete && <div className="plan-route-gap">{plan.route?.gap ?? "The plan has not said what is missing."}</div>}
      {open && (
        <div className="plan-route-detail">
          <div className="muted small">
            {complete
              ? "If every route step below succeeds, the problem is solved: the last one assembles the main theorem."
              : "Even if every step succeeds, the problem stays open until the gap above is closed."}
          </div>
          {route.length > 0 && (
            <ul>
              {route.map((s) => (
                <li key={s.id} className={s.status === "done" ? "done" : ""}>
                  {s.status === "done" ? <CircleCheck size={12} /> : <CircleDashed size={12} />} {s.title}
                </li>
              ))}
            </ul>
          )}
          {partial.length > 0 && (
            <div className="muted small">
              Partial results: {done(partial)} of {partial.length} done.
            </div>
          )}
          <button className="plan-route-ask" onClick={() => onAsk(RESCOPE_ASK)} title="Ask the assistant to re-check whether the route still solves the problem and what the gap is now">
            Re-check the route
          </button>
        </div>
      )}
    </section>
  );
}
