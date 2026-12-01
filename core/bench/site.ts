// The public benchmark site: a static HTML leaderboard of the runs Mack users
// shared (benchmarks/runs/<folder>/run.json, merged into the Mack repo),
// rebuilt by .github/workflows/benchmarks-site.yml and served on GitHub Pages.
// One page lists every run by problem set, best first; each run has a page
// with its settings, its failures by reason and every problem's result.
// Pure functions of the runs, so the page is the same wherever it is built.

import { researchStatus, type ResearchProblem, type ResearchProgress } from "../research-store";
import type { TraceAttempt } from "../research-traces";
import { mergeReports, sessionReport, type SessionReport } from "../research-report";
import { benchScore, type ResearchBenchRun } from "../research-bench";
import { credits, KIND_LABEL, PARTIAL_CAP, PARTIAL_POINTS, type CatalogEntry, type ProblemStatus } from "../problems";
import { maskSecrets } from "../secrets";
import type { Plan } from "../chat/plan";
import { tooManyModelErrors, attemptKinds, BENCH_BASICS, BENCH_SETS, problemInWords, problemOrigin, protocolLabel, protocolOf, LOG_LIMITS, WITHIN, harnessLabel, METHOD_LABELS, MODEL_ERROR_LIMIT, modelCalls, servedOthers, thinkingReturned, FAILURES, failureBreakdown, publishedScore, RECENT_SET, RECENT_YEARS, runMetrics, solvedWithin, summarize, timelineOf, topErrors, tracesUrl, type AttemptLog, type BenchResult, type BenchRun } from "./bench";

/** A run as shared: its folder in the repo, who shared it and from which Mack. */
export type SharedRun = BenchRun & { folder: string; sharedBy?: string; appVersion?: string; attemptsLogged?: boolean };

/** Put a shared run's attempts.jsonl back on its problems, so the site can count every attempt. */
export function withAttempts(run: SharedRun, jsonl: string): SharedRun {
  const by = new Map<string, AttemptLog[]>();
  for (const line of jsonl.split("\n")) {
    if (!line.trim()) continue;
    try {
      const a = JSON.parse(line) as AttemptLog & { problem: string };
      by.set(a.problem, [...(by.get(a.problem) ?? []), a]);
    } catch {
      // A torn line is skipped.
    }
  }
  return { ...run, results: run.results.map((r) => (by.has(r.id) ? { ...r, log: by.get(r.id) } : r)) };
}

const esc = (s: unknown) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const usd = (x: number) => `$${x < 0.1 ? x.toFixed(3) : x.toFixed(2)}`;
const day = (t: number) => new Date(t).toISOString().slice(0, 10);
const short = (m: string) => m.split("/").pop() ?? m;
const tokens = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : `${n}`);
const models = (r: BenchRun) => `${short(r.config.model)}${r.config.prover ? ` + ${r.config.prover.split(",").map((m) => short(m.trim())).join(", ")}` : ""}`;
const setLabel = (id: string) => BENCH_SETS.find((s) => s.id === id)?.label ?? id;

/** Mack's mark: the app icon, inline so the site needs no other file. */
const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"> <defs> <linearGradient id="bolt" x1="0" y1="0" x2="0" y2="1"> <stop offset="0" stop-color="#FFF04D"/> <stop offset="1" stop-color="#FFD000"/> </linearGradient> <filter id="glow" x="-40%" y="-40%" width="180%" height="180%"> <feGaussianBlur stdDeviation="14" result="b"/> <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge> </filter> </defs> <rect width="512" height="512" rx="116" fill="#121000"/> <rect x="10" y="10" width="492" height="492" rx="106" fill="none" stroke="#FFE100" stroke-opacity="0.35" stroke-width="6"/> <path filter="url(#glow)" fill="url(#bolt)" d="M298 58 L126 292 H236 L206 454 L388 204 H272 Z"/> </svg>`;

const CSS = `
:root { --bg:#f6f6f2; --surface:#ffffff; --surface-2:#fafaf6; --text:#17170f; --muted:#66665d; --border:#e4e4dd; --accent:#ffd000; --accent-2:#fff04d; --accent-text:#7a6200; --accent-soft:#fff7cc; --ok:#15803d; --ok-soft:#e7f5ec; --bad:#dc2626; --bad-soft:#fdecec; --bar:#efefe9; --shadow:0 1px 2px rgba(20,20,10,.05),0 8px 24px rgba(20,20,10,.06); }
@media (prefers-color-scheme: dark) { :root { --bg:#0e0e0c; --surface:#181815; --surface-2:#1e1e1a; --text:#efefe8; --muted:#a3a398; --border:#2b2b26; --accent:#ffe100; --accent-2:#fff04d; --accent-text:#ffe54d; --accent-soft:#2a2500; --ok:#4ade80; --ok-soft:#10261a; --bad:#f87171; --bad-soft:#2a1414; --bar:#262621; --shadow:0 1px 2px rgba(0,0,0,.3),0 8px 24px rgba(0,0,0,.3); } }
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body { margin: 0; background: var(--bg); color: var(--text); font: 15px/1.6 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; -webkit-font-smoothing: antialiased; }
a { color: var(--accent-text); text-decoration-thickness: 1px; text-underline-offset: 3px; }
p { margin: 6px 0; }
.wrap-page { max-width: 1080px; margin: 0 auto; padding: 0 16px; }
header.top { position: sticky; top: 0; z-index: 10; backdrop-filter: saturate(1.4) blur(10px); -webkit-backdrop-filter: saturate(1.4) blur(10px); background: color-mix(in srgb, var(--bg) 82%, transparent); border-bottom: 1px solid var(--border); }
header.top .wrap-page { display: flex; align-items: center; gap: 18px; height: 58px; }
.brand { display: flex; align-items: center; gap: 9px; font-weight: 750; font-size: 17px; color: var(--text); text-decoration: none; }
.brand svg { width: 30px; height: 30px; }
nav.links { display: flex; gap: 16px; margin-left: auto; align-items: center; font-size: 14px; }
nav.links a { color: var(--muted); text-decoration: none; }
nav.links a:hover { color: var(--text); }
.btn { display: inline-flex; align-items: center; gap: 8px; padding: 9px 16px; border-radius: 10px; font-weight: 650; font-size: 14px; text-decoration: none; border: 1px solid var(--border); background: var(--surface); color: var(--text); transition: transform .15s ease, box-shadow .15s ease; }
.btn:hover { transform: translateY(-1px); box-shadow: var(--shadow); }
.btn.primary { background: linear-gradient(180deg, var(--accent-2), var(--accent)); border-color: transparent; color: #17150a; }
nav.links .btn { color: #17150a; }
.hero { padding: 40px 0 18px; }
.hero.compact h1 { font-size: clamp(26px, 4vw, 38px); }
.kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px; margin: 18px 0 6px; }
.kpi { padding: 12px 14px; border-radius: 12px; background: var(--surface); border: 1px solid var(--border); }
.kpi b { display: block; font-size: 22px; font-variant-numeric: tabular-nums; letter-spacing: -.01em; line-height: 1.2; }
.kpi > span { color: var(--muted); font-size: 12px; }
.kpi > i { font-style: normal; color: var(--muted); font-size: 12px; display: block; }
.tabs { margin-top: 10px; }
.tabs > input { position: absolute; opacity: 0; pointer-events: none; }
.tabs > label { display: inline-block; padding: 7px 14px; margin: 0 6px 10px 0; border-radius: 99px; border: 1px solid var(--border); background: var(--surface); font-size: 13.5px; font-weight: 600; cursor: pointer; color: var(--muted); }
.tabs > label .n { font-weight: 500; opacity: .8; margin-left: 4px; }
.tabs > .panel { display: none; }
.note { color: var(--muted); font-size: 12.5px; margin: 8px 2px 0; }
.dim td { color: var(--muted); }
.dim td a b { font-weight: 600; }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }
.mcard { display: block; padding: 14px 16px; border-radius: 14px; background: var(--surface); border: 1px solid var(--border); color: var(--text); text-decoration: none; transition: transform .15s ease, box-shadow .15s ease; }
.mcard:hover { transform: translateY(-2px); box-shadow: var(--shadow); }
.mcard .name { font-weight: 700; font-size: 15px; word-break: break-word; }
.mcard .big { font-size: 26px; font-weight: 750; font-variant-numeric: tabular-nums; margin: 6px 0 2px; }
.mcard .meta { color: var(--muted); font-size: 12.5px; }
.mcard .bar { display: block; height: 8px; margin: 8px 0 6px; }
.facts { display: flex; flex-wrap: wrap; gap: 6px 22px; margin: 14px 0 0; color: var(--muted); font-size: 14px; }
.facts b { color: var(--text); font-size: 17px; font-variant-numeric: tabular-nums; margin-right: 4px; }
.cell-sub { display: block; color: var(--muted); font-size: 11.5px; margin-top: 1px; }
.tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(34px, 1fr)); gap: 5px; }
.tile { display: block; aspect-ratio: 1; border-radius: 6px; background: var(--bar); position: relative; }
.tile.ok { background: var(--ok); }
.tile.auto { background: color-mix(in srgb, var(--ok) 55%, var(--surface)); }
.tile.bad { background: var(--bad); opacity: .8; }
.tile:hover { outline: 2px solid var(--text); outline-offset: 1px; }
.legend { display: flex; flex-wrap: wrap; gap: 14px; font-size: 12.5px; color: var(--muted); margin-top: 10px; }
.legend i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 5px; vertical-align: -1px; }
.grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 14px; }
.grid2 .card h3 { margin-top: 0; }
.kv { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px 18px; font-size: 13.5px; }
.kv div span { display: block; color: var(--muted); font-size: 11.5px; text-transform: uppercase; letter-spacing: .04em; }
.kv div b { font-weight: 600; word-break: break-word; }
.tip { position: relative; display: inline-grid; place-items: center; width: 15px; height: 15px; margin-left: 5px; border-radius: 50%; border: 1px solid var(--border); color: var(--muted); font: 600 10px/1 ui-sans-serif, system-ui, sans-serif; cursor: help; vertical-align: 2px; text-transform: none; letter-spacing: 0; }
.tip::after { content: attr(data-tip); position: absolute; left: 50%; bottom: calc(100% + 8px); transform: translateX(-50%); width: max-content; max-width: 260px; padding: 7px 10px; border-radius: 8px; background: var(--text); color: var(--bg); font: 500 12.5px/1.45 ui-sans-serif, system-ui, sans-serif; white-space: normal; text-align: left; pointer-events: none; z-index: 20; display: none; }
.tip:hover::after, .tip:focus::after { display: block; }
th .tip::after { bottom: auto; top: calc(100% + 8px); }
.status { display: inline-block; padding: 3px 10px; border-radius: 99px; font-size: 12.5px; font-weight: 700; vertical-align: middle; margin-left: 8px; }
.status.ok { background: var(--ok-soft); color: var(--ok); }
.status.auto { background: var(--ok-soft); color: var(--ok); }
.status.bad { background: var(--bad-soft); color: var(--bad); }
.story { font-size: 15px; line-height: 1.6; }
.story p { margin: 4px 0; }
.explain { background: var(--surface-2); border: 1px dashed var(--border); border-radius: 10px; padding: 10px 12px; font-size: 13px; color: var(--muted); margin-top: 10px; }
.explain b { color: var(--text); }
.timebar { display: flex; height: 26px; border-radius: 8px; overflow: hidden; background: var(--bar); margin: 6px 0; }
.timebar > span { display: block; height: 100%; border-right: 2px solid var(--surface); min-width: 3px; }
.timebar .t-auto { background: color-mix(in srgb, var(--ok) 55%, var(--surface)); } .timebar .t-ok { background: var(--ok); } .timebar .t-bad { background: var(--bad); opacity: .75; } .timebar .t-other { background: var(--bar); }
.attempts { display: flex; flex-direction: column; gap: 10px; }
.attempt { border: 1px solid var(--border); border-left: 4px solid var(--bad); border-radius: 12px; background: var(--surface); padding: 10px 14px; }
.attempt.ok { border-left-color: var(--ok); }
.attempt .head { display: flex; flex-wrap: wrap; gap: 6px 14px; align-items: baseline; font-size: 13.5px; }
.attempt .head b { font-size: 14px; }
.attempt .err { font-family: ui-monospace, "Cascadia Code", Menlo, monospace; font-size: 12.5px; margin: 6px 0 2px; word-break: break-word; }
.steps-list { margin: 0; padding-left: 0; list-style: none; border-left: 2px solid var(--border); }
.steps-list li { position: relative; padding: 4px 0 8px 16px; font-size: 13.5px; white-space: pre-wrap; }
.steps-list li::before { content: ""; position: absolute; left: -6px; top: 10px; width: 10px; height: 10px; border-radius: 50%; background: var(--accent); }
.steps-list .t { color: var(--muted); font-variant-numeric: tabular-nums; margin-right: 6px; }
pre.code { white-space: pre-wrap; font-size: 12.5px; font-family: ui-monospace, "Cascadia Code", Menlo, monospace; background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; overflow: auto; margin: 0; }
.bullets { margin: 0; padding-left: 18px; color: var(--muted); font-size: 14px; }
.bullets.checks { list-style: none; padding-left: 0; display: grid; gap: 6px; }
.bullets li { margin: 4px 0; }
.bullets b { color: var(--text); }
.hero h1 { font-size: clamp(30px, 5vw, 48px); line-height: 1.1; margin: 0 0 14px; letter-spacing: -.02em; }
.hero h1 em { font-style: normal; background: linear-gradient(transparent 62%, var(--accent-soft) 62%); }
.hero .lead { font-size: 17px; color: var(--muted); max-width: 720px; }
.cta { display: flex; flex-wrap: wrap; gap: 10px; margin: 22px 0 8px; }
.counters { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin: 30px 0 8px; }
.counter { padding: 16px; border-radius: 14px; background: var(--surface); border: 1px solid var(--border); box-shadow: var(--shadow); }
.counter b { display: block; font-size: 28px; font-variant-numeric: tabular-nums; letter-spacing: -.01em; }
.counter span { color: var(--muted); font-size: 13px; }
section { padding: 26px 0; }
h2 { font-size: 22px; margin: 0 0 6px; letter-spacing: -.01em; }
h2 .muted { font-weight: 500; font-size: 14px; }
h3 { font-size: 15px; margin: 22px 0 8px; }
.sub { color: var(--muted); margin: 0 0 14px; }
.muted { color: var(--muted); } .small { font-size: 13px; } .ok { color: var(--ok); } .bad { color: var(--bad); }
.card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 16px 18px; box-shadow: var(--shadow); }
.steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
.step { position: relative; padding: 18px; border-radius: 14px; background: var(--surface); border: 1px solid var(--border); box-shadow: var(--shadow); }
.step .n { display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: 8px; background: var(--accent-soft); color: var(--accent-text); font-weight: 750; font-size: 14px; margin-bottom: 8px; }
.step b { display: block; margin-bottom: 4px; }
.step p { color: var(--muted); font-size: 14px; margin: 0; }
.scroll { overflow-x: auto; border: 1px solid var(--border); border-radius: 14px; background: var(--surface); box-shadow: var(--shadow); }
table { border-collapse: collapse; width: 100%; font-size: 14px; }
th, td { text-align: left; padding: 10px 14px; border-bottom: 1px solid var(--border); white-space: nowrap; vertical-align: top; }
th { font-size: 11.5px; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); font-weight: 650; background: var(--surface-2); }
tbody tr { transition: background .15s ease; }
tbody tr:hover { background: var(--surface-2); }
tr.link-row { cursor: pointer; }
.anchor { margin-left: 8px; color: var(--muted); text-decoration: none; font-weight: 500; opacity: 0; transition: opacity .15s; }
h2:hover .anchor, h3:hover .anchor, .attempt .head:hover .anchor, .anchor:focus { opacity: 1; }
@media (hover: none) { .anchor { opacity: .45; } }
:target, .is-target { scroll-margin-top: 80px; }
.attempt:target, tr:target, .is-target { outline: 2px solid var(--accent); outline-offset: 3px; border-radius: 8px; }
.toast { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%) translateY(20px); padding: 8px 14px; border-radius: 999px; background: var(--text); color: var(--bg); font: 500 13px/1.4 ui-sans-serif, system-ui, sans-serif; opacity: 0; pointer-events: none; transition: opacity .2s, transform .2s; z-index: 50; }
.toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
tr:last-child td { border-bottom: 0; }
td.wrap { white-space: normal; min-width: 180px; }
.rank { font-weight: 750; color: var(--muted); }
tr.first .rank { color: var(--accent-text); }
.rate { display: flex; align-items: center; gap: 10px; min-width: 150px; font-variant-numeric: tabular-nums; }
.bar { flex: 1; height: 8px; background: var(--bar); border-radius: 99px; overflow: hidden; min-width: 60px; }
.bar > span { display: block; height: 100%; width: var(--w); border-radius: 99px; background: linear-gradient(90deg, var(--accent), var(--accent-2)); animation: grow 1s cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--i, 0) * 70ms + 150ms); }
.bar.badbar > span { background: var(--bad); opacity: .75; }
.bar.okbar > span { background: var(--ok); }
.stat .small { display: block; }
.size-head { font-size: 15px; margin: 18px 0 8px; }
.panel > .size-head:first-child { margin-top: 4px; }
@keyframes grow { from { width: 0; } to { width: var(--w); } }
.pill { display: inline-block; padding: 2px 9px; border-radius: 99px; font-size: 11.5px; font-weight: 650; background: var(--bar); color: var(--muted); }
.pill.best { background: var(--accent-soft); color: var(--accent-text); }
.pill.omh { background: var(--ok-soft); color: var(--ok); }
.pill.ok { background: var(--ok-soft); color: var(--ok); }
.pill.warn { background: var(--accent-soft); color: var(--accent-text); }
a.link-card { display: block; color: inherit; text-decoration: none; margin-bottom: 14px; }
a.link-card:hover { border-color: var(--accent); }
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin: 16px 0; }
.stat b { display: block; font-size: 24px; font-variant-numeric: tabular-nums; }
.why { display: grid; grid-template-columns: minmax(120px, 200px) 1fr minmax(36px, auto); gap: 12px; align-items: center; margin: 7px 0; font-size: 13.5px; }
.why > span:last-child { white-space: nowrap; text-align: right; }
pre.card { white-space: pre-wrap; font-size: 12.5px; overflow: auto; font-family: ui-monospace, "Cascadia Code", Menlo, monospace; }
details summary { cursor: pointer; color: var(--accent-text); font-size: 13px; }
details pre { white-space: pre-wrap; font-size: 12px; background: var(--bar); padding: 10px; border-radius: 10px; max-height: 320px; overflow: auto; font-family: ui-monospace, "Cascadia Code", Menlo, monospace; }
.basics { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 10px 22px; }
.basics p { margin: 0; color: var(--muted); font-size: 14px; }
.basics b { color: var(--text); }
.crumbs { margin: 22px 0 0; font-size: 13px; }
.statement { white-space: pre-wrap; font-size: 16px; line-height: 1.65; overflow-x: auto; }
.toc { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
.toc .pill { text-decoration: none; }
.toc .pill:hover { background: var(--accent-soft); color: var(--accent-text); }
section[id] { scroll-margin-top: 70px; }
code { font-family: ui-monospace, "Cascadia Code", Menlo, monospace; font-size: .92em; }
.empty { text-align: center; padding: 34px 18px; }
.empty > b:first-child { display: block; font-size: 17px; margin-bottom: 6px; }
footer.bottom { margin-top: 30px; border-top: 1px solid var(--border); padding: 26px 0 44px; font-size: 13px; color: var(--muted); }
footer.bottom .wrap-page { display: flex; flex-wrap: wrap; gap: 10px 22px; justify-content: space-between; }
/* Sections rise into place as they scroll into view (only when JavaScript runs; without it everything is simply shown). */
.js .reveal { opacity: 0; transform: translateY(14px); transition: opacity .6s ease, transform .6s cubic-bezier(.2,.8,.2,1); }
.js .reveal.in { opacity: 1; transform: none; }
@media (prefers-reduced-motion: reduce) { .bar > span { animation: none; } .js .reveal { opacity: 1; transform: none; transition: none; } .btn { transition: none; } html { scroll-behavior: auto; } }
@media (max-width: 640px) { nav.links a:not(.btn) { display: none; } th.opt, td.opt { display: none; } th, td { padding: 10px 10px; } td.wrap { min-width: 0; } .rate { min-width: 0; } .rate .bar { display: none; } .hero { padding-top: 34px; } table.stack thead { display: none; } table.stack tr { display: block; padding: 10px 14px; border-bottom: 1px solid var(--border); } table.stack tr:last-child { border-bottom: 0; } table.stack td { display: block; padding: 2px 0; border: 0; white-space: normal; min-width: 0; } }
`;

