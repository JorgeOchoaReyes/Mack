import Mathlib

/-- `ErdosStrausSol n` holds when `4 / n` can be written as a sum of three positive unit
fractions `1 / x + 1 / y + 1 / z`. -/
def ErdosStrausSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z

private lemma poly_iff {n x y z : ℕ} (hn : 0 < n) (hx : 0 < x) (hy : 0 < y) (hz : 0 < z) :
    ((4 / n : ℚ) = 1 / x + 1 / y + 1 / z) ↔
      4 * x * y * z = n * (x * y + x * z + y * z) := by
  have hn' : (n : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr hn.ne'
  have hx' : (x : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr hx.ne'
  have hy' : (y : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr hy.ne'
  have hz' : (z : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr hz.ne'
  constructor
  · intro h
    have hq : (4 * x * y * z : ℚ) = n * (x * y + x * z + y * z) := by
      field_simp at h
      linarith
    exact_mod_cast hq
  · intro h
    have hq : (4 * x * y * z : ℚ) = n * (x * y + x * z + y * z) := by
      exact_mod_cast h
    field_simp
    linarith

/-- Foundational equivalence and scaling for Erdős–Straus decompositions:
1. For any `n > 0`, `4 / n = 1 / x + 1 / y + 1 / z` over `ℚ` is equivalent to the
   cleared-denominator Diophantine equation `4 * x * y * z = n * (x * y + x * z + y * z)`.
2. If `d ∣ n` and `4 / d` has an Erdős–Straus decomposition, then so does `4 / n`. -/
theorem erdosStraus_basic {n : ℕ} (hn : 0 < n) :
    (ErdosStrausSol n ↔
      ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧
        4 * x * y * z = n * (x * y + x * z + y * z)) ∧
    (∀ d : ℕ, d ∣ n → ErdosStrausSol d → ErdosStrausSol n) := by
  refine ⟨?_, ?_⟩
  · constructor
    · rintro ⟨x, y, z, hx, hy, hz, h⟩
      exact ⟨x, y, z, hx, hy, hz, (poly_iff hn hx hy hz).mp h⟩
    · rintro ⟨x, y, z, hx, hy, hz, h⟩
      exact ⟨x, y, z, hx, hy, hz, (poly_iff hn hx hy hz).mpr h⟩
  · rintro d ⟨k, rfl⟩ ⟨x, y, z, hx, hy, hz, hd⟩
    have hd_pos : 0 < d := Nat.pos_of_ne_zero (by rintro rfl; simp at hn)
    have hk_pos : 0 < k := Nat.pos_of_ne_zero (by rintro rfl; simp at hn)
    have hpoly := (poly_iff hd_pos hx hy hz).mp hd
    refine ⟨k * x, k * y, k * z, Nat.mul_pos hk_pos hx, Nat.mul_pos hk_pos hy,
      Nat.mul_pos hk_pos hz, (poly_iff hn (Nat.mul_pos hk_pos hx)
        (Nat.mul_pos hk_pos hy) (Nat.mul_pos hk_pos hz)).mpr ?_⟩
    calc
      4 * (k * x) * (k * y) * (k * z) = k ^ 3 * (4 * x * y * z) := by ring
      _ = k ^ 3 * (d * (x * y + x * z + y * z)) := by rw [hpoly]
      _ = d * k * (k * x * (k * y) + k * x * (k * z) + k * y * (k * z)) := by ring
