import Mathlib

/-- `ErdosStrausSol n` holds when `4 / n` can be written as a sum of three positive unit
fractions `1 / x + 1 / y + 1 / z`. -/
def ErdosStrausSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z

/-- **Quadratic-Residue Characterization of Mordell's Modulo-840 Theorem**:
1. Among residues `r < 840`, Mordell's six uncovered classes `{1, 121, 169, 289, 361, 529}`
   are precisely the residues coprime to `840` that are congruent modulo `840` to a square.
2. Equivalently, in `ZMod 840`, `n % 840` lies in `{1, 121, 169, 289, 361, 529}` if and only if
   `(n : ZMod 840)` is a unit square (`IsUnit` and `IsSquare`).
3. Consequently, every integer `n ≥ 2` that is not a unit square modulo `840` admits a positive
   unit-fraction decomposition `4 / n = 1 / x + 1 / y + 1 / z`. -/
theorem erdosStraus_mordell_squares840 :
    (∀ r : ℕ, r < 840 →
      (r ∈ ({1, 121, 169, 289, 361, 529} : Finset ℕ) ↔
        Nat.Coprime r 840 ∧ ∃ m : ℕ, m ^ 2 % 840 = r)) ∧
    (∀ n : ℕ,
      (n % 840 ∈ ({1, 121, 169, 289, 361, 529} : Finset ℕ) ↔
        IsUnit (n : ZMod 840) ∧ IsSquare (n : ZMod 840))) ∧
    (∀ n : ℕ, 2 ≤ n →
      ¬ (IsUnit (n : ZMod 840) ∧ IsSquare (n : ZMod 840)) →
      ErdosStrausSol n) := by
  sorry
