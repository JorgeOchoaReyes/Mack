# Research benchmark

A fixed ladder of problems for measuring whether Mack is getting better at research: not at
short proofs (that is the benchmark in `bench/`), but at the long work of planning, splitting,
proving lemmas and assembling them. Each problem is a folder in the same form as `research/`:

```
research-bench/<slug>/
  problem.json   what is wanted, in words, with the known route
  Goal.lean      the target theorem, proved by `sorry`
```

| Problem | What | Difficulty |
|---|---|---|
| `nicomachus` | Σ i³ = (Σ i)² | warm-up |
| `es-even` | Erdős–Straus for even n | easy |
| `es-3mod4` | Erdős–Straus for n ≡ 3 (mod 4) | easy |
| `es-2mod3` | Erdős–Straus for n ≡ 2 (mod 3) | medium |
| `opn-prime-power` | no prime power is perfect | medium |
| `opn-not-square` | no perfect number is a square | hard |
| `es-not-1mod24` | Erdős–Straus for n ≢ 1 (mod 24) | hard: needs computation for the identities |
| `opn-1mod4` | an odd perfect number is 1 mod 4 | hardest: Euler's theorem on the way |

All are known results, so every one can be solved; what is measured is how far a setup gets in
the same time and budget.

## Running it

**Actions → Research benchmark → Run workflow**, with a provider, model, method and the hours
and dollars per problem. Each problem is worked on from scratch, one after another. The run
opens a pull request adding `runs/<id>.json`: per problem, whether it was solved, the lemmas
Lean verified, attempts, cost, and a report of why its attempts failed (the failure kinds the
proof benchmark uses, and how many attempts repeated an earlier one word for word).

The score is the mean over problems of 1 for a solved problem and, for an unsolved one, up to
0.5 for the lemmas it verified. Compare runs of the same hours and budget.

Locally: `node dist-electron/scripts/run-research-bench.js --provider … --model …
--workspace <lean project> [--problems a,b] [--hours 0.5] [--budget 2]`.
