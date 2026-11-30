import Mathlib

/-- `ErdosStrausSol n` holds when `4 / n` can be written as a sum of three positive unit
fractions `1 / x + 1 / y + 1 / z`. -/
def ErdosStrausSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z

/-- `ErdosStrausDistinctSol n` holds when `4 / n` can be written as a sum of three strictly
increasing positive unit fractions `1 / x + 1 / y + 1 / z` with `1 ≤ x < y < z`. -/
def ErdosStrausDistinctSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 1 ≤ x ∧ x < y ∧ y < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z

/-- Distinct-denominators equivalence for Erdős–Straus decompositions:
1. For `n = 2`, `4 / 2 = 2` cannot be written as `1 / x + 1 / y + 1 / z` with `1 ≤ x < y < z`.
2. For every `n ≥ 3`, `4 / n` has an Erdős–Straus decomposition if and only if it has one
   with strictly increasing denominators `1 ≤ x < y < z`. -/
theorem erdosStrausSol_iff_distinct :
    ¬ ErdosStrausDistinctSol 2 ∧
    ∀ n : ℕ, 3 ≤ n → (ErdosStrausSol n ↔ ErdosStrausDistinctSol n) := by
  sorry
