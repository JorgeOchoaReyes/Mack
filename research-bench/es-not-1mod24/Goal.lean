import Mathlib

theorem bench_es_not_1mod24 (n : ℕ) (hn : 2 ≤ n) (h : n % 24 ≠ 1) :
    ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧ (4 : ℚ) / n = 1 / (x : ℚ) + 1 / (y : ℚ) + 1 / (z : ℚ) := by
  sorry
