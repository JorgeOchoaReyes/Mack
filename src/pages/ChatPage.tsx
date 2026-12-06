import { UltramathView } from "../components/UltramathView";
import type { Proved, RunEvent, SwarmRecord } from "../api";
import { AlarmClock, ArrowDown, CircleAlert, CircleDollarSign, Cpu, Cloud, CloudDownload, CloudUpload, Brain, Check, ChevronRight, PanelLeftClose, PanelLeftOpen, Rocket, Users, Download, ExternalLink, GitCompare, GitPullRequest, KeyRound, FolderPlus, ListChecks, MessageSquarePlus, ShieldAlert, ShieldCheck, Terminal, Trash2, Wrench, X } from "lucide-react";
import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  api,
  errorText,
  type ChangedFile,
  type ChatSession,
  type Finding,
  type ChatWire,
  type Health,
  type PendingApproval,
  type Project,
  type PullRequest,
  type ReasoningEffort,
  type SessionSummary,
  type Settings,
  type StoredMessage,
  type ToolOutcome,
  type ToolSpec,
} from "../api";
import { CodeEditor } from "../components/CodeEditor";
import { Activity } from "../components/chat/Activity";
import { TunePanel } from "../components/chat/TunePanel";
import { freshLiveness, LiveStatus, nextLiveness, type Liveness } from "../components/chat/LiveStatus";
import { Composer, type SlashCommand } from "../components/chat/Composer";
import { Markdown, splitChoices, visible } from "../components/chat/Markdown";
import { Logo } from "../components/Logo";
import { PlanView } from "../components/PlanView";
import type { PlanStep } from "../../core/chat/plan";
import { ShowMe } from "../components/ShowMe";
import { Resizer, usePanelWidth } from "../components/Resizer";
import { formatUsd, priceFor } from "../../core/model/metered";
import { providerInfo } from "../../core/model/providers";
import { EFFORT_LABELS } from "../../core/model/provider";
import { Badge, Button, Spinner, timeAgo, Toggle } from "../components/ui";

type Props = {
  /** The active project, chosen in the sidebar for every screen. */
  project: Project | null;
  hasProjects: boolean;
  /** Resolves to an error message, or "" when the project was created. */
  onCreateProject: (name: string) => Promise<string>;
  /** A message another screen handed over, put in the composer. */
  incomingDraft: { text: string; n: number } | null;
  /** Open a project .lean file on the Prove screen. */
  onOpenInProve: (path: string) => void;
  /** Open one proof run on the Proof attempts screen. */
  onOpenRun?: (id: string) => void;
  health: Health | null;
  settings: Settings;
  saveSettings: (s: Partial<Settings>) => Promise<void>;
  onGoSetup: () => void;
  /** The problem as the person first described it: sent as the first message of a new problem. */
  firstMessage?: string;
  /** Go to the Walkthroughs screen. */
  onOpenWalkthroughs?: () => void;
  onFirstMessageUsed?: () => void;
};

const PLAN_KEY = "mack.planOpen";

const HISTORY_KEY = "mack.chatHistoryOpen";

function historyOpenAtStart(): boolean {
  try {
    return localStorage.getItem(HISTORY_KEY) !== "0";
  } catch {
    return true;
  }
}

function planOpenAtStart(): boolean {
  try {
    return localStorage.getItem(PLAN_KEY) !== "0";
  } catch {
    return true;
  }
}

const EFFORTS: ReasoningEffort[] = ["off", "on", "low", "medium", "high", "xhigh"];

