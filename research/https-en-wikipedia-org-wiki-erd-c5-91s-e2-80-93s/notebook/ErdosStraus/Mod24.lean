import Mathlib

/-- `ErdosStrausSol n` holds when `4 / n` can be written as a sum of three positive unit
fractions `1 / x + 1 / y + 1 / z`. -/
def ErdosStrausSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z

/-- Modulo-24 covering for the Erdős–Straus conjecture:
every integer `n ≥ 2` with `n % 24 ≠ 1` (covering all multiples of `2` or `3`, and all
residue classes `n ≡ 2 (mod 3)`, `n ≡ 3 (mod 4)`, and `n ≡ 5 (mod 8)`) admits an explicit
parametric decomposition `4 / n = 1 / x + 1 / y + 1 / z`. -/
theorem erdosStraus_mod24 {n : ℕ} (hn : 2 ≤ n) (hmod : n % 24 ≠ 1) :
    ErdosStrausSol n := by
  sorry
