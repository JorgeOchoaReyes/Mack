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
