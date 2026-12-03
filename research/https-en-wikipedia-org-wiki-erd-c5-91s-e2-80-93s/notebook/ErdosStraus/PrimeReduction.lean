import Mathlib

/-- `ErdosStrausSol n` holds when `4 / n` can be written as a sum of three positive unit
fractions `1 / x + 1 / y + 1 / z`. -/
def ErdosStrausSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z

/-- Prime reduction for the Erdős–Straus conjecture (unbounded and bounded):
1. Every integer `n ≥ 2` admits a decomposition `4 / n = 1 / x + 1 / y + 1 / z` if and only if
   every prime `p` admits one.
2. For every bound `N`, every integer `2 ≤ n ≤ N` admits a decomposition if and only if
   every prime `p ≤ N` admits one. -/
theorem erdosStraus_prime_reduction :
    ((∀ p : ℕ, Nat.Prime p → ErdosStrausSol p) ↔
      (∀ n : ℕ, 2 ≤ n → ErdosStrausSol n)) ∧
    (∀ N : ℕ,
      (∀ p : ℕ, Nat.Prime p → p ≤ N → ErdosStrausSol p) ↔
        (∀ n : ℕ, 2 ≤ n → n ≤ N → ErdosStrausSol n)) := by
  sorry
