import Mathlib

/-- `ErdosStrausOneMinusDistinctSol n` holds when `4 / n` can be written with two positive and
one subtracted strictly increasing unit fractions `1 / x + 1 / y - 1 / z` (`1 ≤ x < y < z`). -/
def ErdosStrausOneMinusDistinctSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 1 ≤ x ∧ x < y ∧ y < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y - 1 / z

/-- `ErdosStrausSignedSol n` holds when `n > 0` and `4 / n` can be written as a signed sum of
three unit fractions `s₁ / x + s₂ / y + s₃ / z` with `x, y, z > 0` and `sᵢ ∈ {1, -1}`. -/
def ErdosStrausSignedSol (n : ℕ) : Prop :=
  0 < n ∧ ∃ (x y z : ℕ) (s₁ s₂ s₃ : ℤ),
    0 < x ∧ 0 < y ∧ 0 < z ∧
    (s₁ = 1 ∨ s₁ = -1) ∧ (s₂ = 1 ∨ s₂ = -1) ∧ (s₃ = 1 ∨ s₃ = -1) ∧
    (4 / n : ℚ) = s₁ / x + s₂ / y + s₃ / z

/-- `ErdosStrausSignedDistinctSol n` holds when `n > 0` and `4 / n` can be written as a signed
sum of three strictly increasing unit fractions `s₁ / x + s₂ / y + s₃ / z` with `1 ≤ x < y < z`
and `sᵢ ∈ {1, -1}`. -/
def ErdosStrausSignedDistinctSol (n : ℕ) : Prop :=
  0 < n ∧ ∃ (x y z : ℕ) (s₁ s₂ s₃ : ℤ),
    1 ≤ x ∧ x < y ∧ y < z ∧
    (s₁ = 1 ∨ s₁ = -1) ∧ (s₂ = 1 ∨ s₂ = -1) ∧ (s₃ = 1 ∨ s₃ = -1) ∧
    (4 / n : ℚ) = s₁ / x + s₂ / y + s₃ / z

/-- **Signed Unit-Fraction Theorem (Sierpiński; Jaroma 2004)**:
Allowing negative unit fractions completely resolves the 3-term decomposition of `4 / n`:
1. **Universal odd polynomial identity:** For every odd `n ≥ 3`, setting
   `x = (n - 1) / 2`, `y = (n + 1) / 2`, and `z = n * x * y` gives `1 ≤ x < y < z` and
   `4 / n = 1 / x + 1 / y - 1 / z` (covering all odd squares and Mordell's 6 classes mod 840).
2. **Exact characterization of `1 / x + 1 / y - 1 / z` (`1 ≤ x < y < z`):**
   `ErdosStrausOneMinusDistinctSol n ↔ 3 ≤ n ∧ n ≠ 4`.
3. **Exact characterization with general signs and distinct denominators (`1 ≤ x < y < z`):**
   `ErdosStrausSignedDistinctSol n ↔ 3 ≤ n`.
4. **Exact characterization with general signs allowing repeated denominators (`x, y, z > 0`):**
   `ErdosStrausSignedSol n ↔ 2 ≤ n`. -/
theorem erdosStraus_signed_unit_fractions :
    (∀ n : ℕ, 3 ≤ n → n % 2 = 1 →
      let x := (n - 1) / 2
      let y := (n + 1) / 2
      let z := n * x * y
      1 ≤ x ∧ x < y ∧ y < z ∧ (4 / n : ℚ) = 1 / x + 1 / y - 1 / z) ∧
    (∀ n : ℕ, ErdosStrausOneMinusDistinctSol n ↔ 3 ≤ n ∧ n ≠ 4) ∧
    (∀ n : ℕ, ErdosStrausSignedDistinctSol n ↔ 3 ≤ n) ∧
    (∀ n : ℕ, ErdosStrausSignedSol n ↔ 2 ≤ n) := by
  sorry
