// Typed access to the main process (electron/preload.ts).

import type { CatalogIndex, ProblemStatus } from "../core/problems";
import type { Tuning } from "../core/tune";
import type { SetupEvent } from "../core/lean/setup-steps";
import type { ProveEvent } from "../core/prove";
import type { ProviderId } from "../core/model/providers";
import type { ChatEvent, ChatSession, StoredMessage, ToolOutcome } from "../core/chat/agent";
import type { ToolSpec } from "../core/chat/tools";
import type { PaperInfo } from "../core/paper";
export type { PaperInfo };
import type { Plan, PlanStep, Proved, StepKind, StepStatus, StepVia } from "../core/chat/plan";
import type { PathStep, ProofPath } from "../core/chat/path";
import type { MapNode, ProblemOutline, StoredWalkthrough, Visual, WalkStep, Walkthrough, WalkthroughSummary } from "../core/showme";
export type { MapNode, ProblemOutline, StoredWalkthrough, Visual, WalkStep, Walkthrough };
/** A kept walkthrough, as listed for review; `current` when it still explains the proof as it is now. */
export type SavedWalkthrough = WalkthroughSummary & { current: boolean };
import type { ChatWire, PendingApproval, Project, SendOptions, SessionSummary } from "../electron/chat";
import type { ReasoningEffort } from "../core/model/provider";
import type { Finding } from "../core/secrets";
import type { RunStatus } from "../core/search/runs";
import type { LedgerState } from "../core/model/ledger";
import type { Issue } from "../core/feedback";
import type { SwarmRecord } from "../core/ultramath/service";
import type { SearchNode } from "../core/search/tree";
import type { ChangedFile } from "../core/git";
import type { GitHubTokenSource, PullRequest } from "../core/github";
import type { GitHubAccount } from "../core/github-accounts";
import type { UpdateState } from "../electron/updates";
import type { UpstreamReport } from "../core/upstream";
import type { BenchModels, Health, KeySource, ProjectFiles, RunEvent, RunMode, RunOrigin, RunRecord, RunSummary, Settings } from "../electron/main";
export type { BenchModels };
import type { MackApi } from "../electron/preload";
import type { BenchEvent, BenchResult, BenchRun, BenchSet } from "../core/bench/bench";
export type { BenchEvent, BenchResult, BenchRun };
export type BenchSetInfo = Omit<BenchSet, "problems"> & { size: number };

declare global {
  interface Window {
    mack: MackApi;
  }
}

export type GitHubStatus = { source: GitHubTokenSource; login?: string; error?: string; accounts: GitHubAccount[] };
export type { PullRequest };
export type Upstream = (UpstreamReport & { dismissed?: boolean }) | { kind: "off" };
export type { Plan, PlanStep, Proved, StepKind, StepStatus, StepVia, PathStep, ProofPath };
export type { Issue, LedgerState, RunStatus, SearchNode, SwarmRecord };
export type { ChangedFile, Finding, ProviderId, ReasoningEffort, UpdateState };
export type { ChatEvent, ChatSession, ChatWire, PendingApproval, Project, SessionSummary, StoredMessage, ToolOutcome, ToolSpec };
export type { Health, KeySource, ProjectFiles, ProveEvent, RunEvent, RunMode, RunOrigin, RunRecord, RunSummary, SetupEvent, Settings };

/** What sharing a proof with the community would publish, shown before anything is sent. */
export type CommunityPreview = { slug: string; theorem: string; summary?: string; statement: string; proof: string; repo: string; dir: string };

const m = () => window.mack;