/** Counters count up and sections rise in as they come into view; nothing depends on it. */
const SCRIPT = `
document.documentElement.classList.add("js");
// A row that opens a page opens it wherever it is clicked; its own links and tips keep working, and a cmd/ctrl-click opens a new tab.
document.querySelectorAll("tr[data-href]").forEach((tr) => {
  tr.addEventListener("click", (e) => {
    if (e.target.closest("a, .tip, button") || getSelection().toString()) return;
    if (e.metaKey || e.ctrlKey) window.open(tr.dataset.href, "_blank");
    else location.href = tr.dataset.href;
  });
});
// Links to a part of a page: copy the whole address, and open what the link points into (a tab, a folded section).
const toast = document.querySelector(".toast");
const say = (m) => { if (!toast) return; toast.textContent = m; toast.classList.add("show"); clearTimeout(say.t); say.t = setTimeout(() => toast.classList.remove("show"), 1600); };
document.addEventListener("click", (e) => {
  const a = e.target.closest("a.anchor");
  if (!a) return;
  e.preventDefault();
  const url = location.href.split("#")[0] + a.getAttribute("href");
  history.replaceState(null, "", a.getAttribute("href"));
  reveal();
  if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => say("Link copied"), () => say("Link ready in the address bar"));
  else say("Link ready in the address bar");
});
function reveal() {
  const id = decodeURIComponent(location.hash.slice(1));
  const el = id && document.getElementById(id);
  if (!el) return;
  const panel = el.closest("[data-radio]") || (el.matches("[data-radio]") ? el : null);
  if (panel) { const r = document.getElementById(panel.dataset.radio); if (r) r.checked = true; }
  for (let d = el.closest("details"); d; d = d.parentElement && d.parentElement.closest("details")) d.open = true;
  document.querySelectorAll(".is-target").forEach((x) => x.classList.remove("is-target"));
  if (el.tagName === "TR" || el.classList.contains("attempt")) el.classList.add("is-target");
  requestAnimationFrame(() => el.scrollIntoView({ block: "start" }));
}
// A leaderboard tab puts its set in the address, so a link opens that tab.
document.querySelectorAll('.tabs input[type="radio"]').forEach((r) => r.addEventListener("change", () => { const p = document.querySelector('[data-radio="' + r.id + '"]'); if (p && p.id) history.replaceState(null, "", "#" + p.id); }));
addEventListener("hashchange", reveal);
reveal();
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.08 }) : null;
document.querySelectorAll(".reveal").forEach((el) => (io && !still ? io.observe(el) : el.classList.add("in")));
document.querySelectorAll("[data-count]").forEach((el) => {
  const to = Number(el.dataset.count), dec = Number(el.dataset.dec || 0), suf = el.dataset.suffix || "";
  if (still || !isFinite(to)) return;
  const t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / 1100), v = to * (1 - Math.pow(1 - k, 3)); el.textContent = v.toFixed(dec) + suf; if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
});
`;

const RELEASES = "https://github.com/JorgeOchoaReyes/Mack/releases/latest";

/** KaTeX, to show the problems' LaTeX ($…$) as mathematics: only on the pages that have it. */
const MATH_HEAD = `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" crossorigin="anonymous">
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js" crossorigin="anonymous"></script>
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js" crossorigin="anonymous" onload="renderMathInElement(document.querySelector('.statement'),{delimiters:[{left:'$$',right:'$$',display:true},{left:'\\\\[',right:'\\\\]',display:true},{left:'$',right:'$',display:false},{left:'\\\\(',right:'\\\\)',display:false}],throwOnError:false})"></script>`;

function page(title: string, body: string, root: string, repo = "https://github.com/JorgeOchoaReyes/Mack", head = ""): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="How many competition problems Mack proves in Lean: runs made by Mack's own workflow, every attempt and Lean's verdict.">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(LOGO)}">
<style>${CSS}</style>
${head}
</head>
<body>
<header class="top"><div class="wrap-page">
<a class="brand" href="${root}index.html">${LOGO}<span>Mack benchmark</span></a>
<nav class="links">
<a href="${root}index.html#leaderboard">Leaderboard</a>
<a href="${root}methodology.html">Methodology</a>
<a href="${root}research.html">Research</a>
<a href="${esc(repo)}">GitHub</a>
<a class="btn primary" href="${RELEASES}">Download Mack</a>
</nav>
</div></header>
<main class="wrap-page">
${linkHeadings(body)}
</main>
<div class="toast" role="status" aria-live="polite"></div>
<footer class="bottom"><div class="wrap-page">
<span>Runs shared from Mack's Benchmark screen. Solved means Lean accepted the proof.</span>
<span>Problems from miniF2F (MIT) and PutnamBench (Apache-2.0) · <a href="${esc(repo)}#contributing">Contribute</a></span>
</div></footer>
<script>${SCRIPT}</script>
</body>
</html>
`;
}

/** A heading's text as an id: lowercase words joined by hyphens, tips and tags left out. */
export const slugOf = (html: string) =>
  html
    .replace(/<span class="tip"[^>]*>.*?<\/span>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "section";

/**
 * Every section heading (h2, h3) gets an id and a link to itself, so any part of a page can be shared:
 * a heading that opens a section with an id uses that id; others get one from their text, unique on the page.
 */
export function linkHeadings(body: string): string {
  const used = new Set([...body.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  return body.replace(/(<section[^>]*\sid="([^"]+)"[^>]*>\s*)?<(h[23])((?:\s[^>]*)?)>([\s\S]*?)<\/\3>/g, (all, opener: string | undefined, sectionId: string | undefined, tag: string, attrs: string, inner: string) => {
    if (inner.includes('class="anchor"')) return all;
    let id = /\sid="([^"]+)"/.exec(attrs)?.[1] ?? sectionId ?? "";
    let own = "";
    if (!id) {
      const base = slugOf(inner);
      id = base;
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
      used.add(id);
      own = ` id="${id}"`;
    }
    return `${opener ?? ""}<${tag}${own}${attrs}>${inner}<a class="anchor" href="#${id}" aria-label="Copy a link to this section" title="Copy a link to this section">#</a></${tag}>`;
  });
}

