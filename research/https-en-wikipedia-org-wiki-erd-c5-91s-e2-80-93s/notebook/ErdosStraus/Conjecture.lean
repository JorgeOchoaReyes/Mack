import Mathlib

/-- `ErdosStrausSol n` holds when `4 / n` can be written as a sum of three positive unit
fractions `1 / x + 1 / y + 1 / z`. -/
def ErdosStrausSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z

/-- `ErdosStrausDistinctSol n` holds when `4 / n` can be written as a sum of three strictly
increasing positive unit fractions `1 / x + 1 / y + 1 / z` with `1 ≤ x < y < z`.
(This matches `Erdos242.erdos_242` in DeepMind's `formal-conjectures`.) -/
def ErdosStrausDistinctSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 1 ≤ x ∧ x < y ∧ y < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z

/-- The **Erdős–Straus conjecture** (1948): for every integer `n ≥ 2`, there exist positive
integers `x, y, z` such that `4 / n = 1 / x + 1 / y + 1 / z`. -/
theorem erdos_straus_conjecture (n : ℕ) (hn : 2 ≤ n) :
    ErdosStrausSol n := by
  sorry
