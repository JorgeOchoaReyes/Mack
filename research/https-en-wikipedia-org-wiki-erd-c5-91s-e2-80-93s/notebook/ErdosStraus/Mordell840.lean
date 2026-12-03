import Mathlib

/-- `ErdosStrausSol n` holds when `4 / n` can be written as a sum of three positive unit
fractions `1 / x + 1 / y + 1 / z`. -/
def ErdosStrausSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z

/-- Mordell's modulo-840 theorem for the Erdős–Straus conjecture:
every integer `n ≥ 2` whose residue modulo `840` is not one of the six coprime square residues
`{1, 121, 169, 289, 361, 529}` (`1², 11², 13², 17², 19², 23²`) admits an explicit decomposition
`4 / n = 1 / x + 1 / y + 1 / z` into three positive unit fractions. -/
theorem erdosStraus_mordell840 {n : ℕ} (hn : 2 ≤ n)
    (hmod : n % 840 ∉ ({1, 121, 169, 289, 361, 529} : Finset ℕ)) :
    ErdosStrausSol n := by
  sorry