/** An animated bar: `fraction` of the way, `i` its place in a list for a staggered start. */
const bar = (fraction: number, i = 0, cls = "") => `<span class="bar${cls ? ` ${cls}` : ""}"><span style="--w:${(Math.max(0, Math.min(1, fraction)) * 100).toFixed(1)}%;--i:${i}"></span></span>`;

function rateCell(rate: number, best = false, i = 0): string {
  return `<div class="rate"><span>${pct(rate)}</span>${bar(rate, i)}${best ? '<span class="pill best">BEST</span>' : ""}</div>`;
}

/** A rate's 95% range, as text: `43–82%`. */
const range = (low: number, high: number) => `${Math.round(low * 100)}–${Math.round(high * 100)}%`;

/** A small (i) that explains a term in one line, on hover, focus or tap. */
const tip = (text: string) => `<span class="tip" tabindex="0" role="note" aria-label="${esc(text)}" data-tip="${esc(text)}">i</span>`;

/** The one-line explanations, the same wherever a term appears. */
const TIPS = {
  automation: "Lean's own tactics (omega, simp, linarith, grind…) closed it before any model wrote a proof. Free, and checked like any proof.",
  range: "95% confidence interval. With few problems it is wide; two runs differ only when their ranges barely overlap.",
  quick: "Runs of the same size face the same problems, so they are ranked against each other. A sample can be easier or harder than the whole set.",
  whole: "Every problem of the set: the number to compare with published results.",
  within: "Problems solved within k model attempts: pass@k for a pass@k run; for an agent run, attempts learn from Lean's errors.",
  thinking: "How deeply the model was asked to reason (reasoning effort). not set = no level was sent, so the provider chose (older runs only).",
  perSolve: "The run's whole cost divided by problems solved.",
  fairness: "Every run gets the same problems, attempts, reply limit, temperature and thinking level. These are what can still differ: samples lost to failed calls, a level the model ignores, another model served.",
  time: "Wall-clock per problem: model calls, Lean checks and automation together.",
  verified: "Accepted by Mack's strict verifier and re-checked with Lean in CI.",
  contamination: "Recent Putnam problems are least likely to be in training data. Much weaker there suggests memorization helped elsewhere.",
  passk: "The labs' protocol: k independent samples per problem, each checked exactly as written. Compares with published pass@k.",
  agent: "Mack's own system (Lean's feedback, automation, repairs). Compares only with other Mack agent runs, not with pass@k.",
  harness: "Under each method: the Mack version and Open Math Harness commit it ran. Hover for the procedures used.",
} as const;

/** A duration as people read it: 45s, 3m 20s, 1h 05m. */
const dur = (ms: number) => {
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec}s`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, "0")}s`;
  return `${Math.floor(sec / 3600)}h ${String(Math.floor((sec % 3600) / 60)).padStart(2, "0")}m`;
};

/** The tactic that closed a problem by automation, read from its proof. */
const closingTactic = (proof?: string) => (proof ? (/:=\s*by\s*\n\s*(.+)\s*$/.exec(proof.trim())?.[1] ?? "").trim() : "");

/** What cannot be checked in a shared run, said once under each table that shows it. */

type Row = { r: SharedRun; p: ReturnType<typeof publishedScore>; usd: number };


/** A model setup as a file name: `deepseek-v4-deepseek-prover-v2`. */
export const modelSlug = (r: BenchRun) => models(r).toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "model";

const thinking = (r: BenchRun) => (r.config.effort ? esc(r.config.effort) : '<span class="muted">not set</span>');

const rowsOf = (runs: SharedRun[]): Row[] =>
  runs
    .map((r) => ({ r, p: publishedScore(r), usd: summarize(r).usd }))
    .filter((x) => x.p.of > 0)
    .sort((a, b) => Number(b.p.full) - Number(a.p.full) || b.p.rate - a.p.rate || b.p.of - a.p.of || a.usd - b.usd || b.r.startedAt - a.r.startedAt);

/**
 * Runs in one table. `ranked`: the rows all ran the same problems (one set,
 * one sample size), so they are numbered best first; otherwise (a model's
 * runs across sets and sizes) they are listed without ranks.
 */
function runTable(rows: Row[], root: string, withModel = true, ranked = true): string {
  const body = rows
    .map(({ r, p, usd: spent }, i) => {
      const best = ranked && i === 0 && rows.length > 1;
      return `<tr class="link-row${ranked && i === 0 ? " first" : ""}" data-href="${root}runs/${esc(r.folder)}.html">
${ranked ? `<td class="rank">${i + 1}</td>` : ""}
${withModel ? `<td class="wrap"><a href="${root}models/${esc(modelSlug(r))}.html">${esc(models(r))}</a></td>` : `<td>${esc(setLabel(r.set))}</td>`}
<td class="opt" title="${esc(r.harness?.procedures.join(", ") ?? "")}">${protocolOf(r) === "passk" ? esc(protocolLabel(r)) : esc(METHOD_LABELS[r.config.method ?? "single"].replace(/ \(.*\)$/, ""))}${r.config.method === "search" || r.config.method === "ultramath" ? ' <span class="pill omh">OMH</span>' : ""}<span class="cell-sub">${esc(harnessLabel(r.harness, r.appVersion ?? r.env?.app))}</span></td>
<td class="opt">${thinking(r)}${r.config.maxTokens ? `<span class="cell-sub">${Math.round(r.config.maxTokens / 1024)}k reply</span>` : ""}</td>
<td><a href="${root}runs/${esc(r.folder)}.html"><b>${p.solved}/${p.of}</b></a>${callsFlag(r)}</td>
<td>${rateCell(p.rate, best, i)}<span class="cell-sub">${range(p.low, p.high)}</span></td>
<td class="opt">${p.solved ? usd(spent / p.solved) : "–"}</td>
<td class="opt">${day(r.startedAt)}</td>
</tr>`;
    })
    .join("\n");
  return `<div class="scroll"><table>
<thead><tr>${ranked ? "<th>#</th>" : ""}${withModel ? "<th>Model</th>" : "<th>Set</th>"}<th class="opt">Method${tip(TIPS.harness)}</th><th class="opt">Thinking${tip(TIPS.thinking)}</th><th>Solved</th><th>Rate · 95% range${tip(TIPS.range)}</th><th class="opt">$ / solve${tip(TIPS.perSolve)}</th><th class="opt">Date</th></tr></thead>
<tbody>
${body}
</tbody></table></div>`;
}

/** A set's runs grouped by sample size, largest first (the whole set leads): each size its own ranked table, since runs of one size face the same problems. */
function sizeTables(set: (typeof BENCH_SETS)[number], rows: Row[]): string {
  // One table per protocol and size: pass@k runs (largest k first) before Mack agent runs, the whole set first within each.
  const k = (x: Row) => (protocolOf(x.r) === "passk" ? x.r.config.maxAttempts : -1);
  const groups = [...new Map(rows.map((x) => [`${protocolLabel(x.r)}|${x.p.of}`, { label: protocolLabel(x.r), passk: protocolOf(x.r) === "passk", k: k(x), n: x.p.of }])).values()].sort(
    (a, b) => Number(b.passk) - Number(a.passk) || b.k - a.k || b.n - a.n,
  );
  return groups
    .map((g) => {
      const group = rows.filter((x) => protocolLabel(x.r) === g.label && x.p.of === g.n);
      const size = g.n === set.problems.length ? `Whole set · ${g.n} problems` : `${g.n} problems`;
      return `<h3 class="size-head" id="${esc(`${set.id}-${slugOf(g.label)}-${g.n}`)}">${esc(g.label)} · ${size} <span class="muted">· ${group.length} run${group.length === 1 ? "" : "s"}</span>${tip(g.passk ? TIPS.passk : TIPS.agent)}${tip(g.n === set.problems.length ? TIPS.whole : TIPS.quick)}</h3>
${runTable(group, "")}`;
    })
    .join("\n");
}

/** PutnamBench split by year: older problems against the latest competitions, for each run that tried both. */
function contaminationRows(runs: SharedRun[]): string {
  const recentIds = new Set(BENCH_SETS.find((s) => s.id === RECENT_SET)?.problems.map((p) => p.id) ?? []);
  const lines: string[] = [];
  for (const r of runs.filter((x) => x.set === "putnambench")) {
    const older = r.results.filter((x) => !recentIds.has(x.id));
    const recent = r.results.filter((x) => recentIds.has(x.id));
    if (!older.length || !recent.length) continue;
    const solved = (xs: BenchResult[]) => xs.filter((x) => x.outcome === "solved").length;
    lines.push(`<tr class="link-row" data-href="runs/${esc(r.folder)}.html"><td class="wrap"><a href="runs/${esc(r.folder)}.html">${esc(models(r))}</a></td><td>${solved(older)}/${older.length} (${pct(solved(older) / older.length)})</td><td>${solved(recent)}/${recent.length} (${pct(solved(recent) / recent.length)})</td></tr>`);
  }
  for (const { r, p } of rowsOf(runs.filter((x) => x.set === RECENT_SET))) {
    const older = rowsOf(runs.filter((x) => x.set === "putnambench" && models(x) === models(r)))[0];
    lines.push(`<tr class="link-row" data-href="runs/${esc(r.folder)}.html"><td class="wrap"><a href="runs/${esc(r.folder)}.html">${esc(models(r))}</a></td><td>${older ? `${older.p.solved}/${older.p.of} (${pct(older.p.rate)}), PutnamBench run` : '<span class="muted">no PutnamBench run</span>'}</td><td>${p.solved}/${p.of} (${pct(p.rate)}, range ${range(p.low, p.high)})</td></tr>`);
  }
  return lines.join("\n");
}

/** Every model setup and its runs, best first. */
function modelGroups(runs: SharedRun[]): { slug: string; name: string; runs: Row[]; best: Row }[] {
  const by = new Map<string, Row[]>();
  for (const row of rowsOf(runs)) by.set(modelSlug(row.r), [...(by.get(modelSlug(row.r)) ?? []), row]);
  return [...by.entries()]
    .map(([slug, rows]) => ({ slug, name: models(rows[0].r), runs: rows, best: rows[0] }))
    .sort((a, b) => Number(b.best.p.full) - Number(a.best.p.full) || b.best.p.rate - a.best.p.rate);
}

const kpi = (value: string, label: string, sub = "") => `<div class="kpi"><b>${value}</b><span>${label}</span>${sub ? `<i>${sub}</i>` : ""}</div>`;

/** Sets as tabs (CSS only: works without JavaScript), each with its leaderboard. */
function setTabs(runs: SharedRun[]): string {
  const sets = BENCH_SETS.filter((set) => runs.some((r) => r.set === set.id));
  if (!sets.length) return "";
  const css = sets.map((_, i) => `#set-${i}:checked ~ .panel-${i} { display: block; } #set-${i}:checked + label { background: var(--text); color: var(--bg); border-color: var(--text); }`).join("\n");
  const inputs = sets.map((set, i) => `<input type="radio" name="set" id="set-${i}"${i === 0 ? " checked" : ""}><label for="set-${i}">${esc(set.label)}<span class="n">${runs.filter((r) => r.set === set.id).length}</span></label>`).join("\n");
  const panels = sets
    .map((set, i) => {
      const rows = rowsOf(runs.filter((r) => r.set === set.id));
      return `<div class="panel panel-${i}" id="${esc(set.id)}" data-radio="set-${i}">
${sizeTables(set, rows)}
${rows.some((x) => x.p.full) ? "" : `<p class="note">No run on the whole set (${set.problems.length} problems) yet.</p>`}
</div>`;
    })
    .join("\n");
  return `<style>${css}</style><div class="tabs">${inputs}\n${panels}</div>`;
}

/** The home page: the leaderboard (a tab per set, a table per sample size), the models when there are several, and the contamination check when it has data. */
export function indexPage(runs: SharedRun[], repo: string): string {
  const scores = runs.map((r) => publishedScore(r));
  const solved = scores.reduce((a, x) => a + x.solved, 0);
  const groups = modelGroups(runs);
  const contamination = contaminationRows(runs);
  const cards = groups
    .map(
      (g, i) => `<a class="mcard" href="models/${esc(g.slug)}.html">
<div class="name">${esc(g.name)}</div>
<div class="big">${pct(g.best.p.rate)}</div>
${bar(g.best.p.rate, i)}
<div class="meta">${esc(setLabel(g.best.r.set))} · ${g.best.p.solved}/${g.best.p.of} · ${g.runs.length} run${g.runs.length === 1 ? "" : "s"}${g.best.p.solved ? ` · ${usd(g.best.usd / g.best.p.solved)}/solve` : ""}</div>
</a>`,
    )
    .join("\n");
  return page(
    "Mack benchmark",
    `<section class="hero compact">
<h1>Proving competition math <em>in Lean</em></h1>
<p class="lead">Open models on miniF2F and PutnamBench, run with Mack. Only proofs Lean verifies count.</p>
<p class="facts"><span><b>${runs.length}</b> run${runs.length === 1 ? "" : "s"}</span><span><b>${groups.length}</b> model setup${groups.length === 1 ? "" : "s"}</span><span><b>${solved}</b> Lean-checked proof${solved === 1 ? "" : "s"}</span></p>
</section>
<section id="leaderboard">
<h2>Leaderboard</h2>
${setTabs(runs) || `<div class="card empty"><b>No runs shared yet</b>Run the Benchmark in Mack and press <b>Share as a PR</b>.</div>`}
<p class="note"><a href="methodology.html">How runs are made and scored</a></p>
</section>
${groups.length > 1 ? `<section id="models" class="reveal"><h2>Models</h2><div class="cards">${cards}</div></section>` : ""}
${
  contamination
    ? `<section id="recent" class="reveal">
<h2>Recent problems ${tip(TIPS.contamination)}</h2>
<div class="scroll"><table><thead><tr><th>Model</th><th>Older Putnam</th><th>Recent</th></tr></thead><tbody>
${contamination}
</tbody></table></div>
</section>`
    : ""
}`,
    "",
    repo,
  );
}

