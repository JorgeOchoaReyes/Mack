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

## How a session works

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

Add `research/<slug>/problem.json` and `Goal.lean` (one `theorem … := by sorry`, with any
definitions it needs above it) in a pull request; the check makes sure Lean accepts the statement.
