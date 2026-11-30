import Mathlib

/-- `IsTypeISol n x y z` holds when `(x, y, z)` is a positive Type I solution to
`4 / n = 1 / x + 1 / y + 1 / z`: `x` and `y` are coprime to `n`, and `n` divides `z`. -/
def IsTypeISol (n x y z : ℕ) : Prop :=
  0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z ∧
    Nat.Coprime x n ∧ Nat.Coprime y n ∧ n ∣ z

/-- `IsTypeIISol n x y z` holds when `(x, y, z)` is a positive Type II solution to
`4 / n = 1 / x + 1 / y + 1 / z`: `x` is coprime to `n`, and `n` divides both `y` and `z`. -/
def IsTypeIISol (n x y z : ℕ) : Prop :=
  0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z ∧
    Nat.Coprime x n ∧ n ∣ y ∧ n ∣ z

/-- **Elsholtz–Tao / Mordell Odd-Square Obstruction**:
1. For every odd prime `p`, every positive solution `(x, y, z)` to `4 / p = 1 / x + 1 / y + 1 / z`
   is, up to permuting `(x, y, z)`, either a Type I solution (two denominators coprime to `p`
   and one divisible by `p`) or a Type II solution (one denominator coprime to `p` and two
   divisible by `p`).
2. In contrast, when `n = m ^ 2` is any odd perfect square (`m % 2 = 1`), there are **no**
   Type I or Type II solutions (`¬ IsTypeISol (m ^ 2) x y z` and `¬ IsTypeIISol (m ^ 2) x y z`). -/
theorem erdosStraus_odd_square_obstruction :
    (∀ p x y z : ℕ, Nat.Prime p → p ≠ 2 → 0 < x → 0 < y → 0 < z →
      (4 / p : ℚ) = 1 / x + 1 / y + 1 / z →
      (IsTypeISol p x y z ∨ IsTypeISol p x z y ∨ IsTypeISol p y z x) ∨
      (IsTypeIISol p x y z ∨ IsTypeIISol p y x z ∨ IsTypeIISol p z x y)) ∧
    (∀ m x y z : ℕ, m % 2 = 1 →
      ¬ IsTypeISol (m ^ 2) x y z ∧ ¬ IsTypeIISol (m ^ 2) x y z) := by
  sorry
