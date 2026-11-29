// Every paper Mack wrote of a problem: each one in its paper/ folder, newest
// first, with its title, date and how many verified results it states, to open
// as a PDF or as LaTeX, and a way to write a new one from what Lean has proved.

import { ExternalLink, FileCode, FileText, PenLine, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { api, errorText, type PaperInfo } from "../api";
import { Button, EmptyState, timeAgo } from "../components/ui";

type Props = { projectId: string; projectName: string };

export function PapersPage({ projectId, projectName }: Props) {
  const [papers, setPapers] = useState<PaperInfo[] | null>(null);
  const [writing, setWriting] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;
    void api.listPapers(projectId).then(
      (l) => live && setPapers(l),
      () => live && setPapers([]),
    );
    return () => {
      live = false;
    };
  }, [projectId, version]);

  const write = async () => {
    setWriting(true);
    setNote(null);
    try {
      const r = await api.writePaper(projectId);
      const pdf = r.pdf ? "" : r.buildError ? ` The PDF did not build with ${r.engine}: ${r.buildError}` : " No LaTeX is installed, so there is no PDF: open the .tex in Overleaf, or install Tectonic or TeX Live.";
      setNote({ ok: true, text: `Wrote "${r.title}": ${r.results} verified result${r.results === 1 ? "" : "s"}, $${r.usd.toFixed(2)}.${pdf}` });
      setVersion((v) => v + 1);
    } catch (e) {
      setNote({ ok: false, text: errorText(e) });
    } finally {
      setWriting(false);
    }
  };
  const open = (path: string) => void api.openPaper(projectId, path).catch((e) => setNote({ ok: false, text: errorText(e) }));

  return (
    <div className="page papers">
      <div className="page-head">
        <h1>Papers</h1>
        <p className="muted">
          LaTeX papers of what Lean verified in {projectName || "this problem"}: every theorem in them is one Lean accepted, with its Lean proof in the appendix. They are kept in the problem folder (<code>paper/</code>) and go along when you share the problem.
        </p>
        <Button icon={PenLine} loading={writing} onClick={() => void write()} title="Write a new paper from the results Lean has verified, with the chat's model">
          {writing ? "Writing the paper…" : "Write a new paper"}
        </Button>
      </div>
      {note && <div className={`notice ${note.ok ? "notice-ok" : "notice-bad"}`}>{note.text}</div>}
      {papers === null ? null : papers.length === 0 ? (
        <EmptyState icon={FileText} title="No papers yet">
          Once Lean has verified a result, write a paper of it here, with <code>/paper</code> in the chat, or with Write paper beside the plan's Proved list.
        </EmptyState>
      ) : (
        <ul className="paper-list">
          {papers.map((p, i) => (
            <li key={p.name} className="paper-card">
              <div className="paper-icon">
                <FileText size={20} />
              </div>
              <div className="paper-main">
                <div className="paper-title">
                  {p.title}
                  {i === 0 && <span className="paper-latest">Latest</span>}
                </div>
                <div className="paper-meta muted small">
                  {p.results > 0 && (
                    <span>
                      <ShieldCheck size={11} /> {p.results} verified result{p.results === 1 ? "" : "s"}
                    </span>
                  )}
                  <span>{timeAgo(p.at)}</span>
                  <code>{p.pdf ?? p.tex}</code>
                </div>
              </div>
              <div className="paper-actions">
                {p.pdf && (
                  <Button size="sm" icon={ExternalLink} onClick={() => open(p.pdf!)} title="Open the PDF in your PDF reader">
                    PDF
                  </Button>
                )}
                {p.tex && (
                  <Button size="sm" variant="ghost" icon={FileCode} onClick={() => open(p.tex!)} title="Open the LaTeX source">
                    .tex
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