/** One model setup: every run of it, its best per set, and where it fails. */
export function modelPage(slug: string, runs: SharedRun[], repo: string): string {
  const rows = rowsOf(runs.filter((r) => modelSlug(r) === slug));
  const name = rows.length ? models(rows[0].r) : slug;
  const all = rows.flatMap((x) => x.r.results);
  const solved = all.filter((x) => x.outcome === "solved");
  const spent = rows.reduce((a, x) => a + x.usd, 0);
  const attempts = solved.reduce((a, x) => a + x.attempts, 0);
  const breakdown = failureBreakdown(all);
  const most = breakdown[0]?.count ?? 1;
  const bestBySet = BENCH_SETS.map((set) => rows.find((x) => x.r.set === set.id)).filter((x): x is Row => !!x);
  return page(
    `${name}: Mack benchmark`,
    `<p class="crumbs"><a href="../index.html#leaderboard">← Leaderboard</a></p>
<section class="hero compact" style="padding:14px 0 4px">
<h1 style="font-size:30px">${esc(name)}</h1>
<p class="muted">${rows.length} run${rows.length === 1 ? "" : "s"} · ${[...new Set(rows.map((x) => setLabel(x.r.set)))].join(", ")}</p>
</section>
<div class="kpis">
${bestBySet.map((x) => kpi(pct(x.p.rate), `best on ${esc(setLabel(x.r.set))}`, `${x.p.solved}/${x.p.of} · ${range(x.p.low, x.p.high)}`)).join("\n")}
${kpi(`${solved.length}/${all.filter((x) => x.outcome !== "skipped").length}`, "solved, all runs")}
${kpi(solved.length ? usd(spent / solved.length) : "–", "per solve")}
${kpi(solved.length ? (attempts / solved.length).toFixed(1) : "–", "attempts per solve")}
</div>
<section class="reveal"><h2>Runs</h2>${runTable(rows, "../", false, false)}</section>
${
  breakdown.length
    ? `<section class="reveal"><h2>Where it fails</h2><div class="card">${breakdown
        .map((b) => `<div class="why" title="${esc(b.ids.join(", "))}"><span>${esc(FAILURES[b.kind].label)}</span>${bar(b.count / most, 0, "badbar")}<span class="muted">${b.count}</span></div>`)
        .join("\n")}</div></section>`
    : ""
}
`,
    "../",
    repo,
  );
}

/** One run: its key numbers, every problem at a glance, how attempts ended, its settings, and every result. */
export function runPage(r: SharedRun, repo: string): string {
  const s = summarize(r);
  const p = publishedScore(r);
  const within = solvedWithin(r);
  const m = runMetrics(r);
  const c = r.config;
  const breakdown = failureBreakdown(r.results);
  const most = breakdown[0]?.count ?? 1;
  const tiles = r.results
    .map((x) => {
      const cls = x.outcome === "solved" ? (x.attempts === 0 ? "auto" : "ok") : x.outcome === "skipped" ? "" : "bad";
      const what = x.outcome === "solved" ? (x.attempts === 0 ? "solved by automation" : `solved in ${x.attempts} attempt${x.attempts === 1 ? "" : "s"}`) : x.outcome === "skipped" ? "skipped" : `not solved${x.failure ? `: ${FAILURES[x.failure].label}` : ""}`;
      const title = `${x.id}: ${what}, ${dur(x.ms)}`;
      return hasPage(x) ? `<a class="tile ${cls}" href="${esc(r.folder)}/${esc(x.id)}.html" title="${esc(title)}"></a>` : `<span class="tile ${cls}" title="${esc(title)}"></span>`;
    })
    .join("");
  const rows = r.results
    .map((x) => {
      const why = x.failure ? FAILURES[x.failure].label : "";
      const outcome = x.outcome === "solved" ? `<span class="ok">${x.attempts === 0 ? "solved by automation" : "solved"}</span>` : x.outcome === "skipped" ? '<span class="muted">skipped</span>' : '<span class="bad">not solved</span>';
      const detail =
        x.lastError || x.lastCandidate
          ? `<details><summary>${esc(why || "details")}</summary>${x.lastError ? `<p class="small">Lean's last feedback</p><pre>${esc(x.lastError)}</pre>` : ""}${x.lastCandidate ? `<p class="small">Last attempt</p><pre>${esc(x.lastCandidate)}</pre>` : ""}</details>`
          : esc(why);
      return `<tr id="${esc(x.id)}"${hasPage(x) ? ` class="link-row" data-href="${esc(r.folder)}/${esc(x.id)}.html"` : ""}><td>${hasPage(x) ? `<a href="${esc(r.folder)}/${esc(x.id)}.html">${esc(x.id)}</a>` : esc(x.id)}</td><td>${outcome}</td><td>${x.attempts}</td><td>${Math.round(x.ms / 1000)}s</td><td>${usd(x.usd)}</td><td class="wrap">${detail}</td></tr>`;
    })
    .join("\n");
  const kv = (label: string, value: string) => `<div><span>${label}</span><b>${value}</b></div>`;
  const byModel = m.byModel.map((x) => ({ ...x, model: x.model === "unknown" ? "Lean automation" : x.model }));
  return page(
    `${models(r)} on ${setLabel(r.set)} ${p.solved}/${p.of}: Mack benchmark`,
    `<p class="crumbs"><a href="../index.html#leaderboard">Leaderboard</a> / <a href="../models/${esc(modelSlug(r))}.html">${esc(models(r))}</a></p>
<section class="hero compact" style="padding:14px 0 4px">
<h1 style="font-size:30px">${esc(models(r))} · ${esc(setLabel(r.set))}</h1>
<p class="muted">${esc(METHOD_LABELS[c.method ?? "single"])} · thinking ${c.effort ? esc(c.effort) : "not set"} · ${day(r.startedAt)}${r.sharedBy ? ` · by ${esc(r.sharedBy)}` : ""}${r.appVersion ? ` · Mack ${esc(r.appVersion)}` : ""}</p>
</section>
<div class="kpis">
${kpi(`${p.solved}/${p.of}`, `solved${p.full ? ", whole set" : `, ${p.of} of the set`}`)}
${kpi(`<span data-count="${(p.rate * 100).toFixed(1)}" data-dec="1" data-suffix="%">${pct(p.rate)}</span>`, `solve rate${tip(TIPS.range)}`, `95% range ${range(p.low, p.high)}`)}
${kpi(usd(s.usd), "cost", p.solved ? `${usd(s.usd / p.solved)} per solve` : "")}
${kpi(`${Math.round(s.ms / 60000)} min`, "time")}
${m.attempts ? kpi(m.attemptsPerSolve !== null ? m.attemptsPerSolve.toFixed(1) : "–", "attempts per solve", `${s.byAutomation} by automation alone`) : ""}
${m.attempts ? kpi(`${tokens(m.promptTokens)} / ${tokens(m.completionTokens)}`, "tokens in / out") : ""}
</div>
${fairnessSection(r)}
<section class="reveal"><h2>Problems</h2>
<div class="card"><div class="tiles">${tiles}</div>
<div class="legend"><span><i style="background:var(--ok)"></i>solved by a model</span><span><i style="background:color-mix(in srgb, var(--ok) 55%, var(--surface))"></i>solved by automation${tip(TIPS.automation)}</span><span><i style="background:var(--bad)"></i>not solved</span><span><i style="background:var(--bar)"></i>skipped</span><span>Click a square for its deep dive.</span></div></div>
</section>
${timeSection(r)}
<section class="reveal grid2">
${
  p.solved
    ? `<div class="card"><h3>Solved within k attempts${tip(TIPS.within)}</h3>${within.map((w, i) => `<div class="why"><span>within ${w.k} attempt${w.k === 1 ? "" : "s"}</span>${bar(p.of ? w.solved / p.of : 0, i, "okbar")}<span class="muted">${w.solved}</span></div>`).join("\n")}</div>`
    : ""
}
${attemptsSection(r)}
${
  breakdown.length
    ? `<div class="card"><h3>Why problems were not solved</h3>${breakdown
        .map((b) => `<div class="why" title="${esc(b.ids.join(", "))}"><span>${esc(FAILURES[b.kind].label)}</span>${bar(b.count / most, 0, "badbar")}<span class="muted">${b.count}</span></div>`)
        .join("\n")}</div>`
    : ""
}
</section>
${commonErrors(r)}
${
  byModel.length > 1 || (byModel.length === 1 && byModel[0].model !== "Lean automation")
    ? `<section class="reveal"><h2>Each model</h2>
<div class="scroll"><table>
<thead><tr><th>Model</th><th>Attempts</th><th>Verified</th><th>Hit rate</th><th>Tokens out</th><th>Cut short</th></tr></thead>
<tbody>
${byModel.map((x) => `<tr><td>${esc(short(x.model))}</td><td>${x.attempts}</td><td>${x.verified}</td><td>${pct(x.attempts ? x.verified / x.attempts : 0)}</td><td>${tokens(x.completionTokens)}</td><td>${x.truncated}</td></tr>`).join("\n")}
</tbody></table></div></section>`
    : ""
}
<section class="reveal"><h2>Settings</h2>
<div class="card"><div class="kv">
${kv("Model", esc(c.model))}
${r.traces ? kv("Full traces", `<a href="${esc(tracesUrl(r.traces))}">every attempt on Hugging Face</a>`) : ""}
${kv("Prover", c.prover ? esc(c.prover) : "none")}
${kv("Thinking", c.effort ? esc(c.effort) : "not set")}
${c.maxTokens ? kv("Reply limit", `${c.maxTokens.toLocaleString("en-US")} tokens`) : ""}
${c.temperature !== undefined ? kv("Temperature", String(c.temperature)) : ""}
${kv("Method", esc(METHOD_LABELS[c.method ?? "single"]))}
${kv("Attempts", `${c.maxAttempts}, ${c.parallel} at once`)}
${kv("Restart after", `${c.revisions} revisions`)}
${kv("Automation", c.automation ? "on" : "off")}
${kv("Premise selection", c.premises ? "on" : "off")}
${kv("Easier versions first", c.easierFirst ? "on" : "off")}
${kv("Lemma pool", c.lemmaPool ? "on" : "off")}
${r.harness ? kv("Harness", `Mack ${esc(r.harness.mack)} · OMH ${esc(r.harness.openMathHarness)}`) : ""}
${r.env?.mathlib ? kv("Mathlib", `<code>${esc(r.env.mathlib.slice(0, 12))}</code>`) : ""}
${r.env?.lean ? kv("Lean", esc(r.env.lean)) : ""}
${r.env?.platform ? kv("Machine", esc(r.env.platform)) : ""}
</div>
${r.harness ? `<p class="note">Open Math Harness <b>${esc(r.harness.openMathHarness)}</b> · ${esc(r.harness.procedures.join(", "))}</p>` : ""}
</div></section>
<section class="reveal"><details><summary>All ${r.results.length} results as a table</summary>
<div class="scroll" style="margin-top:10px"><table>
<thead><tr><th>Problem</th><th>Outcome</th><th>Attempts</th><th>Time</th><th>Cost</th><th>Why</th></tr></thead>
<tbody>
${rows}
</tbody></table></div></details>
</section>
<p class="small"><a href="${esc(repo)}/blob/main/benchmarks/runs/${esc(r.folder)}/REPORT.md">Full report</a> · <a href="${esc(repo)}/blob/main/benchmarks/runs/${esc(r.folder)}/run.json">run.json</a>${r.attemptsLogged ? ` · <a href="${esc(repo)}/blob/main/benchmarks/runs/${esc(r.folder)}/attempts.jsonl">attempts.jsonl</a> (every attempt)` : ""}</p>`,
    "../",
    repo,
  );
}

/** On the leaderboard: a run whose failed model calls passed the limit says so beside its score, which counts those calls as failed samples. */
function callsFlag(r: BenchRun): string {
  if (!tooManyModelErrors(r)) return "";
  const { calls, errors } = modelCalls(r);
  return `<span class="cell-sub bad" title="${errors} of ${calls} model calls failed or timed out at the provider; each counts as a failed attempt, so the score is lower than the model alone would get">⚠ ${pct(errors / calls)} calls failed</span>`;
}

/**
 * What decides whether this run compares fairly with the others: how many model calls failed (each a sample lost),
 * whether thinking came back at the level asked for, and whether the provider served the model asked for.
 */
function fairnessSection(r: BenchRun): string {
  const { calls, errors } = modelCalls(r);
  const th = thinkingReturned(r);
  const others = servedOthers(r);
  const share = calls ? errors / calls : 0;
  const line = (ok: boolean, what: string, says: string) => `<li><span class="${ok ? "ok" : "bad"}">${ok ? "✓" : "⚠"}</span> <b>${what}</b>: ${says}</li>`;
  const items = [
    line(
      share <= MODEL_ERROR_LIMIT,
      "Model calls",
      errors
        ? `${errors} of ${calls} failed or timed out (${pct(share)}), each a sample that never reached Lean${share > MODEL_ERROR_LIMIT ? `: above the ${pct(MODEL_ERROR_LIMIT)} limit, so the score is flagged on the leaderboard. The failed calls count as failed attempts` : ""}`
        : `all ${calls} answered`,
    ),
    r.config.effort && th.replies
      ? line(th.withThinking > 0, `Thinking at ${esc(r.config.effort)}`, th.withThinking ? `returned on ${th.withThinking} of ${th.replies} replies` : `none came back on any of ${th.replies} replies: the model may ignore the level, so it may not have thought as deeply as models that honour it`)
      : "",
    line(!others.length, "Served model", others.length ? `the provider reported ${others.map((o) => `<code>${esc(o.model)}</code> on ${o.count} attempt${o.count === 1 ? "" : "s"}`).join(", ")}, not <code>${esc(r.config.model)}</code>` : "the one asked for, wherever the provider reported it"),
  ].filter(Boolean);
  return `<section class="reveal" id="fairness"><h2>Fair comparison${tip(TIPS.fairness)}</h2><div class="card"><ul class="bullets checks">${items.join("\n")}</ul></div></section>`;
}

