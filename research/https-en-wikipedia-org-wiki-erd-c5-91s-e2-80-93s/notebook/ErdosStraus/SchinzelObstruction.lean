import Mathlib

/-- `HasPolyErdosStraus A B` holds when the arithmetic progression `n(t) = A * t + B` is
eventually covered by rational-coefficient polynomial unit-fraction formulas:
there exist polynomials `P, Q, R ∈ ℤ[X]`, a common positive denominator `D > 0`, and a
threshold `T` such that for every `t ≥ T`, `x = P(t) / D`, `y = Q(t) / D`, `z = R(t) / D`
are positive integers satisfying `4 / (A * t + B) = 1 / x + 1 / y + 1 / z`. -/
def HasPolyErdosStraus (A B : ℕ) : Prop :=
  ∃ (D T : ℕ) (P Q R : Polynomial ℤ), 0 < D ∧
    ∀ t : ℕ, T ≤ t →
      ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧
        (D : ℤ) * x = P.eval (t : ℤ) ∧
        (D : ℤ) * y = Q.eval (t : ℤ) ∧
        (D : ℤ) * z = R.eval (t : ℤ) ∧
        (4 / (A * t + B : ℚ)) = 1 / x + 1 / y + 1 / z

/-- **Schinzel's Polynomial Obstruction Theorem (1956)**:
1. For any coprime arithmetic progression `A * t + B` (`0 < A`, `Nat.Coprime A B`) that
   contains at least one odd square (`A * t₀ + B = m₀ ^ 2` with `m₀` odd), no polynomial
   unit-fraction identity can cover `A * t + B` for all sufficiently large `t`.
2. In particular, none of Mordell's six uncovered residue classes
   `r ∈ {1, 121, 169, 289, 361, 529}` modulo `840` admits a polynomial Erdős–Straus covering
   `840 * t + r`. -/
theorem erdosStraus_schinzel_obstruction :
    (∀ A B : ℕ, 0 < A → Nat.Coprime A B →
      (∃ t₀ m₀ : ℕ, m₀ % 2 = 1 ∧ A * t₀ + B = m₀ ^ 2) →
      ¬ HasPolyErdosStraus A B) ∧
    (∀ r : ℕ, r ∈ ({1, 121, 169, 289, 361, 529} : Finset ℕ) →
      ¬ HasPolyErdosStraus 840 r) := by
  sorry