export const api = {
  getSettings: () => m().getSettings() as Promise<Settings>,
  setSettings: (s: Partial<Settings>) => m().setSettings(s) as Promise<Settings>,
  setKey: (provider: ProviderId, k: string) => m().setKey(provider, k) as Promise<KeySource>,
  clearKey: (provider: ProviderId) => m().clearKey(provider) as Promise<KeySource>,
  health: () => m().health() as Promise<Health>,
  verifyWorkspace: () => m().verifyWorkspace(),
  pickWorkspace: () => m().pickWorkspace(),
  startSetup: () => m().startSetup(),
  stopSetup: () => m().stopSetup(),
  onSetupEvent: (cb: (e: SetupEvent) => void) => m().onSetupEvent((e) => cb(e as SetupEvent)),
  checkUpstream: () => m().checkUpstream() as Promise<Upstream>,
  openExternal: (url: string) => m().openExternal(url),
  listModels: (provider?: ProviderId) => m().listModels(provider),
  /** A provider's published prices as last read ($/M tokens), to compare with a price entered by hand. */
  publishedPrices: (provider: ProviderId) => m().publishedPrices(provider),
  /** Read the catalogues of the providers in use again and bring catalogue prices up to date. */
  refreshPrices: () => m().refreshPrices() as Promise<Settings>,
  startProve: (problem: string, origin?: RunOrigin) => m().startProve(problem, origin),
  stopProve: () => m().stopProve(),
  onProveEvent: (cb: (e: RunEvent) => void) => m().onProveEvent((e) => cb(e as RunEvent)),
  benchSets: () => m().benchSets() as Promise<BenchSetInfo[]>,
  benchStart: (setId: string, n: number, budget: number, method: string, models: BenchModels[], opts: { lemmaPool?: boolean; autoShare?: boolean; protocol?: "passk" | "agent"; k?: number; concurrency?: number } = {}) => m().benchStart(setId, n, budget, method, models, opts) as Promise<BenchRun[]>,
  proofStats: () => m().proofStats() as Promise<{ count: number }>,
  exportProofs: () => m().exportProofs() as Promise<{ path: string; count: number } | null>,
  benchStop: () => m().benchStop() as Promise<void>,
  benchReport: (id: string) => m().benchReport(id) as Promise<string>,
  benchExport: (id: string) => m().benchExport(id) as Promise<string | null>,
  benchShare: (id: string, logs: boolean) => m().benchShare(id, logs) as Promise<{ url: string; number: number; at: number; logs: boolean }>,
  benchPrs: () => m().benchPrs() as Promise<Record<string, "open" | "merged" | "closed" | "unknown">>,
  benchDataset: (id: string) => m().benchDataset(id) as Promise<string | null>,
  benchList: () => m().benchList() as Promise<BenchRun[]>,
  benchDelete: (id: string) => m().benchDelete(id) as Promise<void>,
  onBenchEvent: (cb: (e: BenchEvent) => void) => m().onBenchEvent((e) => cb(e as BenchEvent)),
  listRuns: () => m().listRuns() as Promise<RunSummary[]>,
  getRun: (id: string) => m().getRun(id) as Promise<RunRecord | null>,
  deleteRun: (id: string) => m().deleteRun(id) as Promise<void>,
  saveLean: (name: string, text: string) => m().saveLean(name, text),
  openLean: () => m().openLean(),
  projectLeanFiles: (projectId: string) => m().projectLeanFiles(projectId) as Promise<ProjectFiles>,
  readProjectLean: (projectId: string, path: string) => m().readProjectLean(projectId, path),
  writeProjectLean: (projectId: string, path: string, text: string) => m().writeProjectLean(projectId, path, text),
  watchProject: (projectId: string) => m().watchProject(projectId),
  onProjectFiles: (cb: (projectId: string) => void) => m().onProjectFiles((e) => cb(e as string)),
  listProjects: () => m().listProjects() as Promise<Project[]>,
  createProject: (name: string) => m().createProject(name) as Promise<Project>,
  openProject: () => m().openProject() as Promise<Project | null>,
  /** A pull request's research work (its link or number) as a new problem here, to carry on from another computer. */
  projectFromPr: (text: string) => m().projectFromPr(text) as Promise<{ project: Project; sessionId?: string; files: number; url: string; state: string }>,
  problemsIndex: () => m().problemsIndex() as Promise<CatalogIndex>,
  problemsStatus: () => m().problemsStatus() as Promise<ProblemStatus>,
  problemsStart: (id: string) => m().problemsStart(id) as Promise<Project>,
  /** Settings proposed for a chat's problem by one quick model call (core/tune.ts); nothing is applied. */
  proposeTuning: (projectId: string) => m().proposeTuning(projectId) as Promise<Tuning>,
  /** Apply a (possibly edited) tuning to one chat, or remove it with null. */
  setTuning: (projectId: string, sessionId: string, tuning: Tuning | null) => m().setTuning(projectId, sessionId, tuning) as Promise<Tuning | null>,
  removeProject: (id: string) => m().removeProject(id) as Promise<void>,
  renameProject: (id: string, name: string) => m().renameProject(id, name) as Promise<Project>,
  getPlan: (projectId: string) => m().getPlan(projectId) as Promise<Plan>,
  getProofPath: (projectId: string, file: string) => m().getProofPath(projectId, file) as Promise<ProofPath>,
  communityPreview: (projectId: string, file: string) => m().communityPreview(projectId, file) as Promise<CommunityPreview>,
  communityShare: (projectId: string, file: string) => m().communityShare(projectId, file) as Promise<{ url: string; slug: string }>,
  showmeGet: (projectId: string, file: string) => m().showmeGet(projectId, file) as Promise<{ proof: string; theorem?: string; summary?: string; saved: StoredWalkthrough | null }>,
  showmeMake: (projectId: string, file: string) => m().showmeMake(projectId, file) as Promise<StoredWalkthrough>,
  showmeList: (projectId: string) => m().showmeList(projectId) as Promise<SavedWalkthrough[]>,
  showmeOpen: (projectId: string, id: string) => m().showmeOpen(projectId, id) as Promise<StoredWalkthrough>,
  listSessions: (projectId: string) => m().listSessions(projectId) as Promise<SessionSummary[]>,
  getSession: (projectId: string, id: string) => m().getSession(projectId, id) as Promise<ChatSession | null>,
  deleteSession: (projectId: string, id: string) => m().deleteSession(projectId, id) as Promise<void>,
  sendChat: (projectId: string, sessionId: string | null, text: string, opts?: SendOptions) => m().sendChat(projectId, sessionId, text, opts),
  attachFiles: (projectId: string) => m().attachFiles(projectId),
  setEffort: (projectId: string, sessionId: string, effort: ReasoningEffort) => m().setEffort(projectId, sessionId, effort) as Promise<void>,
  setAuto: (projectId: string, sessionId: string, on: boolean) => m().setAuto(projectId, sessionId, on) as Promise<void>,
  suggestStart: () => m().suggestStart(),
  projectImage: (projectId: string, path: string) => m().projectImage(projectId, path),
  listSkills: (projectId: string) => m().listSkills(projectId) as Promise<{ name: string; description: string }[]>,
  sessionFindings: (projectId: string, id: string) => m().sessionFindings(projectId, id) as Promise<Record<number, Finding[]>>,
  exportSession: (projectId: string, id: string) => m().exportSession(projectId, id),
  reviewChanges: (projectId: string) => m().reviewChanges(projectId) as Promise<{ repo: boolean; files: ChangedFile[] }>,
  reviewFile: (projectId: string, path: string) => m().reviewFile(projectId, path),
  reviewInit: (projectId: string) => m().reviewInit(projectId),
  githubStatus: () => m().githubStatus() as Promise<GitHubStatus>,
  githubSetToken: (token: string) => m().githubSetToken(token) as Promise<GitHubStatus>,
  githubUse: (login: string) => m().githubUse(login) as Promise<GitHubStatus>,
  githubRemove: (login: string) => m().githubRemove(login) as Promise<GitHubStatus>,
  openPr: (projectId: string, sessionId: string | null, title: string) => m().openPr(projectId, sessionId, title) as Promise<PullRequest>,
  /** A pull request on the Mack repo with this chat's work: copied into research/<slug>/, or a link to the person's own repository. */
  researchShare: (projectId: string, sessionId: string | null, where: "copy" | "link", title: string, withPaper = false) =>
    m().researchShare(projectId, sessionId, where, title, withPaper) as Promise<{ url: string; slug: string; updated?: boolean; own?: PullRequest; repo?: string; private?: boolean; paper?: string }>,
  clearPlan: (projectId: string) => m().clearPlan(projectId) as Promise<Plan>,
  /** One short request: does the chosen chat model call Mack's tools through this provider? */
  checkTools: () => m().checkTools() as Promise<{ ok: boolean; message: string }>,
  /** A LaTeX paper of what Lean verified in this problem, in its paper/ folder, with a PDF when LaTeX is installed. */
  writePaper: (projectId: string) =>
    m().writePaper(projectId) as Promise<{ tex: string; pdf?: string; engine?: string; buildError?: string; title: string; results: number; unmentioned: string[]; usd: number }>,
  openPaper: (projectId: string, path: string) => m().openPaper(projectId, path) as Promise<void>,
  /** The papers in this problem's paper/ folder, newest first. */
  listPapers: (projectId: string) => m().listPapers(projectId) as Promise<PaperInfo[]>,
  /** Hand the problem and this chat to a research session on GitHub's machines (the repo owner only). */
  cloudSend: (projectId: string, sessionId: string | null, o: { hours?: number; budget?: number; effort?: "low" | "medium" | "high" }) => m().cloudSend(projectId, sessionId, o) as Promise<{ branch: string; runs: string }>,
  /** Bring the newest cloud results for the problem into its folder; their conversation comes back as a new chat. */
  cloudPull: (projectId: string) => m().cloudPull(projectId) as Promise<{ from: string; url?: string; files: number; sessionId?: string }>,
  listPlugins: (sessionId: string) => m().listPlugins(sessionId),
  swarmRecords: (projectId: string, sessionId: string) => m().swarmRecords(projectId, sessionId) as Promise<{ id: string; records: SwarmRecord[] }[]>,
  feedbackDiagnostics: () => m().feedbackDiagnostics(),
  leanMemory: () => m().leanMemory() as Promise<{ totalGb: number; auto: number }>,
  openFeedback: (kind: "bug" | "idea", title: string, body: string) => m().openFeedback(kind, title, body) as Promise<void>,
  feedbackIssues: () => m().feedbackIssues() as Promise<Issue[]>,
  globalSpend: () => m().globalSpend() as Promise<LedgerState>,
  resetGlobalSpend: () => m().resetGlobalSpend() as Promise<LedgerState>,
  onGlobalSpend: (cb: (e: LedgerState) => void) => m().onGlobalSpend((e) => cb(e as LedgerState)),
  listDiscovery: () => m().listDiscovery() as Promise<RunStatus[]>,
  discoveryStatus: (run: string) => m().discoveryStatus(run) as Promise<RunStatus>,
  discoveryTree: (run: string, problem: string) => m().discoveryTree(run, problem) as Promise<SearchNode[]>,
  stopDiscovery: (run: string) => m().stopDiscovery(run) as Promise<void>,
  resumeDiscovery: (run: string) => m().resumeDiscovery(run) as Promise<RunStatus>,
  startDiscoveryFromFiles: () => m().startDiscoveryFromFiles() as Promise<RunStatus | null>,
  stopPlugin: (sessionId: string, name: string) => m().stopPlugin(sessionId, name) as Promise<string>,
  stopChat: (sessionId: string) => m().stopChat(sessionId) as Promise<void>,
  onChatEvent: (cb: (e: ChatWire) => void) => m().onChatEvent((e) => cb(e as ChatWire)),
  listApprovals: () => m().listApprovals() as Promise<PendingApproval[]>,
  decideApproval: (id: string, approve: boolean) => m().decideApproval(id, approve) as Promise<void>,
  getMemory: (projectId: string) => m().getMemory(projectId) as Promise<{ index: string; summary: string; records: string[] }>,
  updateMemory: (projectId: string) => m().updateMemory(projectId) as Promise<{ extracted: number; consolidated: boolean }>,
  forgetMemory: (projectId: string) => m().forgetMemory(projectId) as Promise<void>,
  chatTools: () => m().chatTools() as Promise<ToolSpec[]>,
  subscribeUpdates: () => m().subscribeUpdates() as Promise<UpdateState & { appVersion: string }>,
  checkUpdates: () => m().checkUpdates() as Promise<UpdateState>,
  installUpdate: () => m().installUpdate() as Promise<void>,
  onUpdateEvent: (cb: (e: UpdateState) => void) => m().onUpdateEvent((e) => cb(e as UpdateState)),
};

/** The error message of a failed IPC call, without Electron's wrapper text. */
export function errorText(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  return msg.replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
}

export function theoremName(problem: string): string {
  return /^theorem\s+([^\s:({[]+)/m.exec(problem)?.[1] ?? "untitled";
}