export function ChatPage({ project, hasProjects, onCreateProject, incomingDraft, onOpenInProve, onOpenRun, health, settings, saveSettings, onGoSetup, firstMessage, onFirstMessageUsed, onOpenWalkthroughs }: Props) {
  const projectId = project?.id ?? "";
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [session, setSession] = useState<ChatSession | null>(null);
  // What the person is typing lives outside this page's state: a keystroke re-renders only the message box, never the
  // conversation, plan and chat list around it (slow in a long chat).
  const draftStore = useDraftStore();
  const setDraft = draftStore.set;
  const [files, setFiles] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [streaming, setStreaming] = useState("");
  // Streamed text reaches the screen at most once a frame: a fast model sends many small pieces a second.
  const pendingDelta = useRef("");
  const deltaFrame = useRef(0);
  const addDelta = (text: string) => {
    pendingDelta.current += text;
    if (deltaFrame.current) return;
    deltaFrame.current = requestAnimationFrame(() => {
      deltaFrame.current = 0;
      const t = pendingDelta.current;
      pendingDelta.current = "";
      setStreaming((s) => s + t);
    });
  };
  const resetStreaming = () => {
    if (deltaFrame.current) cancelAnimationFrame(deltaFrame.current);
    deltaFrame.current = 0;
    pendingDelta.current = "";
    setStreaming("");
  };
  const [status, setStatus] = useState("");
  // Whether the model is still sending anything (the live line and its thinking popup), at most once a frame.
  const liveRef = useRef<Liveness>(freshLiveness());
  const [live, setLive] = useState<Liveness>(liveRef.current);
  const liveFrame = useRef(0);
  const touchLive = (e: Parameters<typeof nextLiveness>[1] | "reset") => {
    liveRef.current = e === "reset" ? freshLiveness() : nextLiveness(liveRef.current, e);
    if (liveFrame.current) return;
    liveFrame.current = requestAnimationFrame(() => {
      liveFrame.current = 0;
      setLive(liveRef.current);
    });
  };
  // A turn that starts on its own (Autopilot, a reminder) starts the live line afresh too.
  useEffect(() => {
    if (busy) touchLive("reset");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy]);
  /** Bumped by /paper: the plan panel writes the paper and shows its progress. */
  const [paperRequest, setPaperRequest] = useState(0);
  const [error, setError] = useState("");
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [approvals, setApprovals] = useState<PendingApproval[]>([]);
  const [panel, setPanel] = useState<"none" | "memory" | "tools" | "review" | "swarms" | "cloud" | "models" | "cost" | "tune">("none");
  const [secretMarks, setSecretMarks] = useState<Record<number, Finding[]>>({});
  const [planOpen, setPlanOpenState] = useState(planOpenAtStart);
  /** The list of chats at the left; folded to a narrow rail when closed. */
  const [historyOpen, setHistoryOpenState] = useState(historyOpenAtStart);
  const setHistoryOpen = (v: boolean) => {
    setHistoryOpenState(v);
    try {
      localStorage.setItem(HISTORY_KEY, v ? "1" : "0");
    } catch {
      // Only a remembered layout.
    }
  };
  /** Auto mode for the chat the next message starts, before it exists. */
  const [newChatAuto, setNewChatAuto] = useState(settings.autopilotNewChats);
  /** Why auto mode last paused, shown until the person acts. */
  const [autoNote, setAutoNote] = useState("");
  const [sideWidth, setSideWidth] = usePanelWidth("mack.chatSideWidth", 240, 160, 420);
  const [planWidth, setPlanWidth] = usePanelWidth("mack.planWidth", 320, 220, 640);
  // The saved widths give way when the window is narrow, so the conversation always keeps room.
  const chatBox = useRef<HTMLDivElement>(null);
  const [boxWidth, setBoxWidth] = useState(0);
  useEffect(() => {
    const el = chatBox.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBoxWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const MAIN_MIN = 380;
  const RAIL = 48;
  let sideShown = historyOpen ? sideWidth : RAIL;
  let planShown = planOpen ? planWidth : 0;
  if (boxWidth > 0) {
    let over = sideShown + planShown + MAIN_MIN - boxWidth;
    if (over > 0 && planOpen) {
      const cut = Math.min(over, planShown - 220);
      planShown -= Math.max(0, cut);
      over -= Math.max(0, cut);
    }
    if (over > 0 && historyOpen) sideShown = Math.max(160, sideShown - over);
  }
  const setPlanOpen = (v: boolean) => {
    setPlanOpenState(v);
    try {
      localStorage.setItem(PLAN_KEY, v ? "1" : "0");
    } catch {
      // Only a remembered layout.
    }
  };
  const scroller = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<ChatSession | null>(null);
  sessionRef.current = session;

  const ready = !!health && health.keySource !== "none" && !!health.model;

  const [newName, setNewName] = useState("");
  const [projectError, setProjectError] = useState("");
  const create = async (name: string) => {
    const err = await onCreateProject(name);
    setProjectError(err);
    if (!err) setNewName("");
  };

  useEffect(() => {
    if (incomingDraft) setDraft(incomingDraft.text);
  }, [incomingDraft?.n]);

  // A busy chat sends an event per tool call: reloads run one at a time, a burst becomes one more reload, and messages
  // that did not change keep their objects, so their rendering is reused.
  const reloading = useRef<{ running: boolean; again: boolean }>({ running: false, again: false });
  const reloadSession = useCallback(async () => {
    if (reloading.current.running) {
      reloading.current.again = true;
      return;
    }
    reloading.current.running = true;
    try {
      do {
        reloading.current.again = false;
        const cur = sessionRef.current;
        if (!cur) break;
        const s = await api.getSession(cur.projectId, cur.id);
        if (s && sessionRef.current?.id === s.id) setSession((old) => ({ ...s, messages: keepSame(old?.id === s.id ? old.messages : [], s.messages) }));
      } while (reloading.current.again);
    } finally {
      reloading.current.running = false;
    }
  }, []);

  useEffect(() => {
    void api.listApprovals().then(setApprovals);
  }, []);

  useEffect(() => {
    setSession(null);
    setSuggestion(null);
    if (projectId) {
      void api.listSessions(projectId).then(setSessions);
      if (settings.suggestions) void api.suggestStart().then((s) => !sessionRef.current && setSuggestion(s));
    } else setSessions([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  useEffect(
    () =>
      api.onChatEvent((w: ChatWire) => {
        if ("approval" in w) return setApprovals((a) => [...a, w.approval]);
        if ("approvalDone" in w) return setApprovals((a) => a.filter((x) => x.id !== w.approvalDone));
        if ("plan" in w) return;
        const cur = sessionRef.current;
        const mine = cur?.id === w.sessionId;
        if ("autoStopped" in w) {
          if (mine) setAutoNote(w.autoStopped);
          return;
        }
        if ("suggestion" in w) {
          if (mine) setSuggestion(w.suggestion);
          return;
        }
        if ("changed" in w) {
          if (mine) void reloadSession();
          if (cur) void api.listSessions(cur.projectId).then(setSessions);
          return;
        }
        const e = w.event;
        if (!mine) {
          if (e.type === "done" && cur) void api.listSessions(cur.projectId).then(setSessions);
          return;
        }
        if (e.type === "delta" || e.type === "thinking" || e.type === "progress" || e.type === "assistant" || e.type === "tool") touchLive(e);
        if (e.type === "thinking" || e.type === "progress") return;
        if (e.type === "delta") return addDelta(e.text);
        if (e.type === "spend")
          return setSession((cur2) =>
            cur2 && cur2.id === w.sessionId ? { ...cur2, costUsd: e.usd, ...(e.byModel ? { costByModel: e.byModel } : {}), ...(e.proofs ? { proofCostByModel: e.proofs } : {}) } : cur2,
          );
        if (e.type === "status") return setStatus(e.message);
        if (e.type === "error") setError(e.message);
        if (e.type === "assistant" || e.type === "tool") {
          resetStreaming();
          setBusy(true);
        }
        if (e.type === "done") {
          setBusy(false);
          resetStreaming();
          setStatus("");
          if (cur) void api.listSessions(cur.projectId).then(setSessions);
        }
        void reloadSession();
      }),
    [reloadSession],
  );

  // The chat follows new text only while the person is at the bottom: scrolling up to read stops it, and coming back
  // down (or sending a message, or opening another chat) starts it again.
  const pinned = useRef(true);
  const [following, setFollowing] = useState(true);
  const toBottom = useCallback(() => {
    pinned.current = true;
    setFollowing(true);
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, []);
  useEffect(() => {
    // Instant, not smooth: a smooth scroll trails fast streaming text, and its in-between positions would read as the person scrolling up.
    if (pinned.current) scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "instant" });
  }, [session?.messages.length, approvals.length, streaming]);
  useEffect(toBottom, [session?.id, toBottom]);

  useEffect(() => {
    if (session && !busy) void api.sessionFindings(session.projectId, session.id).then(setSecretMarks);
    else if (!session) setSecretMarks({});
  }, [session?.id, session?.messages.length, busy]);

  /** Leaving a session lets memory read it; failures only cost a memory, never the chat. */
  const rememberInBackground = () => {
    if (sessionRef.current && sessionRef.current.messages.length > 1) void api.updateMemory(projectId).catch(() => {});
  };

  const openSession = async (id: string | null) => {
    rememberInBackground();
    setError("");
    setSuggestion(null);
    resetStreaming();
    const s = id ? await api.getSession(projectId, id) : null;
    setSession(s);
    setBusy(!!id && !!sessions.find((x) => x.id === id)?.busy);
  };

  /** `autopilot` starts a new chat on Autopilot whatever the composer's toggle says (the Solve it button). */
  // Stable callbacks for the conversation, so it is not re-rendered for every piece of a streaming reply.
  const latest = useRef({ send: (_c: string) => undefined as unknown, open: onOpenInProve });
  const onChoose = useCallback((c: string) => void latest.current.send(c), []);
  const openInProve = useCallback((path: string) => latest.current.open(path), []);
  const sendMessage = async (sendNow = false, override?: string, autopilot = false) => {
    const text = (override ?? draftStore.get()).trim();
    if (!text && !files.length) return;
    toBottom();
    setDraft("");
    setFiles([]);
    setError("");
    setSuggestion(null);
    if (!busy) {
      setBusy(true);
      setStatus("Thinking…");
      touchLive("reset");
    }
    try {
      const id = await api.sendChat(projectId, session?.id ?? null, text, { sendNow, attachments: files, auto: !session && (autopilot || newChatAuto) });
      setAutoNote("");
      const s = await api.getSession(projectId, id);
      setSession(s);
      setSessions(await api.listSessions(projectId));
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  // A new problem starts with the person's own description of it.
  // The message is cleared once used, so each new problem's opening is sent exactly once.
  useEffect(() => {
    if (!firstMessage || !projectId) return;
    onFirstMessageUsed?.();
    const opening = `${firstMessage}

I am new to this. Explain the problem in plain words, tell me honestly how hard it is and what is already known, then make a plan and start working through it.`;
    if (ready) void sendMessage(false, opening);
    else setDraft(opening);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstMessage, projectId, ready]);

  const [skills, setSkills] = useState<{ name: string; description: string }[]>([]);
  useEffect(() => {
    if (projectId) void api.listSkills(projectId).then(setSkills).catch(() => setSkills([]));
  }, [projectId, session?.messages.length]);

  // What Lean has proved in this problem, for `/showme`.
  const [proved, setProved] = useState<Proved[]>([]);
  // The plan's steps, for the line that says which one the assistant is on while it works.
  const [planSteps, setPlanSteps] = useState<PlanStep[]>([]);
  const currentStep = planSteps.find((x) => x.status === "doing") ?? planSteps.find((x) => x.status === "todo");
  const [showMe, setShowMeState] = useState<{ file: string; id?: string } | null>(null);
  const setShowMe = (file: string, id?: string) => setShowMeState({ file, id });
  // Bumped when a walkthrough closes, so the plan's list of saved ones catches any new one.
  const [savedKey, setSavedKey] = useState(0);
  useEffect(() => {
    if (!projectId) return;
    let live = true;
    void api
      .getPlan(projectId)
      .then((p) => {
        if (!live) return;
        setProved(p.proved ?? []);
        setPlanSteps(p.steps ?? []);
      })
      .catch(() => live && setProved([]));
    const off = api.onChatEvent((w: ChatWire) => {
      if ("plan" in w && w.projectId === projectId) {
        setProved(w.plan.proved ?? []);
        setPlanSteps(w.plan.steps ?? []);
      }
    });
    return () => {
      live = false;
      off();
    };
  }, [projectId]);

  const commands: SlashCommand[] = [
    ...(proved.length > 1 ? [{ name: "/showme all", hint: "Walk through the whole proof: every proved result, connected, step by step", group: "Start" as const, run: () => setShowMe("*") }] : []),
    ...(proved.length
      ? [...proved].reverse().map((x): SlashCommand => ({ name: `/showme ${x.theorem ?? x.file}`, hint: `Walk through the whole proof of ${x.file.split("/").pop()}, step by step`, group: "Start", run: () => setShowMe(x.file) }))
      : [{ name: "/showme", hint: "Walk through a proof step by step (nothing proved yet)", group: "Start" as const, insert: "" }]),
    { name: "/plan", hint: "Make or update the plan for this problem", group: "Start", insert: "Update the plan: " },
    { name: "/skill", hint: "List this problem's skills", group: "Skills", send: true },
    ...skills.map((k) => ({ name: `/skill ${k.name}`, hint: k.description || "Load this skill", group: "Skills" as const, send: true })),
    { name: "/skill https://", hint: "Load a published skill from its SKILL.md URL", group: "Skills", insert: "/skill https://" },
    { name: "/prove", hint: "Formalize a statement in Lean and run a proof search", group: "Start", insert: "Write the Lean 4 statement of the following, check that it compiles, then start a proof search on it: " },
    { name: "/ultramath", hint: "Put several agents on a hard problem", group: "Start", insert: "Start Ultramath with 4 members on: " },
    { name: "/research", hint: "Find and summarize the literature on a topic", group: "Start", insert: "Find the key papers on the following, save them to the project, and summarize what each proves in notes/literature.md: " },
    { name: "/remind", hint: "Have the assistant come back to something later", group: "Start", insert: "In 30 minutes, remind yourself to " },
    { name: "/new", hint: "Start a new chat", group: "Chat", run: () => void openSession(null) },
    { name: "/export", hint: "Save this chat as Markdown, secrets masked", group: "Chat", run: () => session && void api.exportSession(projectId, session.id) },
    {
      name: "/paper",
      hint: "Write a LaTeX paper (and PDF) of everything Lean verified in this problem",
      group: "Chat",
      run: () => {
        setPlanOpen(true);
        setPaperRequest(Date.now());
      },
    },
    { name: "/models", hint: "Which models do the work: the chat and plan, and the proof attempts", group: "Panels", run: () => setPanel("models") },
    { name: "/tunetoproblem", hint: "Settings for this chat, proposed for its problem: review, edit, apply or reset", group: "Panels", run: () => setPanel("tune") },
    { name: "/memory", hint: "What Mack remembers about this problem", group: "Panels", run: () => setPanel("memory") },
    { name: "/review", hint: "Uncommitted changes; open a pull request", group: "Panels", run: () => setPanel("review") },
    { name: "/pr", hint: "Open a pull request with this chat's work: in your repository or the Mack one", group: "Panels", run: () => setPanel("review") },
    { name: "/tools", hint: "What the assistant can do, and approvals", group: "Panels", run: () => setPanel("tools") },
    { name: "/swarms", hint: "This chat's Ultramath swarms", group: "Panels", run: () => setPanel("swarms") },
    { name: "/cloud", hint: "Hand this problem to GitHub's machines, or bring their results back", group: "Panels", run: () => setPanel("cloud") },
  ];

  latest.current = { send: (c: string) => sendMessage(false, c), open: onOpenInProve };
  const sessionApprovals = approvals.filter((a) => a.sessionId === session?.id);
  const otherApprovals = approvals.filter((a) => a.sessionId !== session?.id);
  // The chat's own level, else its tuning's (/tunetoproblem), else the person's setting.
  const effort = session?.effort ?? (session?.tuning?.overrides.chatEffort as typeof settings.chatEffort | undefined) ?? settings.chatEffort;

  return (
    <div className="chat" ref={chatBox} style={{ gridTemplateColumns: `${sideShown}px 0 minmax(0, 1fr)${planOpen ? ` 0 ${planShown}px` : ""}` }}>
      {!historyOpen && (
        <aside className="chat-side chat-rail">
          <button className="icon-btn" title="Show the chat history" aria-label="Show the chat history" onClick={() => setHistoryOpen(true)}>
            <PanelLeftOpen size={16} />
          </button>
          <button className="icon-btn" title="New chat" aria-label="New chat" disabled={!projectId} onClick={() => void openSession(null)}>
            <MessageSquarePlus size={16} />
          </button>
        </aside>
      )}
      <aside className="chat-side" hidden={!historyOpen}>
        <div className="chat-side-head">
          {project && (
            <code className="path small" title="The problem folder: the assistant works on the files here">
              {project.folder}
            </code>
          )}
          <button className="icon-btn chat-side-fold" title="Hide the chat history" aria-label="Hide the chat history" onClick={() => setHistoryOpen(false)}>
            <PanelLeftClose size={15} />
          </button>
        </div>
        <Button icon={MessageSquarePlus} disabled={!projectId} onClick={() => void openSession(null)}>
          New chat
        </Button>
        <div className="chat-sessions">
          {sessions.map((s, idx) => (
            <Fragment key={s.id}>
            {(idx === 0 || dayGroup(sessions[idx - 1].updatedAt) !== dayGroup(s.updatedAt)) && <div className="session-group">{dayGroup(s.updatedAt)}</div>}
            <div className={`chat-session ${session?.id === s.id ? "active" : ""}`}>
              <button onClick={() => void openSession(s.id)}>
                <span className="chat-session-title">
                  {s.busy && <Spinner size={11} />} {s.title}
                </span>
                <span className="muted small">{timeAgo(s.updatedAt)}</span>
              </button>
              <button
                className="icon-btn"
                title="Delete chat"
                onClick={async () => {
                  await api.deleteSession(projectId, s.id);
                  if (session?.id === s.id) setSession(null);
                  setSessions(await api.listSessions(projectId));
                }}
              >
                <Trash2 size={13} />
              </button>
            </div>
            </Fragment>
          ))}
        </div>
        <div className="chat-side-foot">
          <Button size="sm" variant="ghost" icon={Brain} onClick={() => setPanel(panel === "memory" ? "none" : "memory")}>
            Memory
          </Button>
          <Button size="sm" variant="ghost" icon={Wrench} onClick={() => setPanel(panel === "tools" ? "none" : "tools")}>
            What it can do
          </Button>
          <Button size="sm" variant="ghost" icon={GitCompare} onClick={() => setPanel(panel === "review" ? "none" : "review")} title="Uncommitted changes, and pull requests with this chat's work: to your repository or the Mack one">
            Review &amp; PR
          </Button>
          <Button size="sm" variant="ghost" icon={Users} onClick={() => setPanel(panel === "swarms" ? "none" : "swarms")}>
            Ultramath
          </Button>
          <Button size="sm" variant="ghost" icon={Cloud} onClick={() => setPanel(panel === "cloud" ? "none" : "cloud")}>
            Cloud
          </Button>
          {!planOpen && (
            <Button size="sm" variant="ghost" icon={ListChecks} onClick={() => setPlanOpen(true)}>
              Show the plan
            </Button>
          )}
          {session && (
            <Button size="sm" variant="ghost" icon={Download} onClick={() => void api.exportSession(projectId, session.id)} title="Save this chat as Markdown, secrets masked">
              Export
            </Button>
          )}
        </div>
      </aside>

      {historyOpen ? <Resizer width={sideShown} onWidth={setSideWidth} side="left" defaultWidth={240} label="Resize the chat list" /> : <div />}
      <section className="chat-main">
        {panel === "memory" && <MemoryPanel projectId={projectId} onClose={() => setPanel("none")} />}
        {panel === "cloud" && projectId && (
          <CloudPanel
            projectId={projectId}
            sessionId={session?.id ?? null}
            onClose={() => setPanel("none")}
            onPulled={(id) => {
              void api.listSessions(projectId).then(setSessions);
              if (id) void openSession(id);
            }}
          />
        )}
        {panel === "review" && <ReviewPanel projectId={projectId} sessionId={session?.id ?? null} chatTitle={session?.title ?? ""} onClose={() => setPanel("none")} />}
        {panel === "swarms" &&
          (session ? (
            <SwarmsPanel projectId={projectId} sessionId={session.id} onClose={() => setPanel("none")} />
          ) : (
            <div className="chat-panel">
              <div className="row gap-sm">
                <Users size={16} />
                <b>Ultramath</b>
                <button className="icon-btn" style={{ marginLeft: "auto" }} onClick={() => setPanel("none")}>
                  <X size={15} />
                </button>
              </div>
              <p className="small">
                Ultramath puts several agents on one hard problem, each on a different approach, sharing a board of lemmas, counterexamples and dead ends. You
                (through the assistant) judge what they submit; with a Lean statement, Lean checks first.
              </p>
              <p className="muted small">
                To start one, send a message in a chat, for example: <i>"Start Ultramath on this problem with 4 members: …"</i>. The assistant asks your
                approval, and the swarm then shows here. For a quick run without a chat, use the Ultramath mode on the Prove screen.
              </p>
            </div>
          ))}
        {panel === "cost" && session && <CostPanel session={session} settings={settings} onClose={() => setPanel("none")} />}
        {panel === "models" && <ModelsPanel settings={settings} chatEffort={effort} onClose={() => setPanel("none")} />}
        {panel === "tune" && projectId && <TunePanel projectId={projectId} sessionId={session?.id} tuning={session?.tuning} settings={settings} onChanged={() => void reloadSession()} onClose={() => setPanel("none")} />}
        {panel === "tools" && <ToolsPanel health={health} settings={settings} saveSettings={saveSettings} sessionId={session?.id} onClose={() => setPanel("none")} />}

        <div
          className="chat-scroll"
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget;
            const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
            pinned.current = atBottom;
            if (atBottom !== following) setFollowing(atBottom);
          }}
        >
          {!ready && (
            <div className="notice">
              Choose a model provider, key and model in{" "}
              <button className="link" onClick={onGoSetup}>
                Setup
              </button>{" "}
              to chat.
            </div>
          )}
          {!hasProjects && (
            <div className="how">
              <h3>Create your first project</h3>
              <p className="muted">
                A project is a folder: the assistant reads and (with your approval) writes files there, runs commands, checks Lean, searches the web and reads
                PDFs, starts proof runs and Ultramath once you approve, and keeps project memory for later chats. Every screen works in the project chosen in
                the sidebar: Lean files written here show on Prove, and its runs in History.
              </p>
              <form
                className="row gap-sm"
                onSubmit={(e) => {
                  e.preventDefault();
                  void create(newName);
                }}
              >
                <input className="input grow" placeholder="Project name, e.g. odd-perfect" value={newName} onChange={(e) => setNewName(e.target.value)} />
                <Button variant="primary" icon={FolderPlus} type="submit" disabled={!newName.trim()}>
                  Create project
                </Button>
              </form>
              {projectError && <div className="notice notice-bad small">{projectError}</div>}
            </div>
          )}
          {project && !session && (
            <div className="welcome fade-in">
              <div className="welcome-logo">
                <Logo />
              </div>
              <h2>{project.name}</h2>
              <div className={`autopilot-card ${ready ? "" : "disabled"}`}>
                <div className="ap-icon">
                  <Rocket size={20} />
                </div>
                <div className="ap-text">
                  <div className="ap-title">Solve it on Autopilot</div>
                  <div className="ap-sub">Works on its own until it is done or reaches your spending limit.</div>
                </div>
                <Button
                  variant="primary"
                  disabled={!ready}
                  title={ready ? "Start; the Autopilot button under the message box stops it" : "Finish setup first"}
                  onClick={() => {
                    setNewChatAuto(true);
                    void sendMessage(
                      false,
                      `Solve this: ${project.name}.\n\nWork on it end to end on your own: find what is already known, state precise claims in Lean and check them, prove what you can with whichever of Mack's features fit, and keep going through the plan. Do not ask me questions; choose and act. Report honestly what is proved and what is still open.`,
                      true,
                    );
                  }}
                >
                  Start
                </Button>
              </div>
              <div className="welcome-or">or start with</div>
              <div className="starter-chips">
                {[
                  ["Explain it", `Explain "${project.name}" in plain words, as if I had no maths background. What is the question, and why do people care?`],
                  ["What is known?", "What have mathematicians already proved about this problem? Find the key results and papers, save them here, and summarize each in plain words."],
                  ["Make a plan", "Make a plan for this problem: tell me honestly how hard it is, and break the work into steps we can really do."],
                  ["Prove a first piece", "Pick a small, known fact about this problem, state it in Lean, and try to prove it, explaining each step."],
                ].map(([t, q]) => (
                  <button key={t} className="starter-chip" title={q} onClick={() => setDraft(q)}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}
          {session && <Conversation key={session.id} messages={session.messages} projectId={projectId} secretMarks={secretMarks} busy={busy} onChoose={onChoose} onOpenInProve={openInProve} />}
          {streaming && visible(streaming) && (
            <div className="msg assistant fade-in">
              <div className="avatar">
                <Logo />
              </div>
              <div className="msg-body">
                <Markdown text={splitChoices(visible(streaming)).body} projectId={projectId} />
                <span className="cursor" />
              </div>
            </div>
          )}
          {sessionApprovals.map((a) => (
            <ApprovalCard key={a.id} approval={a} />
          ))}
          {otherApprovals.length > 0 && <div className="notice">Another chat is waiting for your approval.</div>}
          {autoNote && !busy && (
            <div className="event-note note-auto fade-in">
              <Rocket size={13} />
              <span>{autoNote}</span>
            </div>
          )}
          {/* While it works: what it is doing now and, below, which plan step that is for. */}
          {busy && (
            <div className="working fade-in">
              <LiveStatus live={live} status={status} model={settings.models[settings.provider] ?? ""} onStop={() => session && void api.stopChat(session.id)} />
              {currentStep && (
                <div className="current-step" title={currentStep.why ? `Why: ${currentStep.why}` : undefined}>
                  <ListChecks size={13} />
                  <span>
                    <span className="current-step-label">{currentStep.status === "doing" ? "Working on" : "Next step"}</span> <b>{currentStep.id}</b> · {currentStep.title}
                  </span>
                </div>
              )}
            </div>
          )}
          {!following && session && (
            <button className="jump-latest fade-in" title="Scroll to the newest message and follow the chat again" onClick={toBottom}>
              <ArrowDown size={13} /> {busy ? "Jump to latest (still writing)" : "Jump to latest"}
            </button>
          )}
        </div>
        {error && (
          <div className="notice notice-bad chat-error fade-in">
            {error}
            <button className="icon-btn" onClick={() => setError("")} title="Dismiss">
              <X size={13} />
            </button>
          </div>
        )}

        <DraftComposer
          store={draftStore}
          onSend={(now) => void sendMessage(now)}
          onStop={() => session && void api.stopChat(session.id)}
          onAttach={async () => setFiles([...files, ...(await api.attachFiles(projectId))])}
          files={files}
          onRemoveFile={(f) => setFiles(files.filter((x) => x !== f))}
          commands={commands}
          busy={busy && !!session}
          disabled={!ready}
          placeholder={busy ? "Add to the conversation…" : `Ask anything about ${project?.name ?? "the problem"}…`}
          suggestion={suggestion}
          effort={effort}
          onEffort={async (v) => {
            if (session) {
              await api.setEffort(projectId, session.id, v);
              setSession({ ...session, effort: v });
            } else await saveSettings({ chatEffort: v });
          }}
          spend={session && (session.costUsd !== undefined || session.proofCostByModel) ? formatUsd(chatSpend(session).total) : undefined}
          onSpend={() => setPanel(panel === "cost" ? "none" : "cost")}
          auto={session ? session.auto === true : newChatAuto}
          onAuto={async (on) => {
            if (session) {
              setSession({ ...session, auto: on });
              try {
                await api.setAuto(projectId, session.id, on);
                if (on) setAutoNote("");
              } catch (e) {
                setError(errorText(e));
              }
            } else setNewChatAuto(on);
          }}
          onPullRequest={projectId ? () => setPanel("review") : undefined}
          onCloud={projectId ? () => setPanel("cloud") : undefined}
          onPaper={
            projectId
              ? () => {
                  setPlanOpen(true);
                  setPaperRequest(Date.now());
                }
              : undefined
          }
        />
      </section>
      {planOpen && <Resizer width={planShown} onWidth={setPlanWidth} side="right" defaultWidth={320} label="Resize the plan" />}
      {planOpen && <PlanView projectId={projectId} onAsk={(q) => void sendMessage(false, q)} onClose={() => setPlanOpen(false)} onOpenInProve={onOpenInProve} onOpenRun={onOpenRun} onShowMe={setShowMe} savedKey={savedKey} onOpenWalkthroughs={onOpenWalkthroughs} paperRequest={paperRequest} onPaperStarted={() => setPaperRequest(0)} />}
      {showMe && projectId && <ShowMe key={`${showMe.file}|${showMe.id ?? ""}`} projectId={projectId} file={showMe.file} savedId={showMe.id} onClose={() => (setShowMeState(null), setSavedKey((k) => k + 1))} onAsk={setDraft} />}
    </div>
  );
}

function dayGroup(t: number): string {
  const d = new Date(t);
  const now = new Date();
  const days = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86_400_000);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : days < 7 ? "This week" : "Earlier";
}

type Item =
  | { kind: "user"; m: Extract<StoredMessage, { role: "user" }>; index: number }
  | { kind: "assistant"; text: string; index: number; at: number }
  | { kind: "activity"; results: ToolOutcome[]; index: number };

/** The stored messages as the person reads them: tool work between two answers folded into one activity line. */
function items(messages: StoredMessage[]): Item[] {
  const out: Item[] = [];
  messages.forEach((m, index) => {
    if (m.role === "user") {
      if (m.content.startsWith("Your last reply had no text")) return;
      out.push({ kind: "user", m, index });
    } else if (m.role === "assistant") {
      const text = visible(m.content);
      if (text) out.push({ kind: "assistant", text, index, at: m.at });
    } else {
      const last = out[out.length - 1];
      if (last?.kind === "activity") last.results.push(...m.results);
      else out.push({ kind: "activity", results: [...m.results], index });
    }
  });
  return out;
}

/** `next`, reusing the objects of `prev` for the messages that are the same (same place, kind, time and size). */
function keepSame(prev: StoredMessage[], next: StoredMessage[]): StoredMessage[] {
  const out = next.map((m, i) => {
    const o = prev[i];
    if (!o || o.role !== m.role || o.at !== m.at) return m;
    if (m.role === "tool") return o.role === "tool" && o.results.length === m.results.length ? o : m;
    return "content" in o && o.content === m.content ? o : m;
  });
  return out.length === prev.length && out.every((m, i) => m === prev[i]) ? prev : out;
}

/** The text being typed, kept apart from the page's state; only the message box subscribes to it. */
type DraftStore = { get: () => string; set: (v: string) => void; subscribe: (l: () => void) => () => void };
function useDraftStore(): DraftStore {
  const box = useRef<{ value: string; listeners: Set<() => void> }>({ value: "", listeners: new Set() });
  return useMemo(
    () => ({
      get: () => box.current.value,
      set: (v: string) => {
        if (v === box.current.value) return;
        box.current.value = v;
        for (const l of box.current.listeners) l();
      },
      subscribe: (l: () => void) => {
        box.current.listeners.add(l);
        return () => box.current.listeners.delete(l);
      },
    }),
    [],
  );
}

/** The message box, reading and writing the draft store itself. */
function DraftComposer({ store, ...p }: Omit<Parameters<typeof Composer>[0], "value" | "onChange"> & { store: DraftStore }) {
  const value = useSyncExternalStore(store.subscribe, store.get);
  return <Composer {...p} value={value} onChange={store.set} />;
}

/** When a message was sent: the time, with the date when it is not today; the full date and time on hover. */
function Stamp({ at }: { at?: number }) {
  if (!at) return null;
  const d = new Date(at);
  const today = new Date().toDateString() === d.toDateString();
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return (
    <time className="msg-time" dateTime={d.toISOString()} title={d.toLocaleString()}>
      {today ? time : `${d.toLocaleDateString([], { month: "short", day: "numeric", ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) })}, ${time}`}
    </time>
  );
}

/** How many items (messages and tool activity) a chat shows at first, and adds each time earlier ones are asked for. */
const CHAT_PAGE = 120;

/** The stored messages; memoized, so a reply streaming in below does not re-render the whole history. */
const Conversation = memo(function Conversation({ messages, projectId, secretMarks, busy, onChoose, onOpenInProve }: { messages: StoredMessage[]; projectId: string; secretMarks: Record<number, Finding[]>; busy: boolean; onChoose: (choice: string) => void; onOpenInProve: (path: string) => void }) {
  const list = items(messages);
  // The newest reply stays open; older long ones fold to their start.
  const lastAssistant = list.reduce((last, it, k) => (it.kind === "assistant" ? k : last), -1);
  /** The person's reply right after a message, to show which option they took. */
  const replyAfter = (k: number): string | undefined => {
    const next = list.slice(k + 1).find((x) => x.kind === "user");
    return next?.kind === "user" ? next.m.content.trim() : undefined;
  };
  // A long chat shows its latest part; earlier messages load on request, a page at a time, keeping the place. Typing,
  // scrolling and every update then cost the same however long the chat grows.
  const [shown, setShown] = useState(CHAT_PAGE);
  const start = Math.max(0, list.length - shown);
  // Earlier messages go in above what the person is reading: keep the message they were looking at where it was. It is
  // put back right away and on the next frames, since code blocks above it grow once their editors start.
  const keepPlace = useRef<{ el: Element; anchor: Element; offset: number } | null>(null);
  useLayoutEffect(() => {
    const k = keepPlace.current;
    keepPlace.current = null;
    if (!k) return;
    const put = () => {
      const now = k.anchor.getBoundingClientRect().top - k.el.getBoundingClientRect().top;
      // Instant: the chat scrolls smoothly, which would animate across everything just added.
      k.el.scrollTo({ top: k.el.scrollTop + now - k.offset, behavior: "instant" });
    };
    put();
    let frames = 0;
    const again = () => {
      put();
      if (++frames < 6) requestAnimationFrame(again);
    };
    requestAnimationFrame(again);
  }, [shown]);
  return (
    <>
      {start > 0 && (
        <button
          className="show-earlier"
          title="Earlier messages are left out so a long chat stays fast"
            onClick={(e) => {
            const el = e.currentTarget.closest(".chat-scroll");
            const anchor = e.currentTarget.nextElementSibling;
            if (el && anchor) keepPlace.current = { el, anchor, offset: anchor.getBoundingClientRect().top - el.getBoundingClientRect().top };
            setShown((n) => n + CHAT_PAGE);
          }}
        >
          Show earlier messages ({start})
        </button>
      )}
      {list.map((it, k) => {
        if (k < start) return null;
        const mark = secretMarks[it.index] && <SecretMark findings={secretMarks[it.index]} />;
        if (it.kind === "activity") return <Activity key={k} results={it.results} running={busy && k === list.length - 1} onOpenInProve={onOpenInProve} />;
        if (it.kind === "assistant" && it.text.startsWith(NO_REPLY)) {
          // Mack's own note that the model gave no answer: a warning card, not a message from the assistant.
          const [title, ...rest] = it.text.slice(2).split("**");
          return (
            <div key={k} className="no-reply fade-in">
              <CircleAlert size={15} />
              <div>
                <b>{title.replace(/\.$/, "").replace(/^No answer this time: /, "No answer: ")}</b>
                <Markdown text={rest.join("**").trim()} projectId={projectId} />
                <Stamp at={it.at} />
              </div>
            </div>
          );
        }
        if (it.kind === "assistant") {
          const { body, choices } = splitChoices(it.text);
          const answered = choices.length ? replyAfter(k) : undefined;
          const open = choices.length > 0 && answered === undefined && !busy;
          return (
            <div key={k} className="msg assistant fade-in">
              <div className="avatar">
                <Logo />
              </div>
              <div className="msg-body">
                <Fold long={k !== lastAssistant && body.length > FOLD_CHARS}>
                  <Markdown text={body} projectId={projectId} />
                </Fold>
                {choices.length > 0 && (
                  <div className={`choices ${open ? "" : "closed"}`} role="group" aria-label="Options">
                    {choices.map((c) => (
                      <button key={c} className={`choice ${answered === c ? "picked" : ""}`} disabled={!open} onClick={() => onChoose(c)}>
                        {answered === c && <Check size={13} />}
                        {c}
                      </button>
                    ))}
                    {open && <span className="muted small choices-hint">or type your own answer below</span>}
                  </div>
                )}
                {mark}
                <Stamp at={it.at} />
              </div>
            </div>
          );
        }
        const m = it.m;
        if (m.source === "mack")
          return (
            <div key={k} className="event-note note-mack fade-in">
              <Rocket size={13} />
              <span>
                <b>Mack</b> asked the assistant to act on what it said instead of only describing it.
              </span>
              <Stamp at={m.at} />
            </div>
          );
        if (m.source === "auto") return <Note key={k} kind="auto" icon={<Rocket size={13} />} label="Autopilot" text={m.content} limit={200} at={m.at} />;
        if (m.source === "reminder" || m.source === "job")
          return (
            <Note
              key={k}
              kind={m.source}
              icon={m.source === "reminder" ? <AlarmClock size={13} /> : <Terminal size={13} />}
              label={m.source === "reminder" ? "Mack to the model" : "Background work"}
              text={m.content}
              limit={300}
              at={m.at}
            />
          );
        return (
          <div key={k} className="msg user fade-in">
            <div className="msg-body">
              <div className="user-text">{m.content}</div>
              {m.attachments && m.attachments.length > 0 && (
                <div className="composer-files">
                  {m.attachments.map((a) => (
                    <span key={a.path} className="file-chip">
                      {a.path.split("/").pop()}
                    </span>
                  ))}
                </div>
              )}
              {mark}
              <Stamp at={m.at} />
            </div>
          </div>
        );
      })}
    </>
  );
});

const ASKS: Record<string, string> = {
  write_file: "write a file",
  remove_file: "delete a file",
  start_proof: "start a proof run",
  shell_exec: "run a command",
  http_request: "make a web request",
  construction_search: "start a construction search",
};

function ApprovalCard({ approval }: { approval: PendingApproval }) {
  const { call } = approval;
  const a = call.args;
  const [error, setError] = useState("");
  const decide = async (ok: boolean) => {
    try {
      await api.decideApproval(approval.id, ok);
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <div className="approval-card">
      <div className="row gap-sm">
        <ShieldAlert size={17} className="accent" />
        <b>The assistant asks to {ASKS[call.name] ?? `use ${call.name}`}</b>
      </div>
      <div className="small">
        {call.name === "write_file" && (
          <>
            <code>{String(a.path)}</code> will be created or replaced with:
          </>
        )}
        {call.name === "remove_file" && (
          <>
            <code>{String(a.path)}</code> will be deleted.
          </>
        )}
        {call.name === "start_proof" && (
          <>
            A {a.mode === "single" ? "single-agent" : "search-tree"} run on <code>{String(a.path)}</code>. It spends model calls from your account.
          </>
        )}
        {call.name === "shell_exec" && <>{a.background === true || a.background === "true" ? "In the background, in the project folder:" : "In the project folder, as you:"}</>}
        {call.name === "http_request" && (
          <>
            <code>{String(a.method ?? "GET")}</code> <code>{String(a.url)}</code>
          </>
        )}
        {call.name === "construction_search" && (
          <>
            Up to {String(a.programs ?? 20)} Python programs, written by the model, will run on this computer as you, in <code>constructions/{String(a.name)}</code>, each
            scored by <code>{String(a.evaluator)}</code>. Each program is one model call from your account.
          </>
        )}
      </div>
      {call.name === "construction_search" && typeof a.task === "string" && <pre className="lean-output">{a.task}</pre>}
      {call.name === "write_file" && typeof a.content === "string" && (
        <div className="code-frame">
          <CodeEditor value={a.content} readOnly />
        </div>
      )}
      {call.name === "shell_exec" && <pre className="lean-output">{String(a.command)}</pre>}
      {call.name === "http_request" && (a.headers !== undefined || a.body !== undefined) && (
        <pre className="lean-output">{`${a.headers ? JSON.stringify(a.headers, null, 2) : ""}\n${typeof a.body === "string" ? a.body : ""}`.trim()}</pre>
      )}
      {!ASKS[call.name] && <pre className="lean-output">{JSON.stringify(a, null, 2)}</pre>}
      <div className="muted small">Exactly this call runs if you approve; nothing can change it in between.</div>
      <div className="row gap-sm">
        <Button variant="primary" onClick={() => void decide(true)}>
          Approve
        </Button>
        <Button variant="ghost" onClick={() => void decide(false)}>
          Deny
        </Button>
      </div>
      {error && <div className="notice notice-bad">{error}</div>}
    </div>
  );
}

function MemoryPanel({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const [mem, setMem] = useState<{ index: string; summary: string; records: string[] } | null>(null);
  const [working, setWorking] = useState(false);
  const [note, setNote] = useState("");
  const load = useCallback(() => void api.getMemory(projectId).then(setMem), [projectId]);
  useEffect(load, [load]);
  return (
    <div className="chat-panel">
      <div className="row gap-sm">
        <Brain size={16} />
        <b>What Mack remembers</b>
        <button className="icon-btn" style={{ marginLeft: "auto" }} onClick={onClose}>
          <X size={15} />
        </button>
      </div>
      <p className="muted small">
        Written by Mack, not by the assistant: when you leave a chat, one model call writes a record of it, and another folds the records into the index below,
        which new chats are given as notes about the past. Lines chats cite as useful are kept first. No chat can add to memory by asking.
      </p>
      {mem && !mem.index.trim() ? <div className="muted small">Nothing remembered yet ({mem.records.length} record{mem.records.length === 1 ? "" : "s"}).</div> : <pre className="lean-output">{mem?.index}</pre>}
      {mem?.summary.trim() && (
        <details>
          <summary className="small">Summary</summary>
          <pre className="lean-output">{mem.summary}</pre>
        </details>
      )}
      <div className="row gap-sm">
        <Button
          size="sm"
          loading={working}
          onClick={async () => {
            setWorking(true);
            setNote("");
            try {
              const r = await api.updateMemory(projectId);
              setNote(r.extracted || r.consolidated ? `Read ${r.extracted} chat${r.extracted === 1 ? "" : "s"}${r.consolidated ? " and updated the index" : ""}.` : "Nothing new to remember.");
              load();
            } catch (e) {
              setNote(errorText(e));
            } finally {
              setWorking(false);
            }
          }}
        >
          Update memory now
        </Button>
        <Button
          size="sm"
          variant="ghost"
          icon={Trash2}
          onClick={async () => {
            await api.forgetMemory(projectId);
            load();
          }}
        >
          Forget all
        </Button>
        {note && <span className="muted small">{note}</span>}
      </div>
    </div>
  );
}

function ToolsPanel({ health, settings, saveSettings, sessionId, onClose }: { health: Health | null; settings: Settings; saveSettings: (s: Partial<Settings>) => Promise<void>; sessionId?: string; onClose: () => void }) {
  const [tools, setTools] = useState<ToolSpec[]>([]);
  const [plugins, setPlugins] = useState<{ name: string; kind: string; tools: string[] }[]>([]);
  useEffect(() => void api.chatTools().then(setTools), []);
  useEffect(() => void (sessionId ? api.listPlugins(sessionId).then(setPlugins) : setPlugins([])), [sessionId]);
  const model = health?.model ?? "";
  const vision = settings.visionModels.includes(model);
  return (
    <div className="chat-panel">
      <div className="row gap-sm">
        <Wrench size={16} />
        <b>What the assistant can do</b>
        <button className="icon-btn" style={{ marginLeft: "auto" }} onClick={onClose}>
          <X size={15} />
        </button>
      </div>
      <p className="muted small">
        Exactly these tools and nothing else. File paths must stay inside the project folder, links included. Mack runs the assistant inside the app, not in an
        operating-system sandbox as Open Math Harness does on Linux: a command you approve runs as you, with your access.
      </p>
      {model && (
        <Toggle
          checked={vision}
          onChange={(v) => void saveSettings({ visionModels: v ? [...settings.visionModels, model] : settings.visionModels.filter((m) => m !== model) })}
          label={`${model.split("/").pop()} reads images (attachments and view_image are sent to it)`}
        />
      )}
      <Toggle checked={settings.suggestions} onChange={(v) => void saveSettings({ suggestions: v })} label="Suggest a next message and title new chats (one short model call each)" />
      {plugins.length > 0 && (
        <div className="small">
          <b>This chat's plugins and MCP servers</b>
          <ul className="tool-list">
            {plugins.map((p) => (
              <li key={p.name}>
                <code>{p.name}</code> ({p.kind}): {p.tools.join(", ") || "no tools"}{" "}
                <button className="link small" onClick={async () => (await api.stopPlugin(sessionId!, p.name), setPlugins(await api.listPlugins(sessionId!)))}>
                  Stop
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <ul className="tool-list">
        {tools.map((t) => (
          <li key={t.name}>
            <code>{t.name}</code> {t.description}
            {t.protected && (
              <select className="model-select" value={settings.approvals[t.name] ?? "ask"} onChange={(e) => void saveSettings({ approvals: { ...settings.approvals, [t.name]: e.target.value as "ask" | "allow" } })}>
                <option value="ask">Ask me every time</option>
                <option value="allow">Allow without asking</option>
              </select>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SecretMark({ findings }: { findings: Finding[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="secret-mark">
      <button className="link small" onClick={() => setOpen(!open)}>
        <KeyRound size={12} /> This message may hold {findings.length === 1 ? "a secret" : `${findings.length} secrets`}
      </button>
      {open && (
        <ul className="small">
          {findings.map((f, i) => (
            <li key={i}>
              <code>{f.rule}</code> {f.preview}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Hand this problem and chat to a research session on GitHub's machines, which keeps working with this computer off
 * and opens a pull request with its notebook, or bring the newest results back here. Only the Mack repo's owner can.
 */
function CloudPanel({ projectId, sessionId, onClose, onPulled }: { projectId: string; sessionId: string | null; onClose: () => void; onPulled: (sessionId?: string) => void }) {
  const [hours, setHours] = useState("2");
  const [budget, setBudget] = useState("5");
  const [effort, setEffort] = useState<"low" | "medium" | "high">("high");
  const [busy, setBusy] = useState<"" | "send" | "pull">("");
  const [error, setError] = useState("");
  const [note, setNote] = useState<{ text: string; url?: string } | null>(null);
  return (
    <div className="chat-panel">
      <div className="row gap-sm">
        <Cloud size={16} />
        <b>Work on GitHub's machines</b>
        <button className="icon-btn" style={{ marginLeft: "auto" }} onClick={onClose}>
          <X size={15} />
        </button>
      </div>
      <p className="muted small">
        Continue this chat on GitHub's machines: the problem folder, the plan and this conversation go to a research session that picks up where the chat is (on Autopilot), keeps working with this computer off, saves after every step, stops itself when its time or budget is up, and opens a pull request with its notebook. The chat here stops working (Autopilot off) so it runs in one place. Bring the results back here at any time, as a new chat. Only the owner of the Mack repository can do this, with their GitHub account connected.
      </p>
      {error && <div className="notice notice-bad">{error}</div>}
      {note && (
        <div className="notice notice-ok">
          {note.text}{" "}
          {note.url && (
            <button className="link" onClick={() => void api.openExternal(note.url!)}>
              Open on GitHub <ExternalLink size={12} />
            </button>
          )}
        </div>
      )}
      <div className="row gap-sm" style={{ flexWrap: "wrap" }}>
        <label className="small">
          Hours <input className="input" style={{ width: 64 }} type="number" min="0.25" max="5.5" step="0.25" value={hours} onChange={(e) => setHours(e.target.value)} />
        </label>
        <label className="small">
          Budget $ <input className="input" style={{ width: 72 }} type="number" min="0.5" step="0.5" value={budget} onChange={(e) => setBudget(e.target.value)} />
        </label>
        <label className="small">
          Thinking{" "}
          <select className="input" value={effort} onChange={(e) => setEffort(e.target.value as "low" | "medium" | "high")}>
            <option value="low">low</option>
            <option value="medium">medium</option>
            <option value="high">high</option>
          </select>
        </label>
      </div>
      <div className="row gap-sm">
        <Button
          icon={CloudUpload}
          loading={busy === "send"}
          disabled={!!busy}
          title="Send the problem folder and this chat to GitHub and start a research session on them"
          onClick={async () => {
            setError("");
            setNote(null);
            setBusy("send");
            try {
              const r = await api.cloudSend(projectId, sessionId, { hours: Number(hours), budget: Number(budget), effort });
              setNote({ text: `Handed off on branch ${r.branch}. The session starts in a minute; it opens a pull request when it stops. This chat's Autopilot is off.`, url: r.runs });
              // Show the chat as it is now: stopped, Autopilot off.
              if (sessionId) onPulled(sessionId);
            } catch (err) {
              setError(errorText(err));
            } finally {
              setBusy("");
            }
          }}
        >
          Continue on GitHub
        </Button>
        <Button
          icon={CloudDownload}
          variant="ghost"
          loading={busy === "pull"}
          disabled={!!busy}
          title="Bring the newest cloud notebook for this problem into its folder (files of the same name are replaced); its conversation opens as a new chat"
          onClick={async () => {
            setError("");
            setNote(null);
            setBusy("pull");
            try {
              const r = await api.cloudPull(projectId);
              setNote({ text: `Brought ${r.files} file${r.files === 1 ? "" : "s"} back from ${r.from}${r.sessionId ? ", and its conversation as a new chat" : ""}.`, url: r.url });
              onPulled(r.sessionId);
            } catch (err) {
              setError(errorText(err));
            } finally {
              setBusy("");
            }
          }}
        >
          Bring results back
        </Button>
      </div>
    </div>
  );
}

/**
 * Where this chat's work is kept: the person's own repository (the pull request below), the Mack repo, or both
 * with Mack linking to theirs. Nothing is sent until they click.
 */
function ShareToMack({ projectId, sessionId, chatTitle }: { projectId: string; sessionId: string | null; chatTitle: string }) {
  const [where, setWhere] = useState<"copy" | "link">("copy");
  const [withPaper, setWithPaper] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Awaited<ReturnType<typeof api.researchShare>> | null>(null);
  return (
    <div className="card" style={{ margin: "8px 0", padding: 10 }}>
      <div className="row gap-sm">
        <GitPullRequest size={14} />
        <b>Share on the Mack repository</b>
      </div>
      <p className="muted small">Opens a pull request on the Mack repository so others can find this problem's work. Results on the plan's Proved list are checked again by Lean before it can be merged.</p>
      <label className="row gap-sm small">
        <input type="radio" checked={where === "copy"} onChange={() => setWhere("copy")} />
        Keep it in Mack: the problem folder and this chat go into <code>research/</code> (secrets masked)
      </label>
      <label className="row gap-sm small">
        <input type="radio" checked={where === "link"} onChange={() => setWhere("link")} />
        Keep it in my repository: Mack only links to it (new changes are sent there first)
      </label>
      <label className="row gap-sm small" title="Writes the LaTeX paper (and PDF, when LaTeX is installed) of what Lean verified into paper/ first, so it goes along: into Mack, or to your repository">
        <input type="checkbox" checked={withPaper} onChange={(e) => setWithPaper(e.target.checked)} />
        Write the paper of what Lean verified first, and include it
      </label>
      {error && <div className="notice notice-bad">{error}</div>}
      {done && (
        <div className="notice notice-ok">
          Pull request opened on the Mack repository: {done.updated ? `an update of research/${done.slug}` : `research/${done.slug}`}.{" "}
          <button className="link" onClick={() => void api.openExternal(done.url)}>
            Review it on GitHub <ExternalLink size={12} />
          </button>
          {done.own && (
            <>
              {" "}Your changes went to {done.own.repo}:{" "}
              <button className="link" onClick={() => void api.openExternal(done.own!.url)}>
                its pull request <ExternalLink size={12} />
              </button>
            </>
          )}
          {done.paper && <div className="small">Included: {done.paper}.</div>}
          {done.private && <div className="small">{done.repo} is private: only you can open the link until you make it public on GitHub.</div>}
        </div>
      )}
      <Button
        size="sm"
        icon={GitPullRequest}
        loading={busy}
        onClick={async () => {
          setError("");
          setBusy(true);
          try {
            setDone(await api.researchShare(projectId, sessionId, where, chatTitle, withPaper));
          } catch (err) {
            setError(errorText(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy && withPaper ? "Writing the paper, then opening the pull request…" : "Open pull request on Mack"}
      </Button>
    </div>
  );
}

function ReviewPanel({ projectId, sessionId, chatTitle, onClose }: { projectId: string; sessionId: string | null; chatTitle: string; onClose: () => void }) {
  const [state, setState] = useState<{ repo: boolean; files: ChangedFile[] } | null>(null);
  const [error, setError] = useState("");
  const [title, setTitle] = useState(chatTitle);
  const [pr, setPr] = useState<PullRequest | null>(null);
  const [opening, setOpening] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [diff, setDiff] = useState("");
  const load = useCallback(() => {
    setError("");
    api.reviewChanges(projectId).then(setState, (e) => setError(errorText(e)));
  }, [projectId]);
  useEffect(load, [load]);
  return (
    <div className="chat-panel">
      <div className="row gap-sm">
        <GitCompare size={16} />
        <b>Pull request</b>
        <button className="link small" onClick={load}>
          Refresh
        </button>
        <button className="icon-btn" style={{ marginLeft: "auto" }} onClick={onClose}>
          <X size={15} />
        </button>
      </div>
      <p className="muted small">Send this chat's work to your own repository (the changes below), or share it on the Mack repository. Nothing is sent until you click.</p>
      <ShareToMack projectId={projectId} sessionId={sessionId} chatTitle={chatTitle} />
      {error && <div className="notice notice-bad">{error}</div>}
      {pr && (
        <div className="notice notice-ok">
          Opened a pull request{pr.createdRepo ? ` in the new private repository ${pr.repo}` : ` in ${pr.repo}`}.{" "}
          <button className="link" onClick={() => void api.openExternal(pr.url)}>
            Review it on GitHub <ExternalLink size={12} />
          </button>
        </div>
      )}
      {state?.repo && state.files.length > 0 && (
        <form
          className="row gap-sm"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            setOpening(true);
            try {
              setPr(await api.openPr(projectId, sessionId, title));
              load();
            } catch (err) {
              setError(errorText(err));
            } finally {
              setOpening(false);
            }
          }}
        >
          <input className="input grow" placeholder="What this change is" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Button type="submit" icon={GitPullRequest} loading={opening} disabled={!title.trim()} title="Commit these changes and open a GitHub pull request; proofs this chat verified are verified again first">
            Open pull request
          </Button>
        </form>
      )}
      {state && !state.repo && (
        <div className="row gap-sm">
          <span className="muted small">This problem folder is not a git repository.</span>
          <Button size="sm" onClick={async () => ((await api.reviewInit(projectId)) ? load() : setError("Could not run git init: is Git installed?"))}>
            Make it one
          </Button>
        </div>
      )}
      {state?.repo && state.files.length === 0 && <div className="muted small">No uncommitted changes.</div>}
      {state?.files.map((f) => (
        <div key={f.path}>
          <button
            className="tree-row"
            onClick={async () => {
              if (open === f.path) return setOpen(null);
              setOpen(f.path);
              setDiff(await api.reviewFile(projectId, f.path).catch((e) => errorText(e)));
            }}
          >
            <ChevronRight size={13} className="chev" style={{ transform: open === f.path ? "rotate(90deg)" : undefined }} />
            <Badge tone={f.status === "deleted" ? "bad" : f.status === "untracked" || f.status === "added" ? "ok" : "warn"}>{f.status}</Badge>
            <code className="small">{f.path}</code>
            <span className="muted small">{f.binary ? "binary" : f.status === "untracked" ? "" : `+${f.added} −${f.removed}`}</span>
          </button>
          {open === f.path && (
            <pre className="diff">
              {diff.split("\n").map((l, i) => (
                <span key={i} className={l.startsWith("+") && !l.startsWith("+++") ? "diff-add" : l.startsWith("-") && !l.startsWith("---") ? "diff-del" : l.startsWith("@@") ? "diff-hunk" : ""}>
                  {l}
                  {"\n"}
                </span>
              ))}
            </pre>
          )}
        </div>
      ))}
    </div>
  );
}

/** A swarm's records as the events the Ultramath view draws. */
function swarmEvents(records: SwarmRecord[]): RunEvent[] {
  const out: RunEvent[] = [];
  for (const r of records) {
    if (r.event === "started") out.push({ type: "start", kind: r.kind, members: r.members.length });
    if (r.event === "direction") out.push({ type: "direction", direction: { id: r.id, member: Number(r.member.slice(1)), text: r.text, state: r.state, reason: r.reason } });
    if (r.event === "refused") out.push({ type: "refused", member: Number(r.member.slice(1)), text: r.text, duplicateOf: r.duplicate_of, reason: r.reason });
    if (r.event === "finding") out.push({ type: "post", post: { id: r.seq, member: Number(r.member.slice(1)), direction: r.direction, kind: r.kind, text: r.text } });
    if (r.event === "member") out.push({ type: "turn", member: Number(r.member.slice(1)), round: r.run, summary: `run ${r.run}: ${r.state}`, tokens: 0 });
    if (r.event === "verdict") out.push({ type: "report", member: Number(r.member.slice(1)), direction: r.direction, report: `judged by the ${r.by}`, accepted: r.accepted, reason: r.reason });
  }
  return out;
}

function SwarmsPanel({ projectId, sessionId, onClose }: { projectId: string; sessionId: string; onClose: () => void }) {
  const [swarms, setSwarms] = useState<{ id: string; records: SwarmRecord[] }[]>([]);
  useEffect(() => {
    const load = () => void api.swarmRecords(projectId, sessionId).then(setSwarms);
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [projectId, sessionId]);
  return (
    <div className="chat-panel">
      <div className="row gap-sm">
        <Users size={16} />
        <b>Ultramath in this chat</b>
        <button className="icon-btn" style={{ marginLeft: "auto" }} onClick={onClose}>
          <X size={15} />
        </button>
      </div>
      {swarms.length === 0 && <p className="muted small">No swarm yet. Ask the assistant to start Ultramath on a hard problem; it needs your approval.</p>}
      {swarms.map((s) => {
        const last = [...s.records].reverse().find((r) => ["started", "resumed", "ended", "interrupted"].includes(r.event));
        return (
          <details key={s.id} open={s === swarms[swarms.length - 1]}>
            <summary className="small">
              <b>{s.id}</b> — {last?.event === "ended" ? `ended ${last.outcome}` : last?.event === "interrupted" ? "interrupted (ask the assistant to resume it)" : "running"}
            </summary>
            <UltramathView events={swarmEvents(s.records)} />
          </details>
        );
      })}
    </div>
  );
}

/** Replies longer than this fold to their start, except the newest. */
const FOLD_CHARS = 1400;

/** A long reply, folded to its first lines with Show full reply; open, it can fold again. */
function Fold({ long, children }: { long: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  if (!long) return <>{children}</>;
  return (
    <div className={`fold ${open ? "open" : ""}`}>
      <div className="fold-body">{children}</div>
      <button type="button" className="note-more fold-toggle" onClick={() => setOpen(!open)}>
        {open ? "Show less" : "Show full reply"}
      </button>
    </div>
  );
}

/** How Mack's own "the model gave no answer" notes start (NO_ANSWER and CUT_OFF in core/chat/agent.ts). */
const NO_REPLY = "**No answer this time";

/** `code` in a note's text as code; the rest as it is. */
function NoteBody({ text }: { text: string }) {
  return <>{text.split(/(`[^`\n]+`)/g).map((x, i) => (/^`[^`]+`$/.test(x) ? <code key={i}>{x.slice(1, -1)}</code> : x))}</>;
}

/**
 * A note from Autopilot, a reminder or background work. Folded, it is one line: its first line up to `limit`
 * characters, with Show all. Open, it is a card: the label, time and Show less on top, the whole text below.
 */
function Note({ kind, icon, label, text, limit, at }: { kind: string; icon: React.ReactNode; label: string; text: string; limit: number; at?: number }) {
  const [open, setOpen] = useState(false);
  const first = text.split("\n")[0];
  const cut = first.length > limit || text.trim() !== first.trim();
  if (open)
    return (
      <div className={`event-note note-${kind} note-open fade-in`}>
        <div className="note-head">
          {icon}
          <b>{label}</b>
          <Stamp at={at} />
          <button className="note-more" onClick={() => setOpen(false)}>
            Show less
          </button>
        </div>
        <div className="note-full">
          <NoteBody text={text.trim()} />
        </div>
      </div>
    );
  return (
    <div className={`event-note note-${kind} fade-in`}>
      {icon}
      <span>
        <b>{label}</b> <NoteBody text={first.length > limit ? `${first.slice(0, limit).replace(/\s+\S*$/, "")}…` : first} />
        {cut && (
          <>
            {first.length > limit ? "" : " …"}{" "}
            <button className="note-more" onClick={() => setOpen(true)}>
              Show all
            </button>
          </>
        )}
      </span>
      <Stamp at={at} />
    </div>
  );
}

/** /models: which model does which work, at what price and thinking level. */
function ModelsPanel({ settings, chatEffort, onClose }: { settings: Settings; chatEffort: string; onClose: () => void }) {
  const chatModel = settings.models[settings.provider];
  const provers = settings.proverModel
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  const price = (model: string) => {
    const p = priceFor(settings.prices, model, settings.assumedPrice);
    return `${formatUsd(p.price.input)} in / ${formatUsd(p.price.output)} out per million tokens${p.assumed ? " (assumed: no price saved)" : ""}`;
  };
  const effortLabel = (e: string) => EFFORT_LABELS[e as keyof typeof EFFORT_LABELS] ?? e;
  return (
    <div className="chat-panel">
      <div className="row gap-sm">
        <Cpu size={16} />
        <b>Models</b>
        <button className="icon-btn" style={{ marginLeft: "auto" }} onClick={onClose} aria-label="Close">
          <X size={15} />
        </button>
      </div>
      <div className="models-list">
        <div className="models-row">
          <div className="models-role">Chat, plan and Autopilot</div>
          <div>
            <b>{chatModel || "none chosen"}</b> <span className="muted small">on {providerInfo(settings.provider).label}</span>
          </div>
          <div className="muted small">
            {chatModel ? price(chatModel) : ""} · thinking {effortLabel(chatEffort)}
          </div>
          <div className="small">Talks with you, makes the plan, splits the problem into lemmas and decides what to try.</div>
        </div>
        <div className="models-row">
          <div className="models-role">Proof attempts (prover)</div>
          {provers.length ? (
            provers.map((m) => (
              <div key={m}>
                <b>{m}</b> <span className="muted small">on {providerInfo(settings.proverProvider).label}</span>
                <div className="muted small">
                  {price(m)} · thinking {effortLabel(settings.proofEffort)}
                </div>
              </div>
            ))
          ) : (
            <div>
              <b>Same as the chat model</b>
              <div className="muted small">No prover model is set, so {chatModel || "the chat model"} writes every proof attempt too.</div>
            </div>
          )}
          <div className="small">Writes the Lean proofs in proof runs: most of the attempts, and most of the cost.</div>
        </div>
      </div>
      <p className="muted small">Change them in Settings: the chat model under Setup → Model, the prover under General → Prover models.</p>
    </div>
  );
}

/** What a chat has cost: its own model calls, and the proof runs it started, each by model. */
export function chatSpend(session: Pick<ChatSession, "costUsd" | "costByModel" | "proofCostByModel">): { chat: number; proofs: number; total: number } {
  const chat = session.costUsd ?? 0;
  const proofs = Object.values(session.proofCostByModel ?? {}).reduce((a, b) => a + b, 0);
  return { chat, proofs, total: chat + proofs };
}

/** The chat's cost, by model: clicking the cost beside the chat box opens it. */
function CostPanel({ session, settings, onClose }: { session: ChatSession; settings: Settings; onClose: () => void }) {
  const { chat, proofs, total } = chatSpend(session);
  const provers = settings.proverModel.split(",").map((m) => m.trim());
  const role = (m: string) => (provers.includes(m) ? "prover" : m === settings.models[settings.provider] ? "main model" : "");
  const rows = (by: Record<string, number> | undefined, fallback?: number) => {
    const entries = Object.entries(by ?? {}).filter(([, usd]) => usd > 0);
    if (!entries.length && fallback) return [["(not kept per model for this chat)", fallback] as [string, number]];
    return entries.sort((a, b) => b[1] - a[1]);
  };
  const Table = ({ title, sum, data }: { title: string; sum: number; data: [string, number][] }) => (
    <div className="models-row">
      <div className="models-role">
        {title} · {formatUsd(sum)}
      </div>
      {data.length ? (
        data.map(([m, usd]) => (
          <div key={m} className="cost-line">
            <span>
              <b>{m}</b> {role(m) && <span className="muted small">{role(m)}</span>}
            </span>
            <span>{formatUsd(usd)}</span>
          </div>
        ))
      ) : (
        <div className="muted small">Nothing yet.</div>
      )}
    </div>
  );
  return (
    <div className="chat-panel">
      <div className="row gap-sm">
        <CircleDollarSign size={16} />
        <b>This chat's cost: {formatUsd(total)}</b>
        <button className="icon-btn" style={{ marginLeft: "auto" }} onClick={onClose} aria-label="Close">
          <X size={15} />
        </button>
      </div>
      <div className="models-list">
        <Table title="The chat (plan, talk, Autopilot)" sum={chat} data={rows(session.costByModel, chat)} />
        <Table title="Proof runs it started" sum={proofs} data={rows(session.proofCostByModel)} />
      </div>
      <p className="muted small">Each run's full cost is also in Proof attempts (History). Costs use the prices saved in Setup; a model with no price saved is counted at the assumed price.</p>
    </div>
  );
}
