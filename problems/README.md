# Problem catalogue

Problems to pick and solve with Mack, each stated in Lean: open problems, known results not yet
formalized, and exercises. They come from
[google-deepmind/formal-conjectures](https://github.com/google-deepmind/formal-conjectures)
(Apache-2.0, see `LICENSE-formal-conjectures`), and each one is kept only if its statement checks
with Mack's own Lean and Mathlib.

```
problems/
  index.json        every problem: id, title, kind, points, collection, where it comes from
  files/<file>.json the statements of one upstream file, with the definitions they need
```

| Kind | Points |
|---|---|
| Open problem | 100 |
| Known result to formalize | 20 |
| Exercise | 5 |

Work on a problem that is not solved yet scores 1 point per result Lean verified, up to 5.

## Solving one

1. In Mack, open **Problems** and pick one. Mack makes a problem folder with `Goal.lean` (the
   statement, with everything it needs), `PROBLEM.md`, and starts the chat on it.
2. Work on it with Mack. A solution is a proof of `Goal.lean` exactly as stated, verified by Lean
   (it goes on the plan's **Proved** list).
3. **Share → Copy into Mack** opens a pull request adding `research/<slug>/`. Its `problem.json`
   names the catalogue problem (`catalog`), you (`by`, your GitHub account), and the proof
   (`solution`).
4. CI (*Research progress*) checks the proof against the catalogue's statement **as main holds
   it** (not the copy in the pull request), every other result on the Proved list, and that the
   pull request was opened by the account it credits.
5. Once it is merged, the site's [Problems page](https://jorgeochoareyes.github.io/Mack/problems.html)
   names you as the one who solved it, and counts it in the standings. The first merged solution of
   a problem is the one credited.

To carry on on another computer, paste the pull request's link in Mack (problem menu → *Continue
work from a pull request*): it opens the notebook, plan and conversation as a new problem.

## Refreshing the catalogue

**Actions → Problem catalogue → Run workflow** imports formal-conjectures at a commit, checks every
statement with Lean, and opens a pull request with the result. Locally:
`node dist-electron/scripts/import-problems.js <formal-conjectures checkout>` then
`node dist-electron/scripts/check-problems.js <lean project> --prune`.
