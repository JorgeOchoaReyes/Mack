import Mathlib

/-- `ErdosStrausSol n` holds when `4 / n` can be written as a sum of three positive unit
fractions `1 / x + 1 / y + 1 / z`. -/
def ErdosStrausSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z

/-- `ErdosStrausSolutionSet n` is the set of all ordered triples `(x, y, z) ∈ ℕ³` of positive
integers satisfying `4 / n = 1 / x + 1 / y + 1 / z` (whose cardinality is the Elsholtz–Tao
solution-counting function `f(n)`). -/
def ErdosStrausSolutionSet (n : ℕ) : Set (ℕ × ℕ × ℕ) :=
  {p | 0 < p.1 ∧ 0 < p.2.1 ∧ 0 < p.2.2 ∧
    (4 / n : ℚ) = 1 / p.1 + 1 / p.2.1 + 1 / p.2.2}

/-- **Sharp Denominator Bounds, Solution Finiteness, and Bounded Search (`SolutionBounds`)**:
1. Neither `n = 0` nor `n = 1` admits an Erdős–Straus decomposition (`f(0) = f(1) = 0`).
2. Every non-decreasing positive solution `0 < x ≤ y ≤ z` to `4 / n = 1 / x + 1 / y + 1 / z`
   satisfies:
   - `2 ≤ n`,
   - `n < 4 * x ≤ 3 * n`,
   - `n * x < (4 * x - n) * y ≤ 2 * n * x` and `2 * y ≤ 3 * n ^ 2`,
   - `(4 * x * y - n * (x + y)) * z = n * x * y`, `z ≤ n * x * y`, and `8 * z ≤ 9 * n ^ 4`.
3. For every `n : ℕ`, every `(x, y, z) ∈ ErdosStrausSolutionSet n` satisfies
   `8 * x ≤ 9 * n ^ 4`, `8 * y ≤ 9 * n ^ 4`, and `8 * z ≤ 9 * n ^ 4`, and
   `ErdosStrausSolutionSet n` is finite.
4. `ErdosStrausSol n` is equivalent to a finitely bounded search over
   `x ≤ (3 * n) / 4`, `y ≤ (3 * n ^ 2) / 2`, and `z ≤ (9 * n ^ 4) / 8`. -/
theorem erdosStraus_solution_bounds :
    (¬ ErdosStrausSol 0 ∧ ¬ ErdosStrausSol 1) ∧
    (∀ n x y z : ℕ, 0 < x → x ≤ y → y ≤ z →
      (4 / n : ℚ) = 1 / x + 1 / y + 1 / z →
        2 ≤ n ∧
        (n < 4 * x ∧ 4 * x ≤ 3 * n) ∧
        (n * x < (4 * x - n) * y ∧ (4 * x - n) * y ≤ 2 * n * x ∧ 2 * y ≤ 3 * n ^ 2) ∧
        ((4 * x * y - n * (x + y)) * z = n * x * y ∧ z ≤ n * x * y ∧ 8 * z ≤ 9 * n ^ 4)) ∧
    (∀ n : ℕ,
      (∀ p ∈ ErdosStrausSolutionSet n,
        8 * p.1 ≤ 9 * n ^ 4 ∧ 8 * p.2.1 ≤ 9 * n ^ 4 ∧ 8 * p.2.2 ≤ 9 * n ^ 4) ∧
      (ErdosStrausSolutionSet n).Finite) ∧
    (∀ n : ℕ,
      ErdosStrausSol n ↔
        ∃ x ≤ (3 * n) / 4, ∃ y ≤ (3 * n ^ 2) / 2, ∃ z ≤ (9 * n ^ 4) / 8,
          (x, y, z) ∈ ErdosStrausSolutionSet n) := by
  sorry