/** How long problems took: median, slowest, and the slowest few as bars. */
function timeSection(r: SharedRun): string {
  const tried = r.results.filter((x) => x.outcome !== "skipped" && x.ms > 0);
  if (!tried.length) return "";
  const times = tried.map((x) => x.ms).sort((a, b) => a - b);
  const q = (f: number) => times[Math.min(times.length - 1, Math.floor(f * (times.length - 1)))];
  const solved = tried.filter((x) => x.outcome === "solved");
  const slowest = [...tried].sort((a, b) => b.ms - a.ms).slice(0, 8);
  const max = slowest[0].ms || 1;
  const avg = (xs: BenchResult[]) => (xs.length ? xs.reduce((a, x) => a + x.ms, 0) / xs.length : 0);
  return `<section class="reveal"><h2>Time per problem${tip(TIPS.time)}</h2>
<div class="kpis">
${kpi(dur(q(0.5)), "median")}
${kpi(dur(q(0.9)), "90th percentile")}
${kpi(dur(times[times.length - 1]), "slowest")}
${solved.length ? kpi(dur(avg(solved)), "average when solved") : ""}
${tried.length > solved.length ? kpi(dur(avg(tried.filter((x) => x.outcome !== "solved"))), "average when not solved") : ""}
</div>
<div class="card"><h3>Slowest problems</h3>${slowest
    .map((x, i) => `<div class="why"><span>${hasPage(x) ? `<a href="${esc(r.folder)}/${esc(x.id)}.html">${esc(x.id)}</a>` : esc(x.id)}</span>${bar(x.ms / max, i, x.outcome === "solved" ? "okbar" : "badbar")}<span class="muted">${dur(x.ms)}</span></div>`)
    .join("\n")}</div>
</section>`;
}

/** Every attempt of a run by how it ended, as a card; empty without a log. */
function attemptsSection(r: SharedRun): string {
  const kinds = attemptKinds(r);
  if (!kinds.length) return "";
  const total = kinds.reduce((a, k) => a + k.count, 0);
  const most = kinds[0].count;
  return `<div class="card"><h3>All ${total} attempts by how they ended</h3>${kinds
    .map((k) => `<div class="why"><span>${esc(k.kind === "verified" ? "Verified" : FAILURES[k.kind].label)}</span>${bar(k.count / most, 0, k.kind === "verified" ? "okbar" : "badbar")}<span class="muted">${k.count}</span></div>`)
    .join("\n")}</div>`;
}

/** The Lean errors that cost the most attempts; empty without a log. */
function commonErrors(r: SharedRun): string {
  const errs = topErrors(r, 10);
  if (!errs.length) return "";
  return `<section class="reveal"><h2>Commonest Lean errors</h2>
<div class="scroll"><table>
<thead><tr><th>Error</th><th>Attempts</th><th>Problems</th></tr></thead>
<tbody>
${errs.map((e) => `<tr><td class="wrap">${esc(e.error)}</td><td>${e.count}</td><td>${e.problems}</td></tr>`).join("\n")}
</tbody></table></div></section>`;
}

const clock = (ms: number | null) => (ms === null ? "" : `+${ms < 60_000 ? `${Math.round(ms / 1000)}s` : `${Math.floor(ms / 60_000)}m${String(Math.round((ms % 60_000) / 1000)).padStart(2, "0")}s`}`);

/** One problem of a run: its statement, then every attempt in order, each opening to Lean's feedback, the model's thinking and the attempt. */
export function problemPage(r: SharedRun, x: BenchResult, source: string | undefined, repo: string): string {
  const words = problemInWords(x.id, source);
  const origin = problemOrigin(x.id);
  const rows = timelineOf(x);
  const auto = x.outcome === "solved" && x.attempts === 0;
  const status = x.outcome === "solved" ? (auto ? `<span class="status auto">Solved by automation</span>${tip(TIPS.automation)}` : '<span class="status ok">Solved</span>') : x.outcome === "skipped" ? '<span class="status">Skipped</span>' : '<span class="status bad">Not solved</span>';
  const autoRows = rows.filter((row) => row.n === 0);
  const autoMs = autoRows.reduce((a, row) => a + row.ms, 0);
  const modelMs = rows.filter((row) => row.n > 0).reduce((a, row) => a + row.ms, 0);
  const otherMs = Math.max(0, x.ms - modelMs - autoMs);
  const tokIn = rows.reduce((a, row) => a + (row.promptTokens ?? 0), 0);
  const tokOut = rows.reduce((a, row) => a + (row.tokens ?? 0), 0);
  const verified = rows.find((row) => row.kind === "verified");
  const failedRows = rows.filter((row) => row.kind !== "verified" && row.n > 0);
  const reasons = new Map<string, number>();
  for (const row of failedRows) reasons.set(row.label, (reasons.get(row.label) ?? 0) + 1);
  const reasonText = [...reasons.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n}× ${k.toLowerCase()}`).join(", ");
  const repeated = rows.filter((a) => a.repeats).length;

  // How it went, in a few sentences.
  const story: string[] = [];
  if (auto) {
    const tactic = closingTactic(x.proof);
    story.push(`Closed by Lean's automation${tactic ? ` (<code>${esc(tactic)}</code>)` : ""} before any model wrote a proof.`);
  } else if (x.outcome === "solved") {
    story.push(`Solved on attempt ${verified?.n ?? x.attempts}${verified?.model ? ` by <b>${esc(short(verified.model))}</b>` : ""}.`);
    if (failedRows.length) story.push(`Earlier attempts failed: ${esc(reasonText)}.`);
    else story.push("The first proof was accepted.");
  } else if (x.outcome === "skipped") {
    story.push(`Not tried: ${esc(x.message ?? "the run stopped or its budget ran out")}.`);
  } else {
    story.push(`Not solved in ${x.attempts} attempt${x.attempts === 1 ? "" : "s"}${reasonText ? `: ${esc(reasonText)}` : ""}.${x.failure ? tip(`What would help: ${FAILURES[x.failure].fix}.`) : ""}`);
  }
  if (repeated) story.push(`<span class="muted">${repeated} repeated an earlier error.</span>`);

  // Where the time went: each attempt, then everything else (automation, Lean set-up, planning).
  const total = Math.max(x.ms, modelMs + autoMs) || 1;
  const timebar =
    x.ms > 0
      ? `<div class="timebar">${rows.map((row) => `<span class="${row.n === 0 ? "t-auto" : row.kind === "verified" ? "t-ok" : "t-bad"}" style="width:${((row.ms / total) * 100).toFixed(2)}%" title="${row.n === 0 ? "Lean's automation" : `Attempt ${row.n}`}: ${esc(row.label)}, ${dur(row.ms)}"></span>`).join("")}${otherMs ? `<span class="t-other" style="width:${((otherMs / total) * 100).toFixed(2)}%" title="Automation, Lean set-up and planning: ${dur(otherMs)}"></span>` : ""}</div>
<div class="legend">${autoMs ? `<span><i style="background:color-mix(in srgb, var(--ok) 55%, var(--surface))"></i>Lean's automation (${dur(autoMs)})</span>` : ""}${modelMs ? `<span><i style="background:var(--ok)"></i>verified attempt</span><span><i style="background:var(--bad)"></i>failed attempt</span>` : ""}<span><i style="background:var(--bar)"></i>Lean set-up and planning (${dur(otherMs)})</span></div>`
      : "";

  const attempts = rows
    .map(
      (a) => `<div class="attempt ${a.kind === "verified" ? "ok" : ""}" id="${a.n === 0 ? "automation" : `attempt-${a.n}`}">
<div class="head"><b>${a.n === 0 ? "Lean's automation" : `Attempt ${a.n}`}</b><a class="anchor" href="#${a.n === 0 ? "automation" : `attempt-${a.n}`}" aria-label="Copy a link to this attempt" title="Copy a link to this attempt">#</a><span class="${a.kind === "verified" ? "ok" : "bad"}">${esc(a.label)}</span><span class="muted">${esc(short(a.model ?? ""))}${a.servedModel ? ` <span class="bad" title="The provider said this model answered">served ${esc(a.servedModel)}</span>` : ""}</span><span class="muted">${dur(a.ms)}${a.offsetMs !== null ? ` · at ${clock(a.offsetMs)}` : ""}</span><span class="muted">${a.promptTokens ? `${tokens(a.promptTokens)} → ` : ""}${tokens(a.tokens)} tokens${a.reasoningTokens ? ` (${tokens(a.reasoningTokens)} thinking)` : ""}${a.truncated ? ' <span class="bad">cut short</span>' : ""}</span></div>
${a.error ? `<div class="err">${esc(a.error)}${a.repeats ? ` <span class="muted">(same as attempt ${a.repeats})</span>` : ""}</div>` : ""}
<details><summary>Lean's feedback, the model's thinking and the attempt</summary>
${a.detail ? `<p class="small">Lean's feedback</p><pre>${esc(a.detail)}</pre>` : ""}
${a.thinking ? `<p class="small">The model's thinking</p><pre>${esc(a.thinking)}</pre>` : ""}
${a.prose ? `<p class="small">What it wrote around the proof</p><pre>${esc(a.prose)}</pre>` : ""}
<p class="small">The attempt</p><pre>${esc(a.candidate)}</pre>
</details>
</div>`,
    )
    .join("\n");

  return page(
    `${x.id}: Mack benchmark`,
    `<p class="crumbs"><a href="../../index.html#leaderboard">Leaderboard</a> / <a href="../../models/${esc(modelSlug(r))}.html">${esc(models(r))}</a> / <a href="../${esc(r.folder)}.html">${esc(setLabel(r.set))}, ${day(r.startedAt)}</a></p>
