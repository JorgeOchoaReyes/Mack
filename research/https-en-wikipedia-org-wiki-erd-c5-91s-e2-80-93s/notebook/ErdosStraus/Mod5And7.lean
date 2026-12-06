import Mathlib

/-- `ErdosStrausSol n` holds when `4 / n` can be written as a sum of three positive unit
fractions `1 / x + 1 / y + 1 / z`. -/
def ErdosStrausSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z

/-- Modulo-5 and modulo-7 parametric coverings for the Erdős–Straus conjecture:
1. Every multiple of `5` (`n ≥ 2`) admits an Erdős–Straus decomposition.
2. Every multiple of `7` (`n ≥ 2`) admits an Erdős–Straus decomposition.
3. Among integers `n ≥ 2` with `n ≡ 1 (mod 24)`, every `n` whose residue modulo `5` is not
   a nonzero square (`1, 4`) or whose residue modulo `7` is not a nonzero square (`1, 2, 4`)
   admits an explicit parametric Erdős–Straus decomposition. -/
theorem erdosStraus_mod5_and_7 {n : ℕ} (hn : 2 ≤ n) :
    (n % 5 = 0 → ErdosStrausSol n) ∧
    (n % 7 = 0 → ErdosStrausSol n) ∧
    (n % 24 = 1 →
      ((n % 5 ≠ 1 ∧ n % 5 ≠ 4) ∨ (n % 7 ≠ 1 ∧ n % 7 ≠ 2 ∧ n % 7 ≠ 4)) →
        ErdosStrausSol n) := by
  sorry
