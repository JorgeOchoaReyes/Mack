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

private lemma odd_prime_classification {p x y z : ℕ} (hp : Nat.Prime p) (hp2 : p ≠ 2)
    (hx : 0 < x) (hy : 0 < y) (hz : 0 < z)
    (hq : (4 / p : ℚ) = 1 / x + 1 / y + 1 / z) :
    (IsTypeISol p x y z ∨ IsTypeISol p x z y ∨ IsTypeISol p y z x) ∨
    (IsTypeIISol p x y z ∨ IsTypeIISol p y x z ∨ IsTypeIISol p z x y) := by
  have hpoly := clear_denom hp.pos hx hy hz hq
  have hp_not_dvd_two : ¬ (p ∣ 2) := by
    intro hd
    rcases (Nat.Prime.dvd_iff_eq Nat.prime_two hp.ne_one).mp hd with rfl
    exact hp2 rfl
  have hp_not_dvd_four : ¬ (p ∣ 4) := by
    intro hd
    have h22 : 4 = 2 * 2 := rfl
    rw [h22] at hd
    rcases hp.dvd_mul.mp hd with h2 | h2 <;> exact hp_not_dvd_two h2
  have hdvd_xyz : p ∣ x * y * z := by
    have hdvd4 : p ∣ 4 * (x * y * z) := by
      refine ⟨x * y + x * z + y * z, ?_⟩
      linarith
    rcases hp.dvd_mul.mp hdvd4 with h4 | hxyz
    · exact absurd h4 hp_not_dvd_four
    · exact hxyz
  have h_some : p ∣ x ∨ p ∣ y ∨ p ∣ z := by
    rcases hp.dvd_mul.mp hdvd_xyz with hxy | hz_dvd
    · rcases hp.dvd_mul.mp hxy with hx_dvd | hy_dvd
      · exact Or.inl hx_dvd
      · exact Or.inr (Or.inl hy_dvd)
    · exact Or.inr (Or.inr hz_dvd)
  have h_not_all : ¬ (p ∣ x ∧ p ∣ y ∧ p ∣ z) := by
    rintro ⟨⟨x', rfl⟩, ⟨y', rfl⟩, ⟨z', rfl⟩⟩
    have hx' : 0 < x' := Nat.pos_of_mul_pos_left hx
    have hy' : 0 < y' := Nat.pos_of_mul_pos_left hy
    have hz' : 0 < z' := Nat.pos_of_mul_pos_left hz
    have hp3 : 0 < p ^ 3 := pow_pos hp.pos 3
    have hred : 4 * (x' * y' * z') * p ^ 3 = (x' * y' + x' * z' + y' * z') * p ^ 3 := by
      linear_combination hpoly
    have hsmall : 4 * (x' * y' * z') = x' * y' + x' * z' + y' * z' :=
      Nat.eq_of_mul_eq_mul_right hp3 hred
    have hle1 : x' * y' ≤ x' * y' * z' := Nat.le_mul_of_pos_right (x' * y') hz'
    have hle2 : x' * z' ≤ x' * y' * z' := by
      calc x' * z' ≤ x' * z' * y' := Nat.le_mul_of_pos_right (x' * z') hy'
        _ = x' * y' * z' := by ring
    have hle3 : y' * z' ≤ x' * y' * z' := by
      calc y' * z' ≤ y' * z' * x' := Nat.le_mul_of_pos_right (y' * z') hx'
        _ = x' * y' * z' := by ring
    have hpos_prod : 0 < x' * y' * z' := mul_pos (mul_pos hx' hy') hz'
    omega
  have cop_of_not_dvd : ∀ w : ℕ, ¬ (p ∣ w) → Nat.Coprime w p := by
    intro w hw
    exact (hp.coprime_iff_not_dvd.mpr hw).symm
  have hq_xzy : (4 / p : ℚ) = 1 / x + 1 / z + 1 / y := by linarith
  have hq_yzx : (4 / p : ℚ) = 1 / y + 1 / z + 1 / x := by linarith
  have hq_yxz : (4 / p : ℚ) = 1 / y + 1 / x + 1 / z := by linarith
  have hq_zxy : (4 / p : ℚ) = 1 / z + 1 / x + 1 / y := by linarith
  by_cases hdx : p ∣ x <;> by_cases hdy : p ∣ y <;> by_cases hdz : p ∣ z
  · exact absurd ⟨hdx, hdy, hdz⟩ h_not_all
  · exact Or.inr (Or.inr (Or.inr ⟨hz, hx, hy, hq_zxy, cop_of_not_dvd z hdz, hdx, hdy⟩))
  · exact Or.inr (Or.inr (Or.inl ⟨hy, hx, hz, hq_yxz, cop_of_not_dvd y hdy, hdx, hdz⟩))
  · exact Or.inl (Or.inr (Or.inr ⟨hy, hz, hx, hq_yzx, cop_of_not_dvd y hdy, cop_of_not_dvd z hdz, hdx⟩))
  · exact Or.inr (Or.inl ⟨hx, hy, hz, hq, cop_of_not_dvd x hdx, hdy, hdz⟩)
  · exact Or.inl (Or.inr (Or.inl ⟨hx, hz, hy, hq_xzy, cop_of_not_dvd x hdx, cop_of_not_dvd z hdz, hdy⟩))
  · exact Or.inl (Or.inl ⟨hx, hy, hz, hq, cop_of_not_dvd x hdx, cop_of_not_dvd y hdy, hdz⟩)
  · rcases h_some with h | h | h <;> contradiction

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
  -- Step 1: Coprimality of `t^2` and `M` with `A`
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
  -- Step 2: Evaluate `J(c | A) = -1` from `A * B = t^4 + 4 * c * M^2`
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
  -- Step 3: Strip factors of 2 from `c` and use Quadratic Reciprocity to get `J(c | A) = 1`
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
  refine ⟨?_, ?_⟩
  · intro p x y z hp hp2 hx hy hz hq
    exact odd_prime_classification hp hp2 hx hy hz hq
  · intro m x y z hm
    exact ⟨not_type_I_odd_sq hm, not_type_II_odd_sq hm⟩
