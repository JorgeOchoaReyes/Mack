// The problem catalogue (core/problems.ts): open problems, known results to
// formalize and exercises, each with a Lean statement. Pick one and Mack makes
// a problem folder for it and starts the chat; share the work when Lean has
// accepted something, and once the pull request is merged the site credits you.

import { ExternalLink, GitPullRequest, Search, Trophy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { BENCH_SITE } from "../../core/bench/bench";
import { DIFFICULTY_LABEL, KIND_LABEL, type CatalogEntry, type Difficulty, type CatalogIndex, type ProblemKind, type ProblemStatus } from "../../core/problems";
import { api, errorText, type Project } from "../api";
import { Button } from "../components/ui";
import { TeX } from "../components/chat/Math";

/** Text with $…$ maths, as formal-conjectures writes its doc comments: the maths rendered, the rest as it is. */
function WithMath({ text }: { text: string }) {
  const parts = text.split(/(\$\$[^$]+\$\$|\$[^$]+\$)/g);
  // Outside the maths, **bold** is shown bold rather than with its asterisks.
  const words = (x: string, key: number) => x.split(/(\*\*[^*]+\*\*)/g).map((w, j) => (/^\*\*[^*]+\*\*$/.test(w) ? <b key={`${key}-${j}`}>{w.slice(2, -2)}</b> : w));
  return <>{parts.map((x, i) => (/^\$\$[^$]+\$\$$/.test(x) ? <TeX key={i} tex={x.slice(2, -2)} /> : /^\$[^$]+\$$/.test(x) ? <TeX key={i} tex={x.slice(1, -1)} /> : words(x, i)))}</>;
}

const PAGE = 60;

type Props = {
  /** A new problem folder was made: open its chat, starting with this message. */
  onStarted: (p: Project, firstMessage: string) => void;
};

export function ProblemsPage({ onStarted }: Props) {
  const [index, setIndex] = useState<CatalogIndex | null>(null);
  const [status, setStatus] = useState<ProblemStatus>({});
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState("");
  const [kind, setKind] = useState<ProblemKind | "all">("all");
  const [collection, setCollection] = useState("all");
  // Points: the least a problem must be worth (0 for any), and the order of the list.
  const [minPoints, setMinPoints] = useState(0);
  const [order, setOrder] = useState<"catalogue" | "easiest" | "most" | "fewest">("catalogue");
  const [difficulty, setDifficulty] = useState<Difficulty | "all">("all");
  // Unsolved problems only: open problems (nobody has solved them), less any someone has since solved with Mack.
  const [unsolved, setUnsolved] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [starting, setStarting] = useState("");

  useEffect(() => {
    let live = true;
    api
      .problemsIndex()
      .then((x) => live && setIndex(x))
      .catch((e) => live && setError(errorText(e)));
    api
      .problemsStatus()
      .then((x) => live && setStatus(x))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const collections = useMemo(() => [...new Set((index?.problems ?? []).map((p) => p.collection))].sort(), [index]);
  const matches = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const found = (index?.problems ?? []).filter((p) => {
      if (p.points < minPoints) return false;
      if (difficulty !== "all" && p.difficulty !== difficulty) return false;
      if (kind !== "all" && p.kind !== kind) return false;
      if (collection !== "all" && p.collection !== collection) return false;
      if (unsolved && (p.kind !== "open" || status[p.id]?.solvedBy)) return false;
      if (!words.length) return true;
      const hay = `${p.id} ${p.title} ${p.decl} ${p.excerpt} ${p.collection}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    // A stable sort: problems worth the same keep the catalogue's order.
    // "Start here": the easiest by estimate first, then the most points among equally easy ones.
    if (order === "easiest") return found.sort((a, b) => (a.ease ?? 99) - (b.ease ?? 99) || b.points - a.points);
    return order === "most" ? found.sort((a, b) => b.points - a.points) : order === "fewest" ? found.sort((a, b) => a.points - b.points) : found;
  }, [index, query, kind, collection, unsolved, status, minPoints, order, difficulty]);
  useEffect(() => setShown(PAGE), [query, kind, collection, unsolved, minPoints, order, difficulty]);
  const pointValues = useMemo(() => [...new Set((index?.problems ?? []).map((p) => p.points))].sort((a, b) => b - a), [index]);

  const start = async (p: CatalogEntry) => {
    setStarting(p.id);
    setError("");
    try {
      const proj = await api.problemsStart(p.id);
      onStarted(
        proj,
        `Work on this problem from the catalogue: read PROBLEM.md and Goal.lean, then make a plan. The goal is a proof of Goal.lean's theorem exactly as stated (do not change the file); verify it with verify_lean so it goes on the Proved list. Prove the lemmas and special cases it needs on the way.`,
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setStarting("");
    }
  };

  const solvedCount = Object.values(status).filter((s) => s.solvedBy).length;
  return (
    <div className="page problems">
      <div className="page-head">
        <h1>Problems</h1>
        <p className="muted">
          Open problems, known results not yet formalized, and exercises, each stated in Lean (from formal-conjectures). Pick one and Mack sets it up and starts working. When Lean accepts a proof of its statement, share it (Share → Copy into Mack): CI checks it, and once it is merged the site names you as the one who solved it.
        </p>
        <div className="row gap-sm">
          <a className="btn btn-secondary btn-sm" href={`${BENCH_SITE}problems.html`} target="_blank" rel="noreferrer">
            <Trophy size={14} /> <span>Solved and standings</span>
          </a>
        </div>
      </div>
      {error && <div className="notice notice-bad">{error}</div>}
      <div className="problems-filters">
        <label className="problems-search">
          <Search size={14} />
          <input className="input" placeholder="Search: Erdős 3, primes, OEIS A179524, or a problem ID…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <select className="input" value={kind} onChange={(e) => setKind(e.target.value as ProblemKind | "all")}>
          <option value="all">Every kind</option>
          {(Object.keys(KIND_LABEL) as ProblemKind[]).map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k]}s
            </option>
          ))}
        </select>
        <select className="input" value={collection} onChange={(e) => setCollection(e.target.value)}>
          <option value="all">Every collection</option>
          {collections.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select className="input" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty | "all")} aria-label="Difficulty" title="Estimated from the statement, not measured">
          <option value="all">Any difficulty</option>
          {(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map((d) => (
            <option key={d} value={d}>
              {DIFFICULTY_LABEL[d]}
            </option>
          ))}
        </select>
        <select className="input" value={minPoints} onChange={(e) => setMinPoints(Number(e.target.value))} aria-label="Points">
          <option value={0}>Any points</option>
          {pointValues.map((v) => (
            <option key={v} value={v}>
              {v}+ points
            </option>
          ))}
        </select>
        <select className="input" value={order} onChange={(e) => setOrder(e.target.value as typeof order)} aria-label="Order">
          <option value="catalogue">Catalogue order</option>
          <option value="easiest">Start here (easiest first)</option>
          <option value="most">Most points first</option>
          <option value="fewest">Fewest points first</option>
        </select>
        <label className="row gap-sm small">
          <input type="checkbox" checked={unsolved} onChange={(e) => setUnsolved(e.target.checked)} /> Unsolved problems only
        </label>
      </div>
      {index && (
        <p className="muted small">
          {matches.length.toLocaleString()} of {index.count.toLocaleString()} problems{solvedCount ? ` · ${solvedCount} solved with Mack so far` : ""}
        </p>
      )}
      {!index && !error && <p className="muted">Loading the catalogue…</p>}
      <ul className="problem-list">
        {matches.slice(0, shown).map((p) => {
          const st = status[p.id];
          return (
            <li key={p.id} className="problem-card">
              <div className="problem-main">
                <div className="problem-title">
                  {p.title}
                  <span className={`pill pill-${p.kind}`}>{KIND_LABEL[p.kind]}</span>
                  <span className="pill">{p.points} pts</span>
                  {p.difficulty && (
                    <span className={`pill pill-${p.difficulty}`} title="Estimated difficulty: from the statement's kind, length and the areas of maths it uses; not measured">
                      {DIFFICULTY_LABEL[p.difficulty]}
                    </span>
                  )}
                </div>
                {p.excerpt && (
                  <p className="problem-excerpt">
                    <WithMath text={p.excerpt} />
                  </p>
                )}
                <div className="muted small problem-meta">
                  <button className="problem-id" title="This problem's catalogue ID: click to copy it. Search by it to find the problem again." onClick={() => void navigator.clipboard.writeText(p.id).then(() => setCopied(p.id))}>
                    {copied === p.id ? "Copied" : p.id}
                  </button>
                  <span>{p.collection}</span>
                  <code>{p.decl}</code>
                  <a href={`https://github.com/${p.source.repo}/blob/${p.source.ref}/${p.source.path}#L${p.source.line}`} target="_blank" rel="noreferrer">
                    source <ExternalLink size={11} />
                  </a>
                  {st?.solvedBy && <span className="ok">Solved by @{st.solvedBy}</span>}
                  {!st?.solvedBy && st?.workedOnBy?.length ? <span>Worked on by {st.workedOnBy.map((x) => `@${x}`).join(", ")}</span> : null}
                </div>
              </div>
              <Button variant={st?.solvedBy ? "secondary" : "primary"} size="sm" loading={starting === p.id} disabled={!!starting} onClick={() => void start(p)}>
                Work on this
              </Button>
            </li>
          );
        })}
      </ul>
      {matches.length > shown && (
        <Button variant="secondary" onClick={() => setShown(shown + PAGE)}>
          Show more ({(matches.length - shown).toLocaleString()} left)
        </Button>
      )}
    </div>
  );
}

/** Open a pull request's research work as a new problem: to carry on from another computer. */
export function OpenFromPr({ onOpened }: { onOpened: (p: Project) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await api.projectFromPr(text);
      setText("");
      onOpened(r.project);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className="open-from-pr"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) void open();
      }}
    >
      <label className="small muted">
        <GitPullRequest size={12} /> Continue work from a pull request (another computer, or someone's shared work)
      </label>
      <div className="row gap-sm">
        <input className="input" placeholder="https://github.com/JorgeOchoaReyes/Mack/pull/118" value={text} onChange={(e) => setText(e.target.value)} />
        <Button size="sm" loading={busy} disabled={!text.trim()} type="submit">
          Open
        </Button>
      </div>
      {error && <div className="small bad">{error}</div>}
    </form>
  );
}
