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

private lemma odd_one_minus_formula {n : ℕ} (hn3 : 3 ≤ n) (hodd : n % 2 = 1) :
    let x := (n - 1) / 2
    let y := (n + 1) / 2
    let z := n * x * y
    1 ≤ x ∧ x < y ∧ y < z ∧ (4 / n : ℚ) = 1 / x + 1 / y - 1 / z := by
  dsimp only
  set x := (n - 1) / 2
  set y := (n + 1) / 2
  have hx1 : 1 ≤ x := by omega
  have hxy : x < y := by omega
  have hn_eq : n = 2 * x + 1 := by omega
  have hy_eq : y = x + 1 := by omega
  have hyz : y < n * x * y := by
    have hnx : 3 ≤ n * x := by nlinarith
    have hy_pos : 1 ≤ y := by omega
    nlinarith
  refine ⟨hx1, hxy, hyz, ?_⟩
  have hn0 : (n : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr (by omega)
  have hx0 : (x : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr (by omega)
  have hy0 : (y : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr (by omega)
  have hnQ : (n : ℚ) = 2 * x + 1 := by exact_mod_cast hn_eq
  have hyQ : (y : ℚ) = x + 1 := by exact_mod_cast hy_eq
  push_cast
  field_simp
  rw [hnQ, hyQ]
  ring

private lemma even_ge_six_one_minus {n : ℕ} (hn6 : 6 ≤ n) (heven : n % 2 = 0) :
    ErdosStrausOneMinusDistinctSol n := by
  set m := n / 2 - 1
  have hm2 : 2 ≤ m := by omega
  have hn_eq : n = 2 * (m + 1) := by omega
  refine ⟨m, m + 1, m * (m + 1), by omega, by omega, by nlinarith, ?_⟩
  have hm0 : (m : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr (by omega)
  have hm1 : ((m + 1 : ℕ) : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr (by omega)
  have hn0 : (n : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr (by omega)
  have hnQ : (n : ℚ) = 2 * (m + 1) := by exact_mod_cast hn_eq
  push_cast at hm1 ⊢
  field_simp
  rw [hnQ]
  ring

private lemma one_minus_not_zero : ¬ ErdosStrausOneMinusDistinctSol 0 := by
  rintro ⟨x, y, z, hx, hxy, hyz, h⟩
  have hx0 : (x : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr (by omega)
  have hy0 : (y : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr (by omega)
  have hz0 : (z : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr (by omega)
  rw [Nat.cast_zero, div_zero] at h
  field_simp at h
  have hQ : (x * y : ℚ) = y * z + x * z := by linarith
  have hN : x * y = y * z + x * z := by exact_mod_cast hQ
  nlinarith

private lemma one_minus_poly {n x y z : ℕ} (hn : 0 < n) (hx : 1 ≤ x) (hxy : x < y) (hyz : y < z)
    (h : (4 / n : ℚ) = 1 / x + 1 / y - 1 / z) :
    4 * x * y * z + n * x * y = n * y * z + n * x * z := by
  have hn0 : (n : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr (by omega)
  have hx0 : (x : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr (by omega)
  have hy0 : (y : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr (by omega)
  have hz0 : (z : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr (by omega)
  field_simp at h
  have hQ : (4 * x * y * z + n * x * y : ℚ) = n * y * z + n * x * z := by linarith
  exact_mod_cast hQ

private lemma one_minus_iff (n : ℕ) : ErdosStrausOneMinusDistinctSol n ↔ 3 ≤ n ∧ n ≠ 4 := by
  constructor
  · intro hsol
    rcases eq_or_ne n 0 with rfl | hn0
    · exact False.elim (one_minus_not_zero hsol)
    rcases hsol with ⟨x, y, z, hx, hxy, hyz, h⟩
    have hpoly := one_minus_poly (Nat.pos_of_ne_zero hn0) hx hxy hyz h
    have hy2 : 2 ≤ y := by omega
    have hxy_pos : 1 ≤ x * y := Nat.mul_pos (by omega) (by omega)
    have hyz_le : 1 * (y * z) ≤ x * (y * z) := Nat.mul_le_mul_right (y * z) hx
    have hxz_le : 2 * (x * z) ≤ y * (x * z) := Nat.mul_le_mul_right (x * z) hy2
    have hn_not_1 : n ≠ 1 := by
      rintro rfl
      linarith [show x * (y * z) = x * y * z by ring, show y * (x * z) = x * y * z by ring,
        Nat.mul_pos hxy_pos (by omega : 0 < z)]
    have hn_not_2 : n ≠ 2 := by
      rintro rfl
      linarith [show x * (y * z) = x * y * z by ring, show y * (x * z) = x * y * z by ring,
        Nat.mul_pos hxy_pos (by omega : 0 < z)]
    have hn_not_4 : n ≠ 4 := by
      rintro rfl
      have h4 : x * y * z + x * y = y * z + x * z := by linarith
      rcases eq_or_lt_of_le hx with rfl | hx2
      · simp only [one_mul] at h4
        omega
      · have hx2' : 2 ≤ x := by omega
        have hy3 : 3 ≤ y := by omega
        have h1 : 2 * (y * z) ≤ x * (y * z) := Nat.mul_le_mul_right (y * z) hx2'
        have h2 : 3 * (x * z) ≤ y * (x * z) := Nat.mul_le_mul_right (x * z) hy3
        linarith [show x * (y * z) = x * y * z by ring, show y * (x * z) = x * y * z by ring]
    exact ⟨by omega, hn_not_4⟩
  · rintro ⟨hn3, hn4⟩
    rcases Nat.even_or_odd' n with ⟨k, rfl | rfl⟩
    · exact even_ge_six_one_minus (by omega) (by omega)
    · obtain ⟨hx, hxy, hyz, h⟩ := odd_one_minus_formula hn3 (by omega)
      exact ⟨_, _, _, hx, hxy, hyz, h⟩

private lemma signed_term_bound {s : ℤ} {a x : ℕ} (hs : s = 1 ∨ s = -1) (ha : 1 ≤ a) (hax : a ≤ x) :
    (s : ℚ) / x ≤ 1 / a := by
  have hx_pos : (0 : ℚ) < x := Nat.cast_pos.mpr (by omega)
  have ha_pos : (0 : ℚ) < a := Nat.cast_pos.mpr (by omega)
  have hs1 : (s : ℚ) ≤ 1 := by
    rcases hs with rfl | rfl <;> norm_num
  have h1 : (s : ℚ) / x ≤ 1 / x := div_le_div_of_nonneg_right hs1 (le_of_lt hx_pos)
  have h2 : (1 : ℚ) / x ≤ 1 / a := one_div_le_one_div_of_le ha_pos (by exact_mod_cast hax)
  linarith

private lemma one_minus_to_signed_distinct {n : ℕ} (hn : 0 < n)
    (h : ErdosStrausOneMinusDistinctSol n) : ErdosStrausSignedDistinctSol n := by
  rcases h with ⟨x, y, z, hx, hxy, hyz, heq⟩
  refine ⟨hn, x, y, z, 1, 1, -1, hx, hxy, hyz, Or.inl rfl, Or.inl rfl, Or.inr rfl, ?_⟩
  rw [heq]
  push_cast
  ring

private lemma signed_distinct_iff (n : ℕ) : ErdosStrausSignedDistinctSol n ↔ 3 ≤ n := by
  constructor
  · rintro ⟨hn0, x, y, z, s₁, s₂, s₃, hx, hxy, hyz, hs₁, hs₂, hs₃, heq⟩
    have hb1 : (s₁ : ℚ) / x ≤ 1 / (1 : ℕ) := signed_term_bound hs₁ (by omega) hx
    have hb2 : (s₂ : ℚ) / y ≤ 1 / (2 : ℕ) := signed_term_bound hs₂ (by omega) (by omega)
    have hb3 : (s₃ : ℚ) / z ≤ 1 / (3 : ℕ) := signed_term_bound hs₃ (by omega) (by omega)
    have hn_not_1 : n ≠ 1 := by
      rintro rfl
      norm_num at hb1 hb2 hb3 heq
      linarith
    have hn_not_2 : n ≠ 2 := by
      rintro rfl
      norm_num at hb1 hb2 hb3 heq
      linarith
    omega
  · intro hn3
    rcases eq_or_ne n 4 with rfl | hn4
    · refine ⟨by omega, 2, 3, 6, 1, 1, 1, by omega, by omega, by omega,
        Or.inl rfl, Or.inl rfl, Or.inl rfl, ?_⟩
      norm_num
    · exact one_minus_to_signed_distinct (by omega) ((one_minus_iff n).mpr ⟨hn3, hn4⟩)

private lemma signed_sol_iff (n : ℕ) : ErdosStrausSignedSol n ↔ 2 ≤ n := by
  constructor
  · rintro ⟨hn0, x, y, z, s₁, s₂, s₃, hx, hy, hz, hs₁, hs₂, hs₃, heq⟩
    have hb1 : (s₁ : ℚ) / x ≤ 1 / (1 : ℕ) := signed_term_bound hs₁ (by omega) hx
    have hb2 : (s₂ : ℚ) / y ≤ 1 / (1 : ℕ) := signed_term_bound hs₂ (by omega) hy
    have hb3 : (s₃ : ℚ) / z ≤ 1 / (1 : ℕ) := signed_term_bound hs₃ (by omega) hz
    have hn_not_1 : n ≠ 1 := by
      rintro rfl
      norm_num at hb1 hb2 hb3 heq
      linarith
    omega
  · intro hn2
    rcases eq_or_lt_of_le hn2 with rfl | hn3
    · refine ⟨by omega, 1, 2, 2, 1, 1, 1, by omega, by omega, by omega,
        Or.inl rfl, Or.inl rfl, Or.inl rfl, ?_⟩
      norm_num
    · obtain ⟨hn0, x, y, z, s₁, s₂, s₃, hx, hxy, hyz, hs₁, hs₂, hs₃, heq⟩ :=
        (signed_distinct_iff n).mpr hn3
      exact ⟨hn0, x, y, z, s₁, s₂, s₃, by omega, by omega, by omega, hs₁, hs₂, hs₃, heq⟩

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
  exact ⟨fun _ hn3 hodd => odd_one_minus_formula hn3 hodd,
    one_minus_iff, signed_distinct_iff, signed_sol_iff⟩
