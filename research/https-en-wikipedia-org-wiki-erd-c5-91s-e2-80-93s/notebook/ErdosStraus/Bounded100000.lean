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

/-- Verification of the Erdős–Straus conjecture up to `100,000` (Obláth's 1950 bound):
1. Every integer `2 ≤ n ≤ 100000` admits a positive unit-fraction decomposition
   `4 / n = 1 / x + 1 / y + 1 / z`.
2. Every integer `3 ≤ n ≤ 100000` admits a decomposition with strictly increasing denominators
   `1 ≤ x < y < z`. -/
theorem erdosStraus_le_100000 :
    (∀ n : ℕ, 2 ≤ n → n ≤ 100000 → ErdosStrausSol n) ∧
    (∀ n : ℕ, 3 ≤ n → n ≤ 100000 → ErdosStrausDistinctSol n) := by
  sorry
