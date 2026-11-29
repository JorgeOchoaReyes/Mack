# Research

Long-running work on hard or open problems, one folder per problem, run in the background on
GitHub's machines by the **Research run** workflow (Actions → Research run → Run workflow).

```
research/<slug>/
  problem.json   what is wanted, in words: title, goal, sources
  Goal.lean      the target theorem, proved by `sorry`
  progress.json  every lemma Lean verified, and every session (method, model, time, cost, outcome)
  Lemmas.lean    Goal.lean's preamble and every verified lemma, in order
  Proof.lean     the goal proved, once a session proves it
```

## Two modes

- **goal**: Mack proves `Goal.lean` with a proof method (`research` by default), as below.
- **assistant**: give the problem **in words** (`problem.json`'s `goal`) and the research assistant
  works on it in auto mode, as in the app: it reads the literature, writes Lean statements
  (checking each and restating it in plain words), proves lemmas with proof runs or by hand, and
  keeps a plan. Its notes, Lean files and plan live in `research/<slug>/notebook/`, and the
  conversation carries over to the next session (`notebook/.mack/`). Only what a Lean verifier
  accepted goes on the plan's **Proved** list, and CI verifies every statement and proof pair on it
  again. On a cloud machine it has no shell, plugins or arbitrary HTTP, only its notebook, Lean,
  the web and proof runs.

## From the Mack app, and back

In a problem's chat, **Cloud → Continue on GitHub** sends the problem folder (its Lean files,
notes and plan) and the chat so far to a `handoff/<slug>-<time>` branch and starts an assistant
session from it, with the app's provider and model. **Bring results back** writes the newest
research pull request's notebook (or main's, once merged) into the folder, and its conversation
opens as a new chat. Only the repository's owner can do either: the app checks the GitHub
account, and the Research run and Official benchmark workflows refuse to run for anyone else.
The app's GitHub token needs Contents and Actions write access on this repository.

## Sharing a chat's work

Anyone can share, from a chat's **Review & PR** panel (or `/pr`), as a pull request on this
repository (from a fork for anyone but its owner):

- **Keep it in Mack**: the problem folder's text files and the chat (`notebook/CHAT.md`, secrets
  masked) go into `research/<slug>/notebook/`. CI checks every result on the plan's Proved list
  with the strict verifier before it can be merged.
- **Keep it in my repository**: new changes go to a pull request on the person's own
  repository first, then Mack gets `research/<slug>/problem.json` alone, with a `link` naming
  that repository. The research page lists the problem and links there; Mack's CI checks
  nothing of it, and says so.

## Who owns a problem

Each problem belongs to the GitHub account that shared it: `"by"` in its `problem.json` (a
problem without one belongs to the repository's owner). Everyone can read every problem on the
site, and anyone can propose a change to one as a pull request, but:

- a change to someone else's problem passes the **Research owners** check only once its owner
  approves the pull request on GitHub (an approval of the latest commit; a later push needs a new
  one);
- only a problem's owner can hand it to someone else or remove it;
- a new problem must name its own author as its owner.

Sharing from the app never touches someone else's problem: a name already taken gets a new
folder (`<name>-2`). The check runs from the base branch's code, so a pull request cannot change
the rules it is judged by. For it to block merging, make **research-owners** a required status
check on `main` (Settings → Branches).

## Traces

Every session keeps its full trace in the problem folder, `traces/<session>.jsonl.gz`: one JSON
line per attempt, with the whole thinking, the reply, the Lean sent and Lean's verdict (keys
masked; read it with `zcat`). A trace over 20 MB compressed keeps every attempt with its thinking
cut. The site shows each one as a page, linked from the session's row, and the assistant's
conversation (`notebook/.mack/session.json`, or a shared chat) as another. Traces are a record:
nothing builds on them, and only what Lean verified counts.

## How a goal session works

1. It starts from every lemma earlier sessions verified: each one is offered to every attempt.
2. It works in rounds (with the `research` method: plans, a referee, attempts and splits in
   parallel, and a growing lemma library) until the goal is proved, the budget is spent, or its
   time is up. It stops itself after the hours given, well before the job's 6-hour limit.
3. Each lemma Lean verifies is checked again together with all the earlier ones (Lemmas.lean)
   and saved to disk the moment it passes, so a stop or a crash loses nothing.
4. The session opens a pull request with what it proved. The **Research progress** check
   re-verifies everything with Lean (no errors, no `sorry`, only the standard axioms).
   Merging it publishes the progress on the benchmark site's Research page, and the next
   session starts from it.

Only what Lean accepts is progress. Plans and failed attempts are in each session's traces
(the run's `research-traces` artifact), not here.

## Adding a problem

Add `research/<slug>/problem.json` (title and goal in words) in a pull request, and, for the
goal mode, `Goal.lean` (one `theorem … := by sorry`, with any definitions it needs above it); the
check makes sure Lean accepts the statement.