<h1 style="font-size:28px;margin:14px 0 4px">${esc(x.id)} ${status}</h1>
${origin ? `<p class="muted" style="margin:0 0 8px">${origin.url ? `<a href="${esc(origin.url)}">${esc(origin.label)}</a>` : esc(origin.label)}</p>` : ""}
${words || source ? `<section style="padding-top:10px"><h2>The problem</h2>${words ? `<div class="card statement">${esc(words)}</div>` : ""}${source ? `<details${words ? "" : " open"} style="margin-top:10px"><summary>As given to the model, in Lean</summary><pre class="code">${esc(source.trim())}</pre></details>` : ""}</section>` : ""}
<div class="kpis">
${kpi(dur(x.ms), "time")}
${kpi(String(x.attempts), "model attempts", auto ? "none needed" : verified ? `verified on #${verified.n}` : "")}
${kpi(usd(x.usd), "cost")}
${rows.length ? kpi(`${tokens(tokIn)} / ${tokens(tokOut)}`, "tokens in / out") : ""}
${modelMs ? kpi(dur(modelMs), "in model attempts", `${dur(x.ms - modelMs)} other`) : autoMs ? kpi(dur(autoMs), "in automation", `${dur(otherMs)} set-up and planning`) : ""}
</div>
<section><h2>How it went</h2>
<div class="card story">${story.map((t) => `<p>${t}</p>`).join("")}
${timebar}</div></section>
${
  rows.length
    ? `<section><h2>Attempts</h2>${
        r.traces
          ? `<p class="note traces">Below, each attempt's thinking is cut at ${LOG_LIMITS.thinking.toLocaleString("en-US")} characters. <a href="${esc(tracesUrl(r.traces, x.id))}">Every attempt's full thinking and reply</a> is on Hugging Face.</p>`
          : ""
      }<div class="attempts">${attempts}</div></section>`
    : ""
}
${
  x.timeline?.length
    ? `<section><h2>Every step</h2><div class="card"><ol class="steps-list">${x.timeline.map((t) => `<li><span class="t">${clock(t.t)}</span>${esc(t.message)}</li>`).join("")}</ol></div></section>`
    : ""
}
${x.proof ? `<section><h2>The verified proof${tip(TIPS.verified)}</h2><pre class="code">${esc(x.proof)}</pre></section>` : ""}
<p class="small"><a href="${esc(repo)}/blob/main/benchmarks/runs/${esc(r.folder)}/attempts.jsonl">attempts.jsonl</a></p>`,
    "../../",
    repo,
    words ? MATH_HEAD : "",
  );
}

/** Whether a problem has a deep-dive page: it has attempts, steps or a proof to show. */
/** The methods, how each works, and where it comes from: the methodology page's table. */
const METHODS: { label: string; from: string; how: string }[] = [
  { label: METHOD_LABELS.single, from: "Mack", how: "The model writes a whole Lean proof; Lean checks it; the errors go back and the model revises. Several chains can run at once, and a chain starts over from a clean conversation after a set number of revisions." },
  { label: METHOD_LABELS.decompose, from: "Mack", how: "Attempts first. If they fail, a planning model splits the statement into lemmas; each lemma is proved like a problem of its own (and split again, to a set depth), then the pieces are put back together and the whole proof is verified." },
  { label: METHOD_LABELS.research, from: "Mack", how: "Rounds, as the strongest proving systems work: several plans in words checked by a referee, worked at once by attempts and by a split into lemmas, every helper lemma Lean accepts kept for later attempts, and each round re-planned from what failed with twice the attempts." },
  { label: METHOD_LABELS.steps, from: "Mack", how: "The proof is built one tactic at a time on Lean's live proof states (the REPL). Only steps Lean accepts are kept; the most promising state (fewest, smallest goals) is extended next." },
  { label: METHOD_LABELS.search, from: "Open Math Harness", how: "A tree of partial proofs. Workers continue chosen nodes; the harness scores each child with Lean (scoring v3: only steps Lean closes count) and picks the next nodes. Limits: workers per round, rounds, fan-out, calls per worker, a model-call budget." },
  { label: METHOD_LABELS.ultramath, from: "Open Math Harness", how: "Several agents attack one problem, each on a direction registered on a shared board; duplicates are refused, and abandoned directions are posted with a reason. Limits: members, rounds, a model-call budget." },
];

/** What a run may turn on, and what each changes. */
const PROCEDURES: { name: string; when: string; what: string }[] = [
  { name: "Strict verifier", when: "always", what: "The acceptance check below. Ported from Open Math Harness." },
  { name: "Linters off", when: "always", what: "Lean's style warnings are not errors and are not shown to the model." },
  { name: "Dead-tactic repair", when: "attempts, decompose", what: "A tactic after the goal is already closed is removed instead of costing an attempt." },
  { name: "Name repair", when: "attempts, decompose", what: "A lemma name Mathlib does not have is replaced when exactly one real name fits." },
  { name: "Automation sweep", when: "if on", what: "rfl, decide, omega, norm_num, simp, linarith, nlinarith, positivity, ring, aesop, grind… tried before any model call and on every gap a proof leaves." },
  { name: "Premise selection", when: "if on", what: "The Mathlib theorems the statement most likely needs are given with the problem." },
  { name: "Easier versions first", when: "if on", what: "Special cases and the key lemma are proved first and offered to every attempt." },
  { name: "Lemma pool", when: "if on", what: "Helper lemmas from problems already solved in the same run are offered to later ones. Never shared between runs." },
  { name: "Prover model", when: "if set", what: "A model trained for Lean writes the attempts; the main model plans. Several make an ensemble." },
  { name: "Thinking level", when: "if set", what: "The reasoning effort asked of the models; otherwise each model's default." },
];

/** The full methodology: what is measured, on what, how, and what can and cannot be checked. */
export function methodologyPage(repo: string): string {
  const sets = BENCH_SETS.map(
    (set) => `<tr><td><b>${esc(set.label)}</b></td><td>${set.problems.length}</td><td class="wrap">${esc(set.blurb)}</td></tr>`,
  ).join("\n");
  const methods = METHODS.map((m) => `<tr><td><b>${esc(m.label.replace(/ \(.*\)$/, ""))}</b></td><td>${m.from === "Mack" ? '<span class="pill">Mack</span>' : '<span class="pill omh">Open Math Harness</span>'}</td><td class="wrap">${esc(m.how)}</td></tr>`).join("\n");
  const procedures = PROCEDURES.map((x) => `<tr><td><b>${esc(x.name)}</b></td><td class="muted">${esc(x.when)}</td><td class="wrap">${esc(x.what)}</td></tr>`).join("\n");
  const failures = Object.values(FAILURES)
    .map((f) => {
      const text = f === FAILURES.other ? "Any other Lean error: the problem page shows the last one." : f.fix[0].toUpperCase() + f.fix.slice(1) + ".";
      return `<tr><td><b>${esc(f.label)}</b></td><td class="wrap">${esc(text)}</td></tr>`;
    })
    .join("\n");
  const toc = [
    ["solved", "What counts as solved"],
    ["protocols", "Protocols"],
    ["sets", "Problem sets"],
    ["sample", "Which problems"],
    ["methods", "Methods"],
    ["procedures", "Procedures"],
    ["limits", "Limits and budgets"],
    ["time", "Time and cost"],
    ["scoring", "Scoring"],
    ["failures", "Why problems fail"],
    ["checks", "What is checked"],
  ]
    .map(([id, t]) => `<a class="pill" href="#${id}">${t}</a>`)
    .join(" ");
  return page(
    "Methodology · Mack benchmark",
    `<section class="hero compact">
<h1>Methodology</h1>
<p class="lead">How every run on this site is made and scored.</p>
<p class="toc">${toc}</p>
</section>
<section id="solved">
<h2>What counts as solved</h2>
<p class="sub">Lean decides, never the model. A proof is accepted only when all of these hold:</p>
<ul class="bullets">
<li>The theorem statement and the file's preamble are unchanged, character for character.</li>
<li>Lean elaborates the file with no error.</li>
<li>No <code>sorry</code>, and no axioms beyond Lean's three standard ones (<code>propext</code>, <code>Classical.choice</code>, <code>Quot.sound</code>).</li>
<li>The proved theorem's fully elaborated type is identical to the original statement's.</li>
<li>No forbidden shortcuts (new axioms, <code>native_decide</code>, editing the statement).</li>
</ul>
<p class="note">Lean's report is read only after a random per-run marker, so text a proof prints cannot fake a pass.</p>
</section>
<section id="protocols">
<h2>Protocols</h2>
<p class="sub">Two ways to run a model, never ranked together.</p>
<div class="scroll"><table class="stack"><thead><tr><th>Protocol</th><th>Each problem gets</th><th>Compares with</th></tr></thead><tbody>
<tr><td><b>Pass@k</b> <span class="pill">lab standard</span></td><td class="wrap">Up to k independent samples, each from the same opening prompt with no Lean feedback, checked exactly as the model wrote it: no automation, repairs, hints or lemmas from other problems. Solved if any sample is verified.</td><td class="wrap">Published pass@k, as DeepSeek-Prover, Kimina and Goedel report it (usually pass@32).</td></tr>
<tr><td><b>Mack agent</b></td><td class="wrap">Up to k attempts that revise from Lean's errors, with Lean's automation, name and tactic repairs, premise hints and the chosen method.</td><td class="wrap">Other Mack agent runs, and agent-style systems with an attempt budget.</td></tr>
</tbody></table></div>
<p class="note">Both: every problem independent of the others, the same budget for each, the same verifier.</p>
</section>
<section id="sets">
<h2>Problem sets</h2>
<div class="scroll"><table class="stack"><thead><tr><th>Set</th><th>Problems</th><th>What it is</th></tr></thead><tbody>
${sets}
</tbody></table></div>
<p class="note">miniF2F (MIT) and PutnamBench (Apache-2.0) statements, as formalized upstream. Rates on different sets are not comparable.</p>
</section>
<section id="sample">
<h2>Which problems</h2>
<ul class="bullets">
<li><b>Fixed order.</b> Each set has one fixed pseudo-random order; a run of n problems takes the first n. Two runs of the same size always face the same problems, and 20 is part of 50.</li>
<li><b>Ranked by size.</b> Each set's leaderboard has one table per sample size, the whole set first. Runs in a table faced the same problems and are ranked against each other; rates from different sizes are not compared, since a sample can be easier or harder than the set.</li>
<li><b>Skipped counts as unsolved.</b> If a run stops or spends its budget, the problems left still count, so stopping early cannot raise a score.</li>
</ul>
</section>
<section id="methods">
<h2>Methods</h2>
<div class="scroll"><table class="stack"><thead><tr><th>Method</th><th>From</th><th>How it works</th></tr></thead><tbody>
${methods}
</tbody></table></div>
<p class="note">Each run lists its harness: Mack's version, the Open Math Harness commit it follows and the procedures used. Runs from different harnesses are not the same experiment.</p>
</section>
<section id="procedures">
<h2>Procedures</h2>
<div class="scroll"><table class="stack"><thead><tr><th>Procedure</th><th>Used</th><th>What it does</th></tr></thead><tbody>
${procedures}
</tbody></table></div>
</section>
<section id="limits">
<h2>Limits and budgets</h2>
<div class="scroll"><table class="stack"><thead><tr><th>Limit</th><th>What it bounds</th></tr></thead><tbody>
<tr><td><b>Attempts per problem</b></td><td class="wrap">Model calls that write a proof, across all chains. Automation does not count.</td></tr>
<tr><td><b>Attempts at once</b></td><td class="wrap">Parallel chains sharing that budget; the first verified proof stops the others.</td></tr>
<tr><td><b>Lean deadline</b></td><td class="wrap">Per check (600 s by default). A slower check is a failed attempt, never a pass.</td></tr>
<tr><td><b>Run budget</b></td><td class="wrap">USD the whole run may spend; when it is spent the remaining problems are skipped.</td></tr>
<tr><td><b>Search and swarm limits</b></td><td class="wrap">Rounds, workers, fan-out or members, and a model-call budget per problem.</td></tr>
</tbody></table></div>
</section>
<section id="time">
<h2>Time and cost</h2>
<ul class="bullets">
<li><b>Time</b> is wall-clock per problem: model calls, Lean checks and automation together. It depends on the provider's speed, the computer and how many Lean processes run at once, so compare it within a run more than across runs.</li>
<li><b>Time to first proof</b> on a problem page is when the verified proof arrived; the time bar shows each attempt.</li>
<li><b>Cost</b> is tokens times the model's price, as the run counted it. <b>Per solve</b> is the run's whole cost divided by problems solved.</li>
<li><b>Tokens</b> are what the provider reported. Each problem page keeps up to ${LOG_LIMITS.attempts} attempts, each with Lean's feedback.</li>
</ul>
</section>
<section id="scoring">
<h2>Scoring</h2>
<div class="scroll"><table class="stack"><thead><tr><th>Measure</th><th>Definition</th></tr></thead><tbody>
<tr><td><b>Solve rate</b></td><td class="wrap">Problems solved out of the whole sample (skipped included).</td></tr>
<tr><td><b>Range</b></td><td class="wrap">95% Wilson interval of the rate. 13 of 20 is 43–82%; two runs differ only when their ranges barely overlap.</td></tr>
<tr><td><b>Solved within k</b></td><td class="wrap">Problems solved within ${WITHIN.join(", ")} model attempts. For a pass@k run it is pass@1, 4, 16… of the same samples; for an agent run, attempts learn from Lean's errors, so it is not pass@k.</td></tr>
<tr><td><b>By automation</b></td><td class="wrap">Solved by Lean's own tactics before any model wrote a proof (0 attempts). A floor every model starts from.</td></tr>
<tr><td><b>Attempts per solve</b></td><td class="wrap">Average attempts the solved problems took.</td></tr>
<tr><td><b>Contamination check</b></td><td class="wrap">Recent Putnam (${RECENT_YEARS.join(", ")}) against older Putnam. Much weaker on recent problems suggests memory helped on older ones.</td></tr>
</tbody></table></div>
</section>
<section id="failures">
<h2>Why problems fail</h2>
<p class="sub">Each failed attempt is labelled from Lean's errors; a problem's reason is its most common label.</p>
<div class="scroll"><table class="stack"><thead><tr><th>Label</th><th>Meaning, and what would help</th></tr></thead><tbody>
${failures}
</tbody></table></div>
</section>
<section id="checks">
<h2>What is checked</h2>
<div class="grid2">
<div class="card"><h3>Checked by CI on every run</h3><ul class="bullets">
<li>Every solved proof is re-verified with Lean and the strict verifier, against the same Mathlib.</li>
<li>The sample is exactly the fixed problems for its size, each with one result.</li>
<li>A run that fails either is not merged.</li>
</ul></div>
<div class="card"><h3>What the score counts as a failure</h3><ul class="bullets">
<li><b>The reply limit.</b> A reply cut off at the run's limit (thinking included) before it reached a proof is a failed attempt. A model that thinks at length pays for it; the limit is on every run's page and in the leaderboard's Thinking column.</li>
<li><b>Failed model calls.</b> A call the provider refuses, drops, or times out (after two retries for brief errors) is a failed attempt, not a free retry: the run had k attempts, and these were some of them. Slow models suffer most when a provider ends long replies early.</li>
<li><b>The provider's time limit.</b> Official runs call every model through Cheaper Inference, which ends any request after 795 seconds (about 13 minutes), streaming or not (<a href="https://www.cheaperinference.com/docs#timeouts">its docs</a>). So each reply must finish within that time as well as within the reply limit: the same rule for every model, but it weighs most on slow models and on the longest reasoning. A reply it ends is a failed call, counted as above.</li>
<li><b>Above 5% failed calls</b>, the score is published with a <span class="bad">⚠ calls failed</span> flag on the leaderboard and the run page says how many and why. It still ranks, but read it as a lower bound on the model.</li>
<li>Every failure is logged with its reason, attempt by attempt, on each problem's page and in the run's traces.</li>
</ul></div>
<div class="card"><h3>How runs are made</h3><ul class="bullets">
<li>Every run is made by the Mack repo's own workflow on one fixed cloud machine (GitHub Actions, 4 CPUs, 16 GB), so time and cost compare across models.</li>
<li>Time is measured on that machine, tokens as the provider reported them, cost from the provider's published prices.</li>
<li>Each run names one thinking level, the same for every request, so runs compare like for like.</li>
<li>Every model gets the same reply limit and temperature. Before any machine starts, one tiny real call with those exact settings checks the provider accepts them; a provider that refuses one stops the run instead of quietly lowering it.</li>
<li>A model call that fails or times out still spends its attempt and is logged as one. When more than 5% of a run's calls fail, the run is published with a warning beside its score (see below).</li>
<li>Each run's page says whether thinking came back at the level asked for (a model may ignore it) and whether the provider reported serving another model.</li>
<li>Every attempt's full trace (the whole thinking and reply, the Lean and Lean's verdict) is published to a Hugging Face dataset, linked from each problem's page; this site shows the first ${LOG_LIMITS.thinking.toLocaleString("en-US")} characters of each attempt's thinking.</li>
<li>Failed problems: a failure cannot be re-run for free, so its attempts are shown as logged.</li>
</ul></div>
</div>
<p class="note">Source: <a href="${esc(repo)}/tree/main/core/bench">core/bench</a> and <a href="${esc(repo)}/blob/main/core/lean/verify.ts">the verifier</a>.</p>
</section>`,
    "",
    repo,
  );
}

const hasPage = (x: BenchResult) => !!(x.log?.length || x.timeline?.length || x.proof);

/** Every page of the site, by path. */
/** A research problem as published: its folder's problem, goal statement and progress (core/research-store.ts). */
export type SharedResearch = {
  problem: ResearchProblem;
  /** Goal.lean, for a problem given in Lean; absent for one given in words. */
  goal?: string;
  progress: ResearchProgress;
  proof?: string;
  /** The research assistant's plan (notebook/.mack/plan.json), for a problem given in words: its Proved list is what Lean accepted. */
  plan?: Pick<Plan, "goal" | "outlook" | "steps" | "proved">;
  /** Each session's kept trace (traces/<id>.jsonl.gz), by session id. */
  traces?: Record<string, TraceAttempt[]>;
  /** The assistant's conversation: notebook/.mack/session.json's messages, or notebook/CHAT.md as it was shared. */
  conversation?: { role: string; content?: string; source?: string; results?: { name: string; ok: boolean; output: string }[] }[];
  chat?: string;
  /** The papers Mack wrote of its verified results (notebook/paper/*.pdf), relative to the problem folder. */
  papers?: string[];
};
const provedCount = (r: SharedResearch) => r.plan?.proved?.length ?? 0;

const STATUS_LABEL = { solved: "Solved", partial: "Partial results", open: "Open" } as const;

/** The catalogue problems a research folder is on, with what it claims and what Lean verified: for credit. */
export function catalogWork(research: SharedResearch[]): { slug: string; by?: string; catalog?: string; solution?: string; proved: number; at: number }[] {
  return research
    .filter((r) => r.problem.catalog)
    .map((r) => {
      const goal = r.plan?.proved?.find((p) => p.file === "Goal.lean") as { at?: number } | undefined;
      return {
        slug: r.problem.slug,
        by: r.problem.by,
        catalog: r.problem.catalog,
        solution: r.problem.solution,
        proved: (r.plan?.proved?.length ?? 0) + r.progress.lemmas.length,
        at: goal?.at ?? Number.MAX_SAFE_INTEGER,
      };
    })
    .sort((a, b) => a.at - b.at || a.slug.localeCompare(b.slug));
}

/** problems-status.json: who solved or worked on each catalogue problem (the app's Problems page reads it). */
export function problemStatus(research: SharedResearch[], catalog: CatalogEntry[]): ProblemStatus {
  const index = new Map(catalog.map((e) => [e.id, e]));
  const { solvedBy } = credits(catalogWork(research), index);
  const out: ProblemStatus = {};
  for (const w of catalogWork(research)) {
    if (!w.catalog || !index.has(w.catalog)) continue;
    const cur = out[w.catalog] ?? { slug: w.slug };
    const s = solvedBy.get(w.catalog);
    if (s) Object.assign(cur, { solvedBy: s.login, slug: s.slug });
    if (w.by && s?.login !== w.by) cur.workedOnBy = [...new Set([...(cur.workedOnBy ?? []), w.by])];
    out[w.catalog] = cur;
  }
  return out;
}

/** The problem catalogue on the site: what has been solved and by whom, work in progress, and the contributors' standings. */
export function problemsPage(research: SharedResearch[], catalog: CatalogEntry[], repo: string): string {
  const index = new Map(catalog.map((e) => [e.id, e]));
  const work = catalogWork(research);
  const { standings, solvedBy } = credits(work, index);
  const solved = [...solvedBy].map(([id, s]) => ({ e: index.get(id)!, ...s }));
  const progress = work.filter((w) => w.catalog && index.has(w.catalog) && !(solvedBy.get(w.catalog)?.slug === w.slug) && w.proved > 0);
  const who = (login: string) => `<a href="https://github.com/${esc(login)}">@${esc(login)}</a>`;
  const counts = (["open", "known", "exercise"] as const).map((k) => `${catalog.filter((e) => e.kind === k).length.toLocaleString("en-US")} ${KIND_LABEL[k].toLowerCase()}s`).join(", ");
  return page(
    "Problems · Mack benchmark",
    `<section class="hero compact"><h1>Problems</h1>
