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

private def IsTypeISol (n x y z : ℕ) : Prop :=
  0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z ∧
    Nat.Coprime x n ∧ Nat.Coprime y n ∧ n ∣ z

private def IsTypeIISol (n x y z : ℕ) : Prop :=
  0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z ∧
    Nat.Coprime x n ∧ n ∣ y ∧ n ∣ z

private lemma clear_denom {n x y z : ℕ} (hn : 0 < n) (hx : 0 < x) (hy : 0 < y) (hz : 0 < z)
    (hq : (4 / n : ℚ) = 1 / x + 1 / y + 1 / z) :
    4 * x * y * z = n * (x * y + x * z + y * z) := by
  have hn0 : (n : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr (by omega)
  have hx0 : (x : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr (by omega)
  have hy0 : (y : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr (by omega)
  have hz0 : (z : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr (by omega)
  have hclear : (4 * x * y * z : ℚ) = (n * (x * y + x * z + y * z) : ℚ) := by
    field_simp at hq ⊢
    linarith
  exact_mod_cast hclear

private lemma jacobi_strip_two (c A : ℕ) (hc : 0 < c) (hA : A % 2 = 1)
    (hA8 : 2 ∣ c → A % 8 = 7) :
    ∃ c₀ : ℕ, 0 < c₀ ∧ c₀ % 2 = 1 ∧ c₀ ∣ c ∧ jacobiSym (c : ℤ) A = jacobiSym (c₀ : ℤ) A := by
  induction c using Nat.strong_induction_on with
  | ind c ih =>
    by_cases hc2 : c % 2 = 1
    · exact ⟨c, hc, hc2, dvd_rfl, rfl⟩
    · have h2dvd : 2 ∣ c := by omega
      have hc_half_pos : 0 < c / 2 := by omega
      have hc_half_lt : c / 2 < c := Nat.div_lt_self hc (by decide)
      have hA8_val : A % 8 = 7 := hA8 h2dvd
      obtain ⟨c₀, hc₀_pos, hc₀_odd, hc₀_dvd, hJ⟩ :=
        ih (c / 2) hc_half_lt hc_half_pos (fun _ => hA8_val)
      refine ⟨c₀, hc₀_pos, hc₀_odd, dvd_trans hc₀_dvd (Nat.div_dvd_of_dvd h2dvd), ?_⟩
      have heven : (c : ℤ) % 2 = 0 := by omega
      have hstep := jacobiSym.even_odd (a := (c : ℤ)) (b := A) heven hA
      have hnot35 : ¬ (A % 8 = 3 ∨ A % 8 = 5) := by omega
      rw [if_neg hnot35] at hstep
      have hdiv_cast : ((c : ℤ) / 2) = ((c / 2 : ℕ) : ℤ) := by omega
      rw [← hstep, hdiv_cast, hJ]

private lemma odd_sq_mod_eight {t : ℕ} (ht : t % 2 = 1) : t ^ 2 % 8 = 1 := by
  have hk : t = 2 * (t / 2) + 1 := by omega
  obtain ⟨m, hm⟩ := Nat.even_mul_succ_self (t / 2)
  have hsq : t ^ 2 = 8 * m + 1 := by
    rw [hk]
    have : (2 * (t / 2) + 1) ^ 2 = 4 * ((t / 2) * (t / 2 + 1)) + 1 := by ring
    rw [this, hm]
    ring
  omega

private lemma master_jacobi_obstruction {t c M N A B : ℕ}
    (ht : t % 2 = 1) (hc : 0 < c) (hM : 0 < M) (hA : 0 < A)
    (hsum : A + t ^ 2 = 4 * c * N)
    (hprod : A * B = t ^ 4 + 4 * c * M ^ 2)
    (hcop : Nat.Coprime A t) : False := by
  have ht2_mod8 : t ^ 2 % 8 = 1 := odd_sq_mod_eight ht
  have hsum4 : A + t ^ 2 = 4 * (c * N) := by linear_combination hsum
  have hA4 : A % 4 = 3 := by omega
  have hA2 : A % 2 = 1 := by omega
  have hA_odd : Odd A := Nat.odd_iff.mpr hA2
  have hA8_cond : 2 ∣ c → A % 8 = 7 := by
    rintro ⟨c', rfl⟩
    have hsum8 : A + t ^ 2 = 8 * (c' * N) := by linear_combination hsum
    omega
  have hcop_t2_A : Int.gcd ((t ^ 2 : ℕ) : ℤ) A = 1 := by
    rw [Int.gcd_natCast_natCast]
    exact (hcop.pow_right 2).symm
  have hcop_M_A : Int.gcd (M : ℤ) A = 1 := by
    rw [Int.gcd_natCast_natCast]
    apply Nat.coprime_of_dvd'
    intro p hp hpM hpA
    have hpAB : p ∣ A * B := dvd_mul_of_dvd_left hpA B
    have hp4cM2 : p ∣ 4 * c * M ^ 2 := by
      refine dvd_mul_of_dvd_right ?_ (4 * c)
      exact dvd_pow hpM (by decide)
    have hpt4 : p ∣ t ^ 4 := (Nat.dvd_add_left hp4cM2).mp (hprod ▸ hpAB)
    have hpt : p ∣ t := hp.dvd_of_dvd_pow hpt4
    have hpg : p ∣ A.gcd t := Nat.dvd_gcd hpA hpt
    rw [hcop] at hpg
    exact hpg
  have hJ_neg_one : jacobiSym (c : ℤ) A = -1 := by
    have hcong : (((t ^ 2 : ℕ) : ℤ) ^ 2) % (A : ℤ) = (-(4 * (c : ℤ) * (M : ℤ) ^ 2)) % (A : ℤ) := by
      have hz : ((t ^ 2 : ℕ) : ℤ) ^ 2 - (-(4 * (c : ℤ) * (M : ℤ) ^ 2)) = (A : ℤ) * B := by
        have hpz : ((A * B : ℕ) : ℤ) = ((t ^ 4 + 4 * c * M ^ 2 : ℕ) : ℤ) := congrArg Nat.cast hprod
        push_cast at hpz ⊢
        linarith
      have hdvd : (A : ℤ) ∣ (((t ^ 2 : ℕ) : ℤ) ^ 2 - (-(4 * (c : ℤ) * (M : ℤ) ^ 2))) :=
        ⟨B, hz⟩
      exact Int.emod_eq_emod_iff_emod_sub_eq_zero.mpr (Int.emod_eq_zero_of_dvd hdvd)
    have h1 : jacobiSym (((t ^ 2 : ℕ) : ℤ) ^ 2) A = 1 := jacobiSym.sq_one' hcop_t2_A
    have h2 : jacobiSym (((t ^ 2 : ℕ) : ℤ) ^ 2) A = jacobiSym (-(4 * (c : ℤ) * (M : ℤ) ^ 2)) A :=
      jacobiSym.mod_left' hcong
    rw [h1] at h2
    rw [jacobiSym.neg _ hA_odd, ZMod.χ₄_nat_three_mod_four hA4] at h2
    rw [jacobiSym.mul_left, jacobiSym.mul_left, jacobiSym.at_four hA_odd,
        jacobiSym.sq_one' hcop_M_A] at h2
    linarith
  obtain ⟨c₀, hc₀_pos, hc₀_odd2, hc₀_dvd, hJ_strip⟩ := jacobi_strip_two c A hc hA2 hA8_cond
  have hc₀_odd : Odd c₀ := Nat.odd_iff.mpr hc₀_odd2
  have hcop_t_c0 : Int.gcd (t : ℤ) c₀ = 1 := by
    rw [Int.gcd_natCast_natCast]
    apply Nat.coprime_of_dvd'
    intro p hp hpt hpc0
    have hpc : p ∣ c := dvd_trans hpc0 hc₀_dvd
    have hp4cN : p ∣ 4 * c * N := dvd_mul_of_dvd_left (dvd_mul_of_dvd_right hpc 4) N
    have hpt2 : p ∣ t ^ 2 := dvd_pow hpt (by decide)
    have hpA : p ∣ A := (Nat.dvd_add_left hpt2).mp (hsum.symm ▸ hp4cN)
    have hpg : p ∣ A.gcd t := Nat.dvd_gcd hpA hpt
    rw [hcop] at hpg
    exact hpg
  have hJ_A_c0 : jacobiSym (A : ℤ) c₀ = ZMod.χ₄ c₀ := by
    rcases hc₀_dvd with ⟨q, hcq⟩
    have hcong2 : (A : ℤ) % (c₀ : ℤ) = (-((t : ℤ) ^ 2)) % (c₀ : ℤ) := by
      have hz : (A : ℤ) - (-((t : ℤ) ^ 2)) = (c₀ : ℤ) * (4 * q * N) := by
        have hsz : ((A + t ^ 2 : ℕ) : ℤ) = ((4 * c * N : ℕ) : ℤ) := congrArg Nat.cast hsum
        rw [hcq] at hsz
        push_cast at hsz ⊢
        linarith
      exact Int.emod_eq_emod_iff_emod_sub_eq_zero.mpr (Int.emod_eq_zero_of_dvd ⟨4 * q * N, hz⟩)
    rw [jacobiSym.mod_left' hcong2, jacobiSym.neg _ hc₀_odd, jacobiSym.sq_one' hcop_t_c0, mul_one]
  have hJ_pos_one : jacobiSym (c₀ : ℤ) A = 1 := by
    have hc0_mod4 : c₀ % 4 = 1 ∨ c₀ % 4 = 3 := by omega
    rcases hc0_mod4 with hc1 | hc3
    · rw [jacobiSym.quadratic_reciprocity_one_mod_four hc1 hA_odd, hJ_A_c0,
          ZMod.χ₄_nat_one_mod_four hc1]
    · rw [jacobiSym.quadratic_reciprocity_three_mod_four hc3 hA4, hJ_A_c0,
          ZMod.χ₄_nat_three_mod_four hc3]
      norm_num
  linarith

private lemma not_type_I_odd_sq {m x y z : ℕ} (hm : m % 2 = 1) :
    ¬ IsTypeISol (m ^ 2) x y z := by
  rintro ⟨hx, hy, hz, hq, hcopx, hcopy, ⟨w, rfl⟩⟩
  have hm_pos : 0 < m := by omega
  have hm2_pos : 0 < m ^ 2 := pow_pos hm_pos 2
  have hw_pos : 0 < w := Nat.pos_of_mul_pos_left hz
  have hpoly := clear_denom hm2_pos hx hy hz hq
  have hstep1 : 4 * w * x * y = x * y + m ^ 2 * w * (x + y) := by
    apply Nat.eq_of_mul_eq_mul_left hm2_pos
    linear_combination hpoly
  let g := Nat.gcd x y
  have hg_pos : 0 < g := Nat.gcd_pos_of_pos_left y hx
  let u := x / g
  let v := y / g
  have hx_eq : x = g * u := (Nat.mul_div_cancel' (Nat.gcd_dvd_left x y)).symm
  have hy_eq : y = g * v := (Nat.mul_div_cancel' (Nat.gcd_dvd_right x y)).symm
  have huv_cop : Nat.Coprime u v := Nat.coprime_div_gcd_div_gcd hg_pos
  have hu_pos : 0 < u := Nat.pos_of_mul_pos_left (hx_eq ▸ hx)
  have hv_pos : 0 < v := Nat.pos_of_mul_pos_left (hy_eq ▸ hy)
  have hstep2 : 4 * w * g * u * v = g * u * v + m ^ 2 * w * (u + v) := by
    apply Nat.eq_of_mul_eq_mul_left hg_pos
    have hsub := hstep1
    rw [hx_eq, hy_eq] at hsub
    linear_combination hsub
  have huv_dvd_w : u * v ∣ w := by
    have hdvd_prod : u * v ∣ m ^ 2 * (u + v) * w := by
      refine ⟨(4 * w - 1) * g, ?_⟩
      have hw1 : 1 ≤ 4 * w := by omega
      have h2z : (4 * (w : ℤ) * g * u * v) = g * u * v + (m : ℤ) ^ 2 * w * (u + v) := by
        exact_mod_cast hstep2
      zify [hw1]
      linear_combination -h2z
    have hu_cop_m2 : Nat.Coprime u (m ^ 2) :=
      hcopx.coprime_dvd_left ⟨g, by rw [hx_eq, mul_comm]⟩
    have hv_cop_m2 : Nat.Coprime v (m ^ 2) :=
      hcopy.coprime_dvd_left ⟨g, by rw [hy_eq, mul_comm]⟩
    have huv_cop_m2 : Nat.Coprime (u * v) (m ^ 2) := hu_cop_m2.mul_left hv_cop_m2
    have hu_cop_sum : Nat.Coprime u (u + v) := (Nat.coprime_self_add_right).mpr huv_cop
    have hv_cop_sum : Nat.Coprime v (u + v) := (Nat.coprime_add_self_right).mpr huv_cop.symm
    have huv_cop_sum : Nat.Coprime (u * v) (u + v) := hu_cop_sum.mul_left hv_cop_sum
    exact (huv_cop_m2.mul_right huv_cop_sum).dvd_of_dvd_mul_left hdvd_prod
  rcases huv_dvd_w with ⟨c, rfl⟩
  have hc_pos : 0 < c := Nat.pos_of_mul_pos_left hw_pos
  have hstep3 : 4 * c * g * u * v = g + m ^ 2 * c * (u + v) := by
    apply Nat.eq_of_mul_eq_mul_left (mul_pos hu_pos hv_pos)
    linear_combination hstep2
  have hlt_k : m ^ 2 * (u + v) < 4 * g * u * v := by
    apply Nat.lt_of_mul_lt_mul_left (a := c)
    have h3' : c * (4 * g * u * v) = g + c * (m ^ 2 * (u + v)) := by linear_combination hstep3
    omega
  let k := 4 * g * u * v - m ^ 2 * (u + v)
  have hk_pos : 0 < k := by dsimp [k]; omega
  have hg_eq : g = c * k := by
    have hle_k : m ^ 2 * (u + v) ≤ 4 * g * u * v := le_of_lt hlt_k
    have h3z : (4 * (c : ℤ) * g * u * v) = g + (m : ℤ) ^ 2 * c * (u + v) := by
      exact_mod_cast hstep3
    dsimp [k]
    zify [hle_k]
    linear_combination -h3z
  have hstep4 : 4 * c * k * u * v = k + m ^ 2 * (u + v) := by
    apply Nat.eq_of_mul_eq_mul_left hc_pos
    have hsub := hstep3
    rw [hg_eq] at hsub
    linear_combination hsub
  have hA_gt : m ^ 2 < 4 * c * k * u := by
    apply Nat.lt_of_mul_lt_mul_right (a := v)
    have h4' : (4 * c * k * u) * v = k + m ^ 2 * u + m ^ 2 * v := by linear_combination hstep4
    omega
  have hB_gt : m ^ 2 < 4 * c * k * v := by
    apply Nat.lt_of_mul_lt_mul_right (a := u)
    have h4' : (4 * c * k * v) * u = k + m ^ 2 * v + m ^ 2 * u := by linear_combination hstep4
    omega
  let A := 4 * c * k * u - m ^ 2
  let B := 4 * c * k * v - m ^ 2
  have hA_pos : 0 < A := by dsimp [A]; omega
  have hsum : A + m ^ 2 = 4 * c * (k * u) := by
    have hleA : m ^ 2 ≤ 4 * c * k * u := le_of_lt hA_gt
    dsimp [A]
    zify [hleA]
    ring
  have hprod : A * B = m ^ 4 + 4 * c * k ^ 2 := by
    have hleA : m ^ 2 ≤ 4 * c * k * u := le_of_lt hA_gt
    have hleB : m ^ 2 ≤ 4 * c * k * v := le_of_lt hB_gt
    have h4z : (4 * (c : ℤ) * k * u * v) = k + (m : ℤ) ^ 2 * (u + v) := by exact_mod_cast hstep4
    dsimp [A, B]
    zify [hleA, hleB]
    linear_combination (4 * (c : ℤ) * k) * h4z
  have hcop_A_m : Nat.Coprime A m := by
    have hx_cop_m : Nat.Coprime x m :=
      Nat.Coprime.coprime_dvd_right (dvd_pow_self m (by decide)) hcopx
    have h4_cop_m : Nat.Coprime 4 m := by
      have h2_cop_m : Nat.Coprime 2 m := Nat.prime_two.coprime_iff_not_dvd.mpr (by omega)
      simpa using h2_cop_m.pow_left 2
    have h4x_cop_m : Nat.Coprime (4 * c * k * u) m := by
      have hxeq : 4 * c * k * u = 4 * x := by rw [hx_eq, hg_eq]; ring
      rw [hxeq]
      exact h4_cop_m.mul_left hx_cop_m
    apply Nat.coprime_of_dvd'
    intro p hp hpA hpm
    have hpm2 : p ∣ m ^ 2 := dvd_pow hpm (by decide)
    have hp_sum : p ∣ A + m ^ 2 := dvd_add hpA hpm2
    have hp4cku : p ∣ 4 * c * k * u := by
      have hsum_eq : A + m ^ 2 = 4 * c * k * u := by linear_combination hsum
      rwa [← hsum_eq]
    have hpg : p ∣ (4 * c * k * u).gcd m := Nat.dvd_gcd hp4cku hpm
    rw [h4x_cop_m] at hpg
    exact hpg
  exact master_jacobi_obstruction hm hc_pos hk_pos hA_pos hsum hprod hcop_A_m

private lemma not_type_II_odd_sq {m x y z : ℕ} (hm : m % 2 = 1) :
    ¬ IsTypeIISol (m ^ 2) x y z := by
  rintro ⟨hx, hy, hz, hq, hcopx, ⟨y', rfl⟩, ⟨z', rfl⟩⟩
  have hm_pos : 0 < m := by omega
  have hm2_pos : 0 < m ^ 2 := pow_pos hm_pos 2
  have hm4_pos : 0 < m ^ 4 := pow_pos hm_pos 4
  have hy'_pos : 0 < y' := Nat.pos_of_mul_pos_left hy
  have hz'_pos : 0 < z' := Nat.pos_of_mul_pos_left hz
  have hpoly := clear_denom hm2_pos hx hy hz hq
  have hstep1 : 4 * x * y' * z' = x * (y' + z') + m ^ 2 * y' * z' := by
    apply Nat.eq_of_mul_eq_mul_left hm4_pos
    linear_combination hpoly
  let g := Nat.gcd y' z'
  have hg_pos : 0 < g := Nat.gcd_pos_of_pos_left z' hy'_pos
  let a := y' / g
  let b := z' / g
  have hy'_eq : y' = g * a := (Nat.mul_div_cancel' (Nat.gcd_dvd_left y' z')).symm
  have hz'_eq : z' = g * b := (Nat.mul_div_cancel' (Nat.gcd_dvd_right y' z')).symm
  have hab_cop : Nat.Coprime a b := Nat.coprime_div_gcd_div_gcd hg_pos
  have ha_pos : 0 < a := Nat.pos_of_mul_pos_left (hy'_eq ▸ hy'_pos)
  have hb_pos : 0 < b := Nat.pos_of_mul_pos_left (hz'_eq ▸ hz'_pos)
  have hstep2 : 4 * x * g * a * b = x * (a + b) + m ^ 2 * g * a * b := by
    apply Nat.eq_of_mul_eq_mul_left hg_pos
    have hsub := hstep1
    rw [hy'_eq, hz'_eq] at hsub
    linear_combination hsub
  have hab_dvd_x : a * b ∣ x := by
    have hm2_lt_4x : m ^ 2 < 4 * x := by
      apply Nat.lt_of_mul_lt_mul_right (a := g * a * b)
      have hpos_xab : 0 < x * (a + b) := mul_pos hx (by omega)
      have h2' : (4 * x) * (g * a * b) = x * (a + b) + (m ^ 2) * (g * a * b) := by
        linear_combination hstep2
      omega
    have hdvd_prod : a * b ∣ (a + b) * x := by
      refine ⟨(4 * x - m ^ 2) * g, ?_⟩
      have hle : m ^ 2 ≤ 4 * x := le_of_lt hm2_lt_4x
      have h2z : (4 * (x : ℤ) * g * a * b) = x * (a + b) + (m : ℤ) ^ 2 * g * a * b := by
        exact_mod_cast hstep2
      zify [hle]
      linear_combination -h2z
    have ha_cop_sum : Nat.Coprime a (a + b) := (Nat.coprime_self_add_right).mpr hab_cop
    have hb_cop_sum : Nat.Coprime b (a + b) := (Nat.coprime_add_self_right).mpr hab_cop.symm
    exact (ha_cop_sum.mul_left hb_cop_sum).dvd_of_dvd_mul_left hdvd_prod
  rcases hab_dvd_x with ⟨c, rfl⟩
  have hc_pos : 0 < c := Nat.pos_of_mul_pos_left hx
  have hstep3 : 4 * c * g * a * b = c * (a + b) + m ^ 2 * g := by
    apply Nat.eq_of_mul_eq_mul_left (mul_pos ha_pos hb_pos)
    linear_combination hstep2
  have hc_dvd_g : c ∣ g := by
    have hc_cop_m2 : Nat.Coprime c (m ^ 2) :=
      hcopx.coprime_dvd_left ⟨a * b, by ring⟩
    have hlt : a + b < 4 * g * a * b := by
      apply Nat.lt_of_mul_lt_mul_left (a := c)
      have hpos_m2g : 0 < m ^ 2 * g := mul_pos hm2_pos hg_pos
      have h3' : c * (4 * g * a * b) = c * (a + b) + m ^ 2 * g := by linear_combination hstep3
      omega
    have hdvd_m2g : c ∣ m ^ 2 * g := by
      refine ⟨4 * g * a * b - (a + b), ?_⟩
      have hle : a + b ≤ 4 * g * a * b := le_of_lt hlt
      have h3z : (4 * (c : ℤ) * g * a * b) = c * (a + b) + (m : ℤ) ^ 2 * g := by
        exact_mod_cast hstep3
      zify [hle]
      linear_combination -h3z
    exact hc_cop_m2.dvd_of_dvd_mul_left hdvd_m2g
  rcases hc_dvd_g with ⟨k, hg_eq⟩
  have hk_pos : 0 < k := Nat.pos_of_mul_pos_left (hg_eq ▸ hg_pos)
  have hstep4 : 4 * c * k * a * b = a + b + m ^ 2 * k := by
    apply Nat.eq_of_mul_eq_mul_left hc_pos
    have hsub := hstep3
    rw [hg_eq] at hsub
    linear_combination hsub
  have hA_gt : 1 < 4 * c * k * a := by
    apply Nat.lt_of_mul_lt_mul_right (a := b)
    have hpos_ak : 0 < a + m ^ 2 * k := by positivity
    have h4' : (4 * c * k * a) * b = (a + m ^ 2 * k) + 1 * b := by linear_combination hstep4
    omega
  have hB_gt : 1 < 4 * c * k * b := by
    apply Nat.lt_of_mul_lt_mul_right (a := a)
    have hpos_bk : 0 < b + m ^ 2 * k := by positivity
    have h4' : (4 * c * k * b) * a = (b + m ^ 2 * k) + 1 * a := by linear_combination hstep4
    omega
  let A := 4 * c * k * a - 1
  let B := 4 * c * k * b - 1
  have hA_pos : 0 < A := by dsimp [A]; omega
  have hM_pos : 0 < m * k := mul_pos hm_pos hk_pos
  have hsum : A + 1 ^ 2 = 4 * c * (k * a) := by
    have hleA : 1 ≤ 4 * c * k * a := le_of_lt hA_gt
    dsimp [A]
    zify [hleA]
    ring
  have hprod : A * B = 1 ^ 4 + 4 * c * (m * k) ^ 2 := by
    have hleA : 1 ≤ 4 * c * k * a := le_of_lt hA_gt
    have hleB : 1 ≤ 4 * c * k * b := le_of_lt hB_gt
    have h4z : (4 * (c : ℤ) * k * a * b) = a + b + (m : ℤ) ^ 2 * k := by exact_mod_cast hstep4
    dsimp [A, B]
    zify [hleA, hleB]
    linear_combination (4 * (c : ℤ) * k) * h4z
  exact master_jacobi_obstruction (t := 1) rfl hc_pos hM_pos hA_pos hsum hprod (Nat.coprime_one_right A)

private lemma poly_mod_linear (A B : ℤ) (P : Polynomial ℤ) :
    ∃ (k : ℕ) (c : ℤ) (u : ℤ → ℤ), ∀ t : ℤ, A ^ k * P.eval t = (A * t + B) * u t + c := by
  refine Polynomial.induction_on P ?_ ?_ ?_
  · intro a
    exact ⟨0, a, fun _ => 0, fun t => by simp⟩
  · intro p q ⟨kp, cp, up, hp⟩ ⟨kq, cq, uq, hq⟩
    refine ⟨kp + kq, A ^ kq * cp + A ^ kp * cq, fun t => A ^ kq * up t + A ^ kp * uq t, fun t => ?_⟩
    simp only [Polynomial.eval_add, pow_add]
    linear_combination A ^ kq * hp t + A ^ kp * hq t
  · intro n a ⟨k, c, u, h⟩
    refine ⟨k + 1, -B * c, fun t => A * t * u t + c, fun t => ?_⟩
    have heval : (Polynomial.C a * Polynomial.X ^ (n + 1)).eval t =
        t * (Polynomial.C a * Polynomial.X ^ n).eval t := by
      simp [pow_succ]
      ring
    rw [heval, pow_succ]
    linear_combination A * t * h t

private lemma strip_common_factors (S M₁ : ℕ) (hS : 0 < S) (hM₁ : 0 < M₁) :
    ∃ M₂ : ℕ, 0 < M₂ ∧ Nat.Coprime M₁ M₂ ∧ ∀ p : ℕ, Nat.Prime p → p ∣ S → p ∣ M₁ * M₂ := by
  induction S using Nat.strong_induction_on with
  | ind S ih =>
    let g := Nat.gcd S M₁
    have hg_pos : 0 < g := Nat.gcd_pos_of_pos_left M₁ hS
    by_cases hg1 : g = 1
    · have hcop : Nat.Coprime M₁ S := Nat.Coprime.symm hg1
      exact ⟨S, hS, hcop, fun p _ hpS => dvd_mul_of_dvd_right hpS M₁⟩
    · have hg_gt1 : 1 < g := by omega
      have hg_dvd_S : g ∣ S := Nat.gcd_dvd_left S M₁
      have hg_dvd_M1 : g ∣ M₁ := Nat.gcd_dvd_right S M₁
      have hS_eq : S = g * (S / g) := (Nat.mul_div_cancel' hg_dvd_S).symm
      have hSg_pos : 0 < S / g := Nat.pos_of_mul_pos_left (hS_eq ▸ hS)
      have hSg_lt : S / g < S := Nat.div_lt_self hS hg_gt1
      obtain ⟨M₂, hM₂_pos, hcop, hdvd⟩ := ih (S / g) hSg_lt hSg_pos
      refine ⟨M₂, hM₂_pos, hcop, fun p hp hpS => ?_⟩
      rw [hS_eq] at hpS
      rcases hp.dvd_mul.mp hpS with hpg | hpSg
      · exact dvd_mul_of_dvd_left (dvd_trans hpg hg_dvd_M1) M₂
      · exact hdvd p hp hpSg

private lemma exists_large_odd_sq_in_prog {A B : ℕ} (hA : 0 < A) (hcopAB : Nat.Coprime A B)
    {t₀ m₀ : ℕ} (hm₀ : m₀ % 2 = 1) (ht₀ : A * t₀ + B = m₀ ^ 2)
    (S T : ℕ) (hS : 0 < S) :
    ∃ t m : ℕ, T ≤ t ∧ 1 < m ∧ m % 2 = 1 ∧ A * t + B = m ^ 2 ∧
      Nat.Coprime m A ∧ Nat.Coprime m S := by
  have hcop_m0_A : Nat.Coprime m₀ A := by
    apply Nat.coprime_of_dvd'
    intro p hp hpm0 hpA
    have hpm02 : p ∣ m₀ ^ 2 := dvd_pow hpm0 (by decide)
    have hpAt0 : p ∣ A * t₀ := dvd_mul_of_dvd_left hpA t₀
    have hpB : p ∣ B := (Nat.dvd_add_right hpAt0).mp (ht₀.symm ▸ hpm02)
    have hpg : p ∣ A.gcd B := Nat.dvd_gcd hpA hpB
    rw [hcopAB] at hpg
    exact hpg
  have hcop_m0_2 : Nat.Coprime m₀ 2 := (Nat.prime_two.coprime_iff_not_dvd.mpr (by omega)).symm
  have hcop_m0_2A : Nat.Coprime m₀ (2 * A) := hcop_m0_2.mul_right hcop_m0_A
  obtain ⟨M₂, hM₂_pos, hcopM12, hS_primes⟩ := strip_common_factors S (2 * A) hS (by omega)
  let cr := Nat.chineseRemainder hcopM12 m₀ 1
  let r₀ := cr.val
  have hr0_2A : r₀ ≡ m₀ [MOD 2 * A] := cr.property.1
  have hr0_M2 : r₀ ≡ 1 [MOD M₂] := cr.property.2
  let K := A * T + m₀ + 2
  let m := r₀ + K * (2 * A * M₂)
  have hprod_pos : 0 < 2 * A * M₂ := mul_pos (by omega) hM₂_pos
  have hK_le : K ≤ K * (2 * A * M₂) := Nat.le_mul_of_pos_right K hprod_pos
  have hm_ge_K : A * T + m₀ + 2 ≤ m := by dsimp [m, K] at hK_le ⊢; omega
  have hm_gt_1 : 1 < m := by omega
  have hm_ge_m0 : m₀ ≤ m := by omega
  have hr0_mod2 : r₀ % 2 = m₀ % 2 := hr0_2A.of_dvd ⟨A, rfl⟩
  have hm_odd : m % 2 = 1 := by
    have hm_split : m = r₀ + 2 * (K * A * M₂) := by dsimp [m]; ring
    omega
  have hr0_modA : r₀ % A = m₀ % A := hr0_2A.of_dvd ⟨2, mul_comm 2 A⟩
  have hdvd_diff : A ∣ m - m₀ := by
    have hz : (A : ℤ) ∣ ((m - m₀ : ℕ) : ℤ) := by
      have hr0_div := Nat.div_add_mod r₀ A
      have hm0_div := Nat.div_add_mod m₀ A
      refine ⟨(r₀ / A : ℤ) - (m₀ / A : ℤ) + K * 2 * M₂, ?_⟩
      zify [hm_ge_m0]
      dsimp [m]
      have h1 : (r₀ : ℤ) = A * (r₀ / A : ℕ) + (r₀ % A : ℕ) := by exact_mod_cast hr0_div.symm
      have h2 : (m₀ : ℤ) = A * (m₀ / A : ℕ) + (m₀ % A : ℕ) := by exact_mod_cast hm0_div.symm
      have h3 : ((r₀ % A : ℕ) : ℤ) = ((m₀ % A : ℕ) : ℤ) := congrArg Nat.cast hr0_modA
      linarith
    exact Int.natCast_dvd_natCast.mp hz
  rcases hdvd_diff with ⟨q, hq⟩
  have hm_eq : m = m₀ + A * q := by omega
  have hAq_gt : A * T < A * q := by omega
  have hT_lt_q : T < q := Nat.lt_of_mul_lt_mul_left hAq_gt
  let t := t₀ + 2 * m₀ * q + A * q * q
  have hT_le_t : T ≤ t := by
    have hq_le_Aq2 : q ≤ A * q * q := by
      have h1 : q ≤ q * q := Nat.le_mul_of_pos_right q (by omega)
      have h2 : q * q ≤ A * (q * q) := Nat.le_mul_of_pos_left (q * q) hA
      linarith
    dsimp [t]
    omega
  have ht_eq : A * t + B = m ^ 2 := by
    dsimp [t]
    have hsub : m ^ 2 = m₀ ^ 2 + A * (2 * m₀ * q + A * q * q) := by
      rw [hm_eq]
      ring
    linarith
  have hcop_m_all : Nat.Coprime m (2 * A * M₂) := by
    apply Nat.coprime_of_dvd'
    intro p hp hpm hpall
    have hp_r0 : p ∣ r₀ := by
      have hm_def : m = r₀ + 2 * A * M₂ * K := by dsimp [m]; ring
      have hp_term : p ∣ 2 * A * M₂ * K := dvd_mul_of_dvd_left hpall K
      exact (Nat.dvd_add_left hp_term).mp (hm_def ▸ hpm)
    rcases hp.dvd_mul.mp hpall with hp2A | hpM2
    · have hp_m0 : p ∣ m₀ := by
        have hd1 := Nat.div_add_mod r₀ (2 * A)
        have hd2 := Nat.div_add_mod m₀ (2 * A)
        have heq_mod : r₀ % (2 * A) = m₀ % (2 * A) := hr0_2A
        have hrel : m₀ + 2 * A * (r₀ / (2 * A)) = r₀ + 2 * A * (m₀ / (2 * A)) := by omega
        have hp_rhs : p ∣ r₀ + 2 * A * (m₀ / (2 * A)) :=
          dvd_add hp_r0 (dvd_mul_of_dvd_left hp2A _)
        exact (Nat.dvd_add_left (dvd_mul_of_dvd_left hp2A _)).mp (hrel.symm ▸ hp_rhs)
      have hpg : p ∣ m₀.gcd (2 * A) := Nat.dvd_gcd hp_m0 hp2A
      rw [hcop_m0_2A] at hpg
      exact hpg
    · have hp_one : p ∣ 1 := by
        have hd1 := Nat.div_add_mod r₀ M₂
        have hd2 := Nat.div_add_mod 1 M₂
        have heq_mod : r₀ % M₂ = 1 % M₂ := hr0_M2
        have hrel : 1 + M₂ * (r₀ / M₂) = r₀ + M₂ * (1 / M₂) := by omega
        have hp_rhs : p ∣ r₀ + M₂ * (1 / M₂) :=
          dvd_add hp_r0 (dvd_mul_of_dvd_left hpM2 _)
        exact (Nat.dvd_add_left (dvd_mul_of_dvd_left hpM2 _)).mp (hrel.symm ▸ hp_rhs)
      exact hp_one
  have hcop_m_A : Nat.Coprime m A :=
    hcop_m_all.coprime_dvd_right ⟨2 * M₂, by ring⟩
  have hcop_m_S : Nat.Coprime m S := by
    apply Nat.coprime_of_dvd'
    intro p hp hpm hpS
    have hpall : p ∣ 2 * A * M₂ := hS_primes p hp hpS
    have hpg : p ∣ m.gcd (2 * A * M₂) := Nat.dvd_gcd hpm hpall
    rw [hcop_m_all] at hpg
    exact hpg
  exact ⟨t, m, hT_le_t, hm_gt_1, hm_odd, ht_eq, hcop_m_A, hcop_m_S⟩

private lemma denom_dichotomy {A D m w k : ℕ} {u c : ℤ}
    (hcopA : Nat.Coprime m A) (hcopD : Nat.Coprime m D)
    (heq : (A : ℤ) ^ k * (D : ℤ) * (w : ℤ) = ((m ^ 2 : ℕ) : ℤ) * u + c)
    (hc_cop : c ≠ 0 → Nat.Coprime m c.natAbs) :
    m ^ 2 ∣ w ∨ Nat.Coprime w (m ^ 2) := by
  by_cases hc0 : c = 0
  · left
    have hdvdZ : ((m ^ 2 : ℕ) : ℤ) ∣ ((A ^ k * D * w : ℕ) : ℤ) := by
      refine ⟨u, ?_⟩
      push_cast
      rw [hc0, add_zero] at heq
      exact heq
    have hdvdN : m ^ 2 ∣ (A ^ k * D) * w := Int.natCast_dvd_natCast.mp hdvdZ
    have hcop_m_AD : Nat.Coprime m (A ^ k * D) := (hcopA.pow_right k).mul_right hcopD
    have hcop_m2_AD : Nat.Coprime (m ^ 2) (A ^ k * D) := hcop_m_AD.pow_left 2
    exact hcop_m2_AD.dvd_of_dvd_mul_left hdvdN
  · right
    have hcop_c : Nat.Coprime m c.natAbs := hc_cop hc0
    apply Nat.coprime_of_dvd'
    intro p hp hpw hpm2
    have hpm : p ∣ m := hp.dvd_of_dvd_pow hpm2
    have hpZ_lhs : (p : ℤ) ∣ (A : ℤ) ^ k * (D : ℤ) * (w : ℤ) := by
      have hpwZ : (p : ℤ) ∣ (w : ℤ) := Int.natCast_dvd_natCast.mpr hpw
      exact dvd_mul_of_dvd_right hpwZ _
    have hpZ_m2u : (p : ℤ) ∣ ((m ^ 2 : ℕ) : ℤ) * u := by
      have hpm2Z : (p : ℤ) ∣ ((m ^ 2 : ℕ) : ℤ) := Int.natCast_dvd_natCast.mpr hpm2
      exact dvd_mul_of_dvd_left hpm2Z u
    have hpZ_c : (p : ℤ) ∣ c := by
      have hc_eq : c = (A : ℤ) ^ k * (D : ℤ) * (w : ℤ) - ((m ^ 2 : ℕ) : ℤ) * u := by linarith
      rw [hc_eq]
      exact dvd_sub hpZ_lhs hpZ_m2u
    have hpc : p ∣ c.natAbs := Int.natCast_dvd.mp hpZ_c
    have hpg : p ∣ m.gcd c.natAbs := Nat.dvd_gcd hpm hpc
    rw [hcop_c] at hpg
    exact hpg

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
  have hmain : ∀ A B : ℕ, 0 < A → Nat.Coprime A B →
      (∃ t₀ m₀ : ℕ, m₀ % 2 = 1 ∧ A * t₀ + B = m₀ ^ 2) →
      ¬ HasPolyErdosStraus A B := by
    intro A B hA hcopAB ⟨t₀, m₀, hm₀, ht₀⟩ ⟨D, T, P, Q, R, hD, hcover⟩
    obtain ⟨kP, cP, uP, hP⟩ := poly_mod_linear (A : ℤ) (B : ℤ) P
    obtain ⟨kQ, cQ, uQ, hQ⟩ := poly_mod_linear (A : ℤ) (B : ℤ) Q
    obtain ⟨kR, cR, uR, hR⟩ := poly_mod_linear (A : ℤ) (B : ℤ) R
    let sP : ℕ := if cP = 0 then 1 else cP.natAbs
    let sQ : ℕ := if cQ = 0 then 1 else cQ.natAbs
    let sR : ℕ := if cR = 0 then 1 else cR.natAbs
    have hsP_pos : 0 < sP := by
      dsimp [sP]; split_ifs with h
      · decide
      · exact Int.natAbs_pos.mpr h
    have hsQ_pos : 0 < sQ := by
      dsimp [sQ]; split_ifs with h
      · decide
      · exact Int.natAbs_pos.mpr h
    have hsR_pos : 0 < sR := by
      dsimp [sR]; split_ifs with h
      · decide
      · exact Int.natAbs_pos.mpr h
    let S : ℕ := D * sP * sQ * sR
    have hS_pos : 0 < S := mul_pos (mul_pos (mul_pos hD hsP_pos) hsQ_pos) hsR_pos
    obtain ⟨t, m, hTt, hm_gt1, hm_odd, hAtB, hcop_m_A, hcop_m_S⟩ :=
      exists_large_odd_sq_in_prog hA hcopAB hm₀ ht₀ S T hS_pos
    obtain ⟨x, y, z, hx, hy, hz, hxP, hyQ, hzR, hq⟩ := hcover t hTt
    have hAtB_Q : (A : ℚ) * (t : ℚ) + (B : ℚ) = ((m ^ 2 : ℕ) : ℚ) := by
      exact_mod_cast hAtB
    rw [hAtB_Q] at hq
    have hcop_m_D : Nat.Coprime m D :=
      hcop_m_S.coprime_dvd_right ⟨sP * sQ * sR, by dsimp [S]; ring⟩
    have hcop_cP : cP ≠ 0 → Nat.Coprime m cP.natAbs := by
      intro hc0
      have hdvd : cP.natAbs ∣ S := by
        refine ⟨D * sQ * sR, ?_⟩
        dsimp [S, sP]
        rw [if_neg hc0]
        ring
      exact hcop_m_S.coprime_dvd_right hdvd
    have hcop_cQ : cQ ≠ 0 → Nat.Coprime m cQ.natAbs := by
      intro hc0
      have hdvd : cQ.natAbs ∣ S := by
        refine ⟨D * sP * sR, ?_⟩
        dsimp [S, sQ]
        rw [if_neg hc0]
        ring
      exact hcop_m_S.coprime_dvd_right hdvd
    have hcop_cR : cR ≠ 0 → Nat.Coprime m cR.natAbs := by
      intro hc0
      have hdvd : cR.natAbs ∣ S := by
        refine ⟨D * sP * sQ, ?_⟩
        dsimp [S, sR]
        rw [if_neg hc0]
        ring
      exact hcop_m_S.coprime_dvd_right hdvd
    have hAtB_Z : ((A : ℤ) * (t : ℤ) + (B : ℤ)) = ((m ^ 2 : ℕ) : ℤ) := by
      exact_mod_cast hAtB
    have heq_x : (A : ℤ) ^ kP * (D : ℤ) * (x : ℤ) = ((m ^ 2 : ℕ) : ℤ) * uP (t : ℤ) + cP := by
      have h1 := hP (t : ℤ)
      rw [← hxP, hAtB_Z] at h1
      linarith
    have heq_y : (A : ℤ) ^ kQ * (D : ℤ) * (y : ℤ) = ((m ^ 2 : ℕ) : ℤ) * uQ (t : ℤ) + cQ := by
      have h1 := hQ (t : ℤ)
      rw [← hyQ, hAtB_Z] at h1
      linarith
    have heq_z : (A : ℤ) ^ kR * (D : ℤ) * (z : ℤ) = ((m ^ 2 : ℕ) : ℤ) * uR (t : ℤ) + cR := by
      have h1 := hR (t : ℤ)
      rw [← hzR, hAtB_Z] at h1
      linarith
    have hdx := denom_dichotomy hcop_m_A hcop_m_D heq_x hcop_cP
    have hdy := denom_dichotomy hcop_m_A hcop_m_D heq_y hcop_cQ
    have hdz := denom_dichotomy hcop_m_A hcop_m_D heq_z hcop_cR
    have hm_pos : 0 < m := by omega
    have hm2_pos : 0 < m ^ 2 := pow_pos hm_pos 2
    have hpoly := clear_denom hm2_pos hx hy hz hq
    have hq_xzy : (4 / (m ^ 2 : ℕ) : ℚ) = 1 / x + 1 / z + 1 / y := by linarith
    have hq_yzx : (4 / (m ^ 2 : ℕ) : ℚ) = 1 / y + 1 / z + 1 / x := by linarith
    have hq_yxz : (4 / (m ^ 2 : ℕ) : ℚ) = 1 / y + 1 / x + 1 / z := by linarith
    have hq_zxy : (4 / (m ^ 2 : ℕ) : ℚ) = 1 / z + 1 / x + 1 / y := by linarith
    rcases hdx with hdx_dvd | hdx_cop <;>
      rcases hdy with hdy_dvd | hdy_cop <;>
      rcases hdz with hdz_dvd | hdz_cop
    · -- All three divisible by `m ^ 2`
      rcases hdx_dvd with ⟨x', rfl⟩
      rcases hdy_dvd with ⟨y', rfl⟩
      rcases hdz_dvd with ⟨z', rfl⟩
      have hx' : 0 < x' := Nat.pos_of_mul_pos_left hx
      have hy' : 0 < y' := Nat.pos_of_mul_pos_left hy
      have hz' : 0 < z' := Nat.pos_of_mul_pos_left hz
      have hm6 : 0 < m ^ 6 := pow_pos hm_pos 6
      have hred : 4 * (x' * y' * z') * m ^ 6 = (x' * y' + x' * z' + y' * z') * m ^ 6 := by
        linear_combination hpoly
      have hsmall : 4 * (x' * y' * z') = x' * y' + x' * z' + y' * z' :=
        Nat.eq_of_mul_eq_mul_right hm6 hred
      have hle1 : x' * y' ≤ x' * y' * z' := Nat.le_mul_of_pos_right (x' * y') hz'
      have hle2 : x' * z' ≤ x' * y' * z' := by
        calc x' * z' ≤ x' * z' * y' := Nat.le_mul_of_pos_right (x' * z') hy'
          _ = x' * y' * z' := by ring
      have hle3 : y' * z' ≤ x' * y' * z' := by
        calc y' * z' ≤ y' * z' * x' := Nat.le_mul_of_pos_right (y' * z') hx'
          _ = x' * y' * z' := by ring
      have hpos_prod : 0 < x' * y' * z' := mul_pos (mul_pos hx' hy') hz'
      omega
    · -- `m^2 ∣ x`, `m^2 ∣ y`, `Coprime z (m^2)` -> Type II `(z, x, y)`
      exact not_type_II_odd_sq hm_odd ⟨hz, hx, hy, hq_zxy, hdz_cop, hdx_dvd, hdy_dvd⟩
    · -- `m^2 ∣ x`, `Coprime y (m^2)`, `m^2 ∣ z` -> Type II `(y, x, z)`
      exact not_type_II_odd_sq hm_odd ⟨hy, hx, hz, hq_yxz, hdy_cop, hdx_dvd, hdz_dvd⟩
    · -- `m^2 ∣ x`, `Coprime y (m^2)`, `Coprime z (m^2)` -> Type I `(y, z, x)`
      exact not_type_I_odd_sq hm_odd ⟨hy, hz, hx, hq_yzx, hdy_cop, hdz_cop, hdx_dvd⟩
    · -- `Coprime x (m^2)`, `m^2 ∣ y`, `m^2 ∣ z` -> Type II `(x, y, z)`
      exact not_type_II_odd_sq hm_odd ⟨hx, hy, hz, hq, hdx_cop, hdy_dvd, hdz_dvd⟩
    · -- `Coprime x (m^2)`, `m^2 ∣ y`, `Coprime z (m^2)` -> Type I `(x, z, y)`
      exact not_type_I_odd_sq hm_odd ⟨hx, hz, hy, hq_xzy, hdx_cop, hdz_cop, hdy_dvd⟩
    · -- `Coprime x (m^2)`, `Coprime y (m^2)`, `m^2 ∣ z` -> Type I `(x, y, z)`
      exact not_type_I_odd_sq hm_odd ⟨hx, hy, hz, hq, hdx_cop, hdy_cop, hdz_dvd⟩
    · -- All three coprime to `m ^ 2`
      have h2_cop_m : Nat.Coprime 2 m := Nat.prime_two.coprime_iff_not_dvd.mpr (by omega)
      have h4_cop_m2 : Nat.Coprime 4 (m ^ 2) := by
        simpa using (h2_cop_m.pow_left 2).pow_right 2
      have hxyz_cop : Nat.Coprime (4 * x * y * z) (m ^ 2) :=
        ((h4_cop_m2.mul_left hdx_cop).mul_left hdy_cop).mul_left hdz_cop
      have hm2_dvd_4xyz : m ^ 2 ∣ 4 * x * y * z :=
        ⟨x * y + x * z + y * z, hpoly⟩
      have hm2_dvd_1 : m ^ 2 ∣ 1 :=
        hxyz_cop.symm.dvd_of_dvd_mul_left (by simpa using hm2_dvd_4xyz)
      have hm2_le_1 : m ^ 2 ≤ 1 := Nat.le_of_dvd (by decide) hm2_dvd_1
      nlinarith
  refine ⟨hmain, ?_⟩
  intro r hr
  simp only [Finset.mem_insert, Finset.mem_singleton] at hr
  rcases hr with rfl | rfl | rfl | rfl | rfl | rfl
  · exact hmain 840 1 (by decide) (by decide) ⟨0, 1, by decide, by decide⟩
  · exact hmain 840 121 (by decide) (by decide) ⟨0, 11, by decide, by decide⟩
  · exact hmain 840 169 (by decide) (by decide) ⟨0, 13, by decide, by decide⟩
  · exact hmain 840 289 (by decide) (by decide) ⟨0, 17, by decide, by decide⟩
  · exact hmain 840 361 (by decide) (by decide) ⟨0, 19, by decide, by decide⟩
  · exact hmain 840 529 (by decide) (by decide) ⟨0, 23, by decide, by decide⟩
