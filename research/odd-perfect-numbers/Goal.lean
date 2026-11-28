import Mathlib

/-!
# Odd perfect numbers: Euler's theorem

No odd perfect number is known, and whether one exists is open. Euler showed that one would
have a special shape: `n = p ^ k * m ^ 2` with `p` prime, `p ≡ k ≡ 1 (mod 4)` and `p` not
dividing `m`. This is the first partial result worked on here.
-/

theorem euler_odd_perfect (n : ℕ) (hn : n.Perfect) (hodd : Odd n) :
    ∃ p k m : ℕ, p.Prime ∧ p % 4 = 1 ∧ k % 4 = 1 ∧ ¬ p ∣ m ∧ n = p ^ k * m ^ 2 := by
  sorry
