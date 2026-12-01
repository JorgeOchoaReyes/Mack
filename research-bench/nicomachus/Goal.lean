import Mathlib

theorem bench_nicomachus (n : ℕ) :
    ∑ i ∈ Finset.range (n + 1), i ^ 3 = (∑ i ∈ Finset.range (n + 1), i) ^ 2 := by
  sorry
