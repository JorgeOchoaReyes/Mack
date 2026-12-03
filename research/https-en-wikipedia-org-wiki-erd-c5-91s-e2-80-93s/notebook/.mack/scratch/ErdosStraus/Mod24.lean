import Mathlib

/-- `ErdosStrausSol n` holds when `4 / n` can be written as a sum of three positive unit
fractions `1 / x + 1 / y + 1 / z`. -/
def ErdosStrausSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z

private lemma sol_of_poly {n : ℕ} (x y z : ℕ) (hn : 0 < n) (hx : 0 < x) (hy : 0 < y) (hz : 0 < z)
    (h : 4 * x * y * z = n * (x * y + x * z + y * z)) : ErdosStrausSol n := by
  refine ⟨x, y, z, hx, hy, hz, ?_⟩
  have hn0 : (n : ℚ) ≠ 0 := by positivity
  have hx0 : (x : ℚ) ≠ 0 := by positivity
  have hy0 : (y : ℚ) ≠ 0 := by positivity
  have hz0 : (z : ℚ) ≠ 0 := by positivity
  have hq : (4 * x * y * z : ℚ) = n * (x * y + x * z + y * z) := by exact_mod_cast h
  field_simp
  linarith

/-- Modulo-24 covering for the Erdős–Straus conjecture:
every integer `n ≥ 2` with `n % 24 ≠ 1` (covering all multiples of `2` or `3`, and all
residue classes `n ≡ 2 (mod 3)`, `n ≡ 3 (mod 4)`, and `n ≡ 5 (mod 8)`) admits an explicit
parametric decomposition `4 / n = 1 / x + 1 / y + 1 / z`. -/
theorem erdosStraus_mod24 {n : ℕ} (hn : 2 ≤ n) (hmod : n % 24 ≠ 1) :
    ErdosStrausSol n := by
  by_cases h2 : n % 2 = 0
  · set k := n / 2
    have hk : n = 2 * k := by omega
    refine sol_of_poly k (2 * k) (2 * k) (by omega) (by omega) (by omega) (by omega) ?_
    rw [hk]; ring
  · by_cases h30 : n % 3 = 0
    · set k := n / 3
      have hk : n = 3 * k := by omega
      refine sol_of_poly k (4 * k) (12 * k) (by omega) (by omega) (by omega) (by omega) ?_
      rw [hk]; ring
    · by_cases h32 : n % 3 = 2
      · set k := n / 3
        have hk : n = 3 * k + 2 := by omega
        refine sol_of_poly n (k + 1) (n * (k + 1)) (by omega) (by omega) (by omega) (by positivity) ?_
        rw [hk]; ring
      · by_cases h43 : n % 4 = 3
        · set k := n / 4
          have hk : n = 4 * k + 3 := by omega
          refine sol_of_poly (k + 1) (2 * n * (k + 1)) (2 * n * (k + 1))
            (by omega) (by omega) (by positivity) (by positivity) ?_
          rw [hk]; ring
        · have h85 : n % 8 = 5 := by omega
          set k := n / 8
          have hk : n = 8 * k + 5 := by omega
          refine sol_of_poly (2 * (k + 1)) (n * (k + 1)) (2 * n * (k + 1))
            (by omega) (by omega) (by positivity) (by positivity) ?_
          rw [hk]; ring