<p class="muted">${catalog.length.toLocaleString("en-US")} problems stated in Lean (${counts}), from <a href="https://github.com/google-deepmind/formal-conjectures">formal-conjectures</a>. Pick one in Mack (Problems), work on it, and share it: CI checks a solution against the catalogue's statement with Lean, and once the pull request is merged it is credited here.</p>
<div class="kpis">${kpi(String(solved.length), "solved with Mack")}${kpi(String(standings.length), "contributors")}${kpi(String(progress.length), "in progress")}</div></section>
<section class="reveal"><h2>Solved</h2>${
      solved.length
        ? `<div class="scroll"><table><thead><tr><th>Problem</th><th>Kind</th><th>Points</th><th>Solved by</th></tr></thead><tbody>${solved
            .map((s) => `<tr><td><a href="research/${esc(s.slug)}.html">${esc(s.e.title)}</a> <code class="small">${esc(s.e.decl)}</code></td><td>${esc(KIND_LABEL[s.e.kind])}</td><td>${s.e.points}</td><td>${who(s.login)}</td></tr>`)
            .join("\n")}</tbody></table></div>`
        : '<p class="muted">Nothing solved yet. The first one is yours.</p>'
    }</section>
<section class="reveal"><h2>Standings</h2><p class="muted small">A solved problem scores its points (open ${catalog.find((e) => e.kind === "open")?.points ?? 100}, known result ${catalog.find((e) => e.kind === "known")?.points ?? 20}, exercise ${catalog.find((e) => e.kind === "exercise")?.points ?? 5}); work on a problem not yet solved scores ${PARTIAL_POINTS} per result Lean verified, up to ${PARTIAL_CAP}.</p>${
      standings.length
        ? `<div class="scroll"><table><thead><tr><th>#</th><th>Contributor</th><th>Points</th><th>Solved</th><th>Partial results</th></tr></thead><tbody>${standings
            .map((c, i) => `<tr><td>${i + 1}</td><td>${who(c.login)}</td><td><b>${c.points}</b></td><td class="wrap">${c.solved.map((x) => `<a href="research/${esc(x.slug)}.html">${esc(x.title)}</a>`).join(", ")}</td><td class="wrap">${c.partial.map((x) => `<a href="research/${esc(x.slug)}.html">${esc(x.title)}</a> (${x.proved})`).join(", ")}</td></tr>`)
            .join("\n")}</tbody></table></div>`
        : '<p class="muted">No contributors yet.</p>'
    }</section>
${
  progress.length
    ? `<section class="reveal"><h2>In progress</h2><ul class="bullets">${progress.map((w) => `<li><a href="research/${esc(w.slug)}.html">${esc(index.get(w.catalog!)!.title)}</a>: ${w.proved} result${w.proved === 1 ? "" : "s"} verified${w.by ? `, by ${who(w.by)}` : ""}</li>`).join("\n")}</ul></section>`
    : ""
}
<p class="note">The catalogue and how credit works: <a href="${esc(repo)}/tree/main/problems">problems/README.md</a>.</p>`,
    "",
    repo,
  );
}

/** The research overview: one card per problem, with its status and what Lean has verified so far. */
export function researchPage(items: SharedResearch[], repo: string): string {
  const cards = items
    .map((item) => {
      const { problem, progress } = item;
      const status = researchStatus(progress, provedCount(item));
      const spent = progress.sessions.reduce((s, x) => s + x.usd, 0);
      const hours = progress.sessions.reduce((s, x) => s + x.ms, 0) / 3600_000;
      return `<a class="card link-card" href="research/${esc(problem.slug)}.html"><h3>${esc(problem.title)} <span class="pill ${status === "solved" ? "ok" : status === "partial" ? "warn" : ""}">${STATUS_LABEL[status]}</span></h3>
<p class="muted">${esc(problem.goal.slice(0, 260))}${problem.goal.length > 260 ? "…" : ""}</p>${problem.link ? `<p class="small muted">Kept in ${esc(problem.link.repo)}</p>` : ""}${problem.by ? `<p class="small muted">by @${esc(problem.by)}</p>` : ""}
<div class="kpis">${kpi(String(progress.lemmas.length + provedCount(item)), "verified by Lean")}${kpi(String(progress.sessions.length), "sessions")}${kpi(`${hours.toFixed(1)} h`, "worked")}${kpi(usd(spent), "spent")}</div></a>`;
    })
    .join("\n");
  return page(
    "Research: Mack benchmark",
    `<section class="hero compact"><h1>Research</h1>
<p class="muted">Long-running work on hard and open problems, in sessions on GitHub's machines. Only what Lean verified counts: every lemma here was checked again by CI, with no <code>sorry</code> and only the standard axioms.</p></section>
<section class="reveal">${cards || '<p class="muted">No research problems yet.</p>'}</section>
<p class="note">How it works and how to add a problem: <a href="${esc(repo)}/tree/main/research">research/README.md</a>. How well each setup does at research: <a href="research-bench.html">the research benchmark</a>. Problems to pick, and who solved what: <a href="problems.html">Problems</a>.</p>`,
    "",
    repo,
  );
}

/** Why a session's attempts failed (core/research-report.ts): the verdict and the failures by kind. */
export function reportHtml(r: SessionReport): string {
  if (!r.attempts) return "";
  const rows = r.failures
    .map((f) => `<tr><td>${esc(f.label)}</td><td>${f.count}</td><td class="wrap small muted">${esc(f.hint)}</td><td class="wrap small"><code>${esc(f.example ?? "")}</code></td></tr>`)
    .join("\n");
  return `<section class="reveal"><h2>What went wrong</h2><p>${r.attempts} attempts, ${r.accepted} accepted by Lean${r.repeated ? `, <span class="bad">${r.repeated} repeated an earlier one word for word</span>` : ""}. ${esc(r.verdict)}</p>
${rows ? `<div class="scroll"><table><thead><tr><th>Why Lean refused</th><th>Attempts</th><th>What would fix it</th><th>Example</th></tr></thead><tbody>${rows}</tbody></table></div>` : ""}</section>`;
}

/** The research benchmark (research-bench/): every run's score, and each run's problems. */
export function researchBenchPage(runs: ResearchBenchRun[], repo: string): string {
  const sorted = [...runs].sort((x, y) => y.at.localeCompare(x.at));
  const table = sorted
    .map((r) => {
      const solved = r.results.filter((x) => x.solved).length;
      const spent = r.results.reduce((s, x) => s + x.usd, 0);
      return `<tr><td>${esc(r.at.slice(0, 10))}</td><td>${esc(r.model)} <span class="muted small">${esc(r.provider)}</span></td><td>${esc(r.method)}${r.effort !== "default" ? ` <span class="muted small">${esc(r.effort)}</span>` : ""}</td><td><b>${(100 * benchScore(r.results)).toFixed(1)}</b></td><td>${solved}/${r.results.length}</td><td>${r.hoursPer} h, ${usd(r.budgetPer)}</td><td>${usd(spent)}</td></tr>`;
    })
    .join("\n");
  const details = sorted
    .map((r) => {
      const all = mergeReports(r.results.flatMap((x) => (x.report ? [x.report] : [])));
      return `<details><summary><b>${esc(r.at.slice(0, 16).replace("T", " "))}</b> · ${esc(r.model)} · ${esc(r.method)}</summary><div class="scroll"><table><thead><tr><th>Problem</th><th>Outcome</th><th>Lemmas</th><th>Attempts</th><th>Cost</th><th>Most common failure</th></tr></thead><tbody>${r.results
        .map((x) => `<tr><td>${esc(x.slug)}</td><td class="${x.solved ? "ok" : ""}">${x.solved ? "solved" : esc(x.outcome)}</td><td>${x.lemmas}</td><td>${x.attempts}</td><td>${usd(x.usd)}</td><td class="wrap small">${x.report?.failures[0] ? `${esc(x.report.failures[0].label)} (${x.report.failures[0].count})` : ""}</td></tr>`)
        .join("\n")}</tbody></table></div>${all.attempts ? `<p class="small">${esc(all.verdict)}</p>` : ""}</details>`;
    })
    .join("\n");
  return page(
    "Research benchmark · Mack benchmark",
    `<p class="crumbs"><a href="research.html">Research</a> / benchmark</p>
