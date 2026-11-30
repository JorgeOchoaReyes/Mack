import Mathlib

theorem bench_es_even (n : ℕ) (hn : 2 ≤ n) (he : Even n) :
    ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧ (4 : ℚ) / n = 1 / (x : ℚ) + 1 / (y : ℚ) + 1 / (z : ℚ) := by
  sorry
