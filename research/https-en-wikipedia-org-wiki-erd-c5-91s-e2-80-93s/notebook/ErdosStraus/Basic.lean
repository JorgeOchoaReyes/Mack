import Mathlib

/-- `ErdosStrausSol n` holds when `4 / n` can be written as a sum of three positive unit
fractions `1 / x + 1 / y + 1 / z`. -/
def ErdosStrausSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z

/-- Foundational equivalence and scaling for Erdős–Straus decompositions:
1. For any `n > 0`, `4 / n = 1 / x + 1 / y + 1 / z` over `ℚ` is equivalent to the
   cleared-denominator Diophantine equation `4 * x * y * z = n * (x * y + x * z + y * z)`.
2. If `d ∣ n` and `4 / d` has an Erdős–Straus decomposition, then so does `4 / n`. -/
theorem erdosStraus_basic {n : ℕ} (hn : 0 < n) :
    (ErdosStrausSol n ↔
      ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧
        4 * x * y * z = n * (x * y + x * z + y * z)) ∧
    (∀ d : ℕ, d ∣ n → ErdosStrausSol d → ErdosStrausSol n) := by
  sorry