<section class="hero compact"><h1>Research benchmark</h1>
<p class="muted">A fixed ladder of known results, from a warm-up to Euler's theorem on odd perfect numbers, each given the same time and budget from scratch. A solved problem scores 1; an unsolved one up to 0.5 for the lemmas Lean verified on the way. It measures whether Mack is getting better at long research work, not just at short proofs.</p></section>
<section class="reveal"><div class="scroll"><table><thead><tr><th>Date</th><th>Model</th><th>Method</th><th>Score</th><th>Solved</th><th>Per problem</th><th>Spent</th></tr></thead><tbody>${table || '<tr><td colspan="7" class="muted">No runs yet.</td></tr>'}</tbody></table></div></section>
${details ? `<section class="reveal"><h2>Runs</h2>${details}</section>` : ""}
<p class="note">The problems and how to run it: <a href="${esc(repo)}/tree/main/research-bench">research-bench/README.md</a>.</p>`,
    "",
    repo,
  );
}

/** One session's trace: every attempt with its thinking (cut as on run pages), reply and Lean, and a link to the full file. */
export function researchTracePage(item: SharedResearch, id: string, attempts: TraceAttempt[], repo: string): string {
  const { problem } = item;
  const session = item.progress.sessions.find((x) => x.id === id);
  const cut = (t: string | undefined, n: number) => (t && t.length > n ? `${t.slice(0, n)}\n… (${(t.length - n).toLocaleString("en-US")} more characters in the full trace)` : (t ?? ""));
  const rows = attempts
    .map((x, i) => {
      const ok = /solved|accepted|verified/i.test(x.outcome ?? "");
      return `<details${i < 2 ? " open" : ""}><summary><b>#${x.n ?? i + 1}</b> <code>${esc(x.problem ?? "")}</code> <span class="pill ${ok ? "ok" : ""}">${esc(x.outcome ?? "?")}</span> <span class="muted small">${esc(x.kind ?? "")}${x.model ? ` · ${esc(x.model)}` : ""}${x.tokens ? ` · ${x.tokens.toLocaleString("en-US")} tokens` : ""}${x.ms ? ` · ${Math.round(x.ms / 1000)} s` : ""}</span></summary>
${x.thinking ? `<p class="small muted">Thinking</p><pre>${esc(cut(x.thinking, LOG_LIMITS.thinking))}</pre>` : ""}${x.reply ? `<p class="small muted">Reply</p><pre>${esc(cut(x.reply, LOG_LIMITS.prose * 2))}</pre>` : ""}${x.candidate ? `<p class="small muted">Lean sent to the verifier</p><pre class="code">${esc(cut(x.candidate, LOG_LIMITS.candidate))}</pre>` : ""}${x.lean ? `<p class="small muted">Lean's verdict</p><pre>${esc(cut(x.lean, LOG_LIMITS.detail))}</pre>` : ""}</details>`;
    })
    .join("\n");
  const file = session?.trace ?? `traces/${id}.jsonl.gz`;
  return page(
    `${problem.title}: session ${id} trace · Mack benchmark`,
    `<p class="crumbs"><a href="../../research.html">Research</a> / <a href="../${esc(problem.slug)}.html">${esc(problem.title)}</a> / session ${esc(id)}</p>
<section class="hero compact" style="padding:14px 0 4px"><h1 style="font-size:26px">Session ${esc(id)}: every attempt</h1>
<p class="muted">${session ? `${esc(session.method)} with ${esc(session.model)} · ${session.attempts} attempts · ${Math.round(session.ms / 60000)} min · ${usd(session.usd)} · ${esc(session.outcome)}` : ""}</p>
<p class="note">Long thinking is cut here. The whole trace, one JSON line per attempt: <a href="${esc(repo)}/raw/main/research/${esc(problem.slug)}/${esc(file)}">${esc(file)}</a> (gzip).</p></section>
${reportHtml(sessionReport(attempts))}
<section class="reveal"><h2>Every attempt</h2>${rows || '<p class="muted">The trace is empty.</p>'}</section>`,
    "../../",
    repo,
  );
}

/** The research assistant's conversation, message by message, with its tool calls folded. */
export function researchChatPage(item: SharedResearch, repo: string): string {
  const { problem } = item;
  const who = (m: { role: string; source?: string }) => (m.role === "assistant" ? "Assistant" : m.source === "auto" ? "Autopilot" : m.source === "mack" || m.source === "reminder" ? "Mack" : "Person");
  const body = item.conversation?.length
    ? item.conversation
        .map((m) =>
          m.role === "tool"
            ? (m.results ?? []).map((r) => `<details class="small"><summary><code>${esc(r.name)}</code> <span class="${r.ok ? "ok" : "bad"}">${r.ok ? "ok" : "failed"}</span></summary><pre>${esc(maskSecrets(r.output.slice(0, LOG_LIMITS.detail * 2)))}</pre></details>`).join("\n")
            : `<div class="card" style="margin:10px 0"><p class="small muted"><b>${who(m)}</b></p><pre style="white-space:pre-wrap">${esc(maskSecrets((m.content ?? "").slice(0, 20_000)))}</pre></div>`,
        )
        .join("\n")
    : `<pre style="white-space:pre-wrap">${esc(maskSecrets(item.chat ?? ""))}</pre>`;
  return page(
    `${problem.title}: conversation · Mack benchmark`,
    `<p class="crumbs"><a href="../../research.html">Research</a> / <a href="../${esc(problem.slug)}.html">${esc(problem.title)}</a> / conversation</p>
<section class="hero compact" style="padding:14px 0 4px"><h1 style="font-size:26px">The assistant's conversation</h1>
<p class="note">As kept in <a href="${esc(repo)}/tree/main/research/${esc(problem.slug)}/notebook">the notebook</a>, keys masked. What it says was proved counts only where the Proved list says Lean checked it.</p></section>
<section class="reveal">${body}</section>`,
    "../../",
    repo,
  );
}

/** One research problem: the goal in words and in Lean, every verified lemma, and every session. */
export function researchProblemPage(item: SharedResearch, repo: string): string {
  const { problem, goal, progress, proof, plan } = item;
  const status = researchStatus(progress, provedCount(item));
  const STEP_MARK = { todo: "○", doing: "◐", done: "●", stuck: "✕", dropped: "–" } as const;
  const planHtml = plan
    ? `<section class="reveal"><h2>The assistant's plan</h2><div class="card">${plan.outlook ? `<p>${esc(plan.outlook)}</p>` : ""}<ul class="bullets checks">${plan.steps
        .map((st) => `<li><span class="${st.status === "done" ? "ok" : st.status === "stuck" ? "bad" : "muted"}">${STEP_MARK[st.status]}</span> <b>${esc(st.title)}</b>${st.verified ? ' <span class="pill ok">verified</span>' : ""}${st.result ? `<br><span class="small muted">${esc(st.result.slice(0, 400))}</span>` : ""}</li>`)
        .join("\n")}</ul></div></section>
<section class="reveal"><h2>Proved, as Lean decided (${plan.proved?.length ?? 0})</h2>${(plan.proved ?? [])
        .map((x) => `<div class="card" style="margin-bottom:10px"><b><code>${esc(x.theorem ?? x.file)}</code></b>${x.summary ? `<p>${esc(x.summary)}</p>` : ""}<p class="small muted"><a href="${esc(repo)}/blob/main/research/${esc(problem.slug)}/notebook/${esc(x.file)}">statement</a>${x.proof ? ` · <a href="${esc(repo)}/blob/main/research/${esc(problem.slug)}/notebook/${esc(x.proof)}">proof</a>` : ""} · ${x.how === "verify_lean" ? "strict verifier" : "proof run"}, re-checked by CI</p></div>`)
        .join("\n") || '<p class="muted">Nothing proved yet.</p>'}</section>`
    : "";
  const lemmas = progress.lemmas
    .map((l, i) => `<details${i < 3 ? " open" : ""} id="${esc(l.name)}"><summary><code>${esc(l.name)}</code> <span class="muted">· session ${esc(l.session)} · ${esc(l.at.slice(0, 10))}</span></summary><pre>${esc(l.source)}</pre></details>`)
    .join("\n");
  const sessions = [...progress.sessions]
    .reverse()
    .map((s) => `<tr><td>${esc(s.at.slice(0, 16).replace("T", " "))}</td><td>${esc(s.method)}</td><td>${esc(s.model)}${s.effort ? ` <span class="muted">${esc(s.effort)}</span>` : ""}</td><td>${s.attempts}${s.modelErrors ? ` <span class="bad">(${s.modelErrors} failed calls)</span>` : ""}</td><td>${Math.round(s.ms / 60000)} min</td><td>${usd(s.usd)}</td><td>${s.newLemmas.length}</td><td class="wrap">${esc(s.outcome)}${s.url ? ` · <a href="${esc(s.url)}">run</a>` : ""}${item.traces?.[s.id] ? ` · <a href="${esc(problem.slug)}/trace-${esc(s.id)}.html">trace</a>` : ""}</td></tr>`)
    .join("\n");
  return page(
    `${problem.title}: research · Mack benchmark`,
    `<p class="crumbs"><a href="../research.html">Research</a> / ${esc(problem.title)}</p>
<section class="hero compact" style="padding:14px 0 4px"><h1 style="font-size:30px">${esc(problem.title)} <span class="pill ${status === "solved" ? "ok" : status === "partial" ? "warn" : ""}">${STATUS_LABEL[status]}</span></h1>
<p>${esc(problem.goal)}</p>
${problem.by ? `<p class="small muted">Shared by <a href="https://github.com/${esc(problem.by)}">@${esc(problem.by)}</a></p>` : ""}
${problem.catalog ? `<p>${problem.solution ? `<span class="pill ok">Solved</span> Catalogue problem <code>${esc(problem.catalog)}</code>, proved in <a href="${esc(repo)}/blob/main/research/${esc(problem.slug)}/${esc(problem.solution)}">${esc(problem.solution)}</a>${problem.by ? ` by <a href="https://github.com/${esc(problem.by)}">@${esc(problem.by)}</a>` : ""}; CI checked it against the catalogue's statement.` : `Work on catalogue problem <code>${esc(problem.catalog)}</code>.`} <a href="../problems.html">All problems</a></p>` : ""}
${item.papers?.length ? `<p>Paper: ${item.papers.map((f) => `<a href="${esc(repo)}/raw/main/research/${esc(problem.slug)}/${esc(f)}">${esc(f.split("/").pop() ?? f)}</a>`).join(" · ")} <span class="small muted">(written by Mack from what Lean verified; the Lean is in its appendix)</span></p>` : ""}
${problem.link ? `<p>The work is kept in <a href="${esc(problem.link.url)}">${esc(problem.link.repo)}</a>, by ${esc(problem.link.contributor)}. Mack links to it and does not check it.</p>` : ""}
${problem.sources?.length ? `<p class="small muted">Sources: ${problem.sources.map((s) => (/^https?:/.test(s) ? `<a href="${esc(s)}">${esc(s)}</a>` : esc(s))).join(" · ")}</p>` : ""}</section>
${goal ? `<section class="reveal"><h2>The goal in Lean</h2><div class="card"><pre>${esc(goal)}</pre>${proof ? `<p class="ok">Proved: <a href="${esc(repo)}/blob/main/research/${esc(problem.slug)}/Proof.lean">Proof.lean</a></p>` : ""}</div></section>` : ""}
${planHtml}
${goal || progress.lemmas.length ? `<section class="reveal"><h2>Lemmas verified by Lean (${progress.lemmas.length})</h2>${lemmas || '<p class="muted">Nothing verified yet.</p>'}
<p class="note">All of them together: <a href="${esc(repo)}/blob/main/research/${esc(problem.slug)}/Lemmas.lean">Lemmas.lean</a>, re-checked by CI before every merge.</p></section>` : ""}
${item.conversation?.length || item.chat ? `<section class="reveal"><h2>The conversation</h2><p><a href="${esc(problem.slug)}/chat.html">Read the assistant's whole conversation</a>: every message, and every tool call with its result.</p></section>` : ""}
${item.traces ? reportHtml(mergeReports(Object.values(item.traces).map(sessionReport))).replace("<h2>What went wrong</h2>", "<h2>What went wrong, across every session</h2>") : ""}
<section class="reveal"><h2>Sessions</h2><div class="scroll"><table><thead><tr><th>Started</th><th>Method</th><th>Model</th><th>Attempts</th><th>Time</th><th>Cost</th><th>New lemmas</th><th>Outcome</th></tr></thead><tbody>${sessions || '<tr><td colspan="8" class="muted">No sessions yet.</td></tr>'}</tbody></table></div></section>`,
    "../",
    repo,
  );
}

export function buildSite(runs: SharedRun[], repo: string, research: SharedResearch[] = [], researchBench: ResearchBenchRun[] = [], catalog: CatalogEntry[] = []): Record<string, string> {
  const files: Record<string, string> = {
    "index.html": indexPage(runs, repo),
    "methodology.html": methodologyPage(repo),
    "research.html": researchPage(research, repo),
    "research-bench.html": researchBenchPage(researchBench, repo),
    "problems.html": problemsPage(research, catalog, repo),
    "problems-status.json": `${JSON.stringify(problemStatus(research, catalog))}\n`,
  };
  for (const r of research) files[`research/${r.problem.slug}.html`] = researchProblemPage(r, repo);
  for (const r of research) {
    for (const [id, attempts] of Object.entries(r.traces ?? {})) files[`research/${r.problem.slug}/trace-${id}.html`] = researchTracePage(r, id, attempts, repo);
    if (r.conversation?.length || r.chat) files[`research/${r.problem.slug}/chat.html`] = researchChatPage(r, repo);
  }
  for (const slug of new Set(runs.map((r) => modelSlug(r)))) files[`models/${slug}.html`] = modelPage(slug, runs, repo);
  for (const r of runs) {
    files[`runs/${r.folder}.html`] = runPage(r, repo);
    const set = BENCH_SETS.find((s) => s.id === r.set);
    for (const x of r.results) if (hasPage(x)) files[`runs/${r.folder}/${x.id}.html`] = problemPage(r, x, set?.problems.find((p) => p.id === x.id)?.source, repo);
  }
  return files;
}
