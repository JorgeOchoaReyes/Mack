import Mathlib

/-- `ErdosStrausSol n` holds when `4 / n` can be written as a sum of three positive unit
fractions `1 / x + 1 / y + 1 / z`. -/
def ErdosStrausSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z

/-- `ErdosStrausDistinctSol n` holds when `4 / n` can be written as a sum of three strictly
increasing positive unit fractions `1 / x + 1 / y + 1 / z` with `1 ≤ x < y < z`. -/
def ErdosStrausDistinctSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 1 ≤ x ∧ x < y ∧ y < z ∧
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

private lemma dvd_scale {d n : ℕ} (hn : 0 < n) (hdvd : d ∣ n) (hd : ErdosStrausSol d) :
    ErdosStrausSol n := by
  rcases hdvd with ⟨k, rfl⟩
  rcases hd with ⟨x, y, z, hx, hy, hz, heq⟩
  have hd_pos : 0 < d := Nat.pos_of_ne_zero (by rintro rfl; simp at hn)
  have hk_pos : 0 < k := Nat.pos_of_ne_zero (by rintro rfl; simp at hn)
  refine ⟨k * x, k * y, k * z, Nat.mul_pos hk_pos hx, Nat.mul_pos hk_pos hy,
    Nat.mul_pos hk_pos hz, ?_⟩
  have hd0 : (d : ℚ) ≠ 0 := by positivity
  have hk0 : (k : ℚ) ≠ 0 := by positivity
  have hx0 : (x : ℚ) ≠ 0 := by positivity
  have hy0 : (y : ℚ) ≠ 0 := by positivity
  have hz0 : (z : ℚ) ≠ 0 := by positivity
  push_cast
  calc
    (4 : ℚ) / (d * k) = (1 / k) * (4 / d) := by field_simp
    _ = (1 / k) * (1 / x + 1 / y + 1 / z) := by rw [heq]
    _ = 1 / (k * x) + 1 / (k * y) + 1 / (k * z) := by field_simp

private lemma sol_mod24 {n : ℕ} (hn : 2 ≤ n) (hmod : n % 24 ≠ 1) : ErdosStrausSol n := by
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

private lemma sol_mod5_zero {n : ℕ} (hn : 2 ≤ n) (h5 : n % 5 = 0) : ErdosStrausSol n := by
  set k := n / 5
  have hk : n = 5 * k := by omega
  refine sol_of_poly (2 * k) (5 * k) (10 * k) (by omega) (by omega) (by omega) (by omega) ?_
  rw [hk]; ring

private lemma sol_mod7_zero {n : ℕ} (hn : 2 ≤ n) (h7 : n % 7 = 0) : ErdosStrausSol n := by
  set k := n / 7
  have hk : n = 7 * k := by omega
  refine sol_of_poly (3 * k) (6 * k) (14 * k) (by omega) (by omega) (by omega) (by omega) ?_
  rw [hk]; ring

private lemma mod840_squares_aux : ∀ q < 35,
    ((24 * q + 1) % 5 = 1 ∨ (24 * q + 1) % 5 = 4) →
    ((24 * q + 1) % 7 = 1 ∨ (24 * q + 1) % 7 = 2 ∨ (24 * q + 1) % 7 = 4) →
      24 * q + 1 ∈ ({1, 121, 169, 289, 361, 529} : Finset ℕ) := by
  decide

private lemma mod840_squares (n : ℕ)
    (h24 : n % 24 = 1)
    (h5 : n % 5 = 1 ∨ n % 5 = 4)
    (h7 : n % 7 = 1 ∨ n % 7 = 2 ∨ n % 7 = 4) :
    n % 840 ∈ ({1, 121, 169, 289, 361, 529} : Finset ℕ) := by
  set r := n % 840
  have hr_lt : r < 840 := Nat.mod_lt n (by decide)
  have hr24 : r % 24 = 1 := by rw [Nat.mod_mod_of_dvd n ⟨35, by norm_num⟩]; exact h24
  have hr5 : r % 5 = 1 ∨ r % 5 = 4 := by rw [Nat.mod_mod_of_dvd n ⟨168, by norm_num⟩]; exact h5
  have hr7 : r % 7 = 1 ∨ r % 7 = 2 ∨ r % 7 = 4 := by
    rw [Nat.mod_mod_of_dvd n ⟨120, by norm_num⟩]; exact h7
  set q := r / 24
  have hq_lt : q < 35 := by omega
  have hr_eq : r = 24 * q + 1 := by omega
  rw [hr_eq] at hr5 hr7 ⊢
  exact mod840_squares_aux q hq_lt hr5 hr7

private lemma sol_mordell840 {n : ℕ} (hn : 2 ≤ n)
    (hmod : n % 840 ∉ ({1, 121, 169, 289, 361, 529} : Finset ℕ)) :
    ErdosStrausSol n := by
  by_cases h24 : n % 24 = 1
  · by_cases h50 : n % 5 = 0
    · exact sol_mod5_zero hn h50
    · by_cases h52 : n % 5 = 2
      · set t := n / 60
        have ht : n = 60 * t + 37 := by omega
        set x := 15 * t + 10
        set B := 60 * t ^ 2 + 77 * t + 25
        refine sol_of_poly x (5 * B) (x * n * B) (by omega) (by omega) (by positivity) (by positivity) ?_
        dsimp only [x, B]; rw [ht]; ring
      · by_cases h53 : n % 5 = 3
        · set t := n / 40
          have ht : n = 40 * t + 33 := by omega
          refine sol_of_poly (10 * (t + 1)) (5 * (t + 1) * n) (2 * (t + 1) * n)
            (by omega) (by omega) (by positivity) (by positivity) ?_
          rw [ht]; ring
        · have h5 : n % 5 = 1 ∨ n % 5 = 4 := by clear h24 hmod; omega
          by_cases h70 : n % 7 = 0
          · exact sol_mod7_zero hn h70
          · by_cases h73 : n % 7 = 3
            · set t := n / 28
              have ht : n = 28 * t + 17 := by omega
              refine sol_of_poly (7 * t + 6) ((t + 1) * n) ((7 * t + 6) * (t + 1) * n)
                (by omega) (by omega) (by positivity) (by positivity) ?_
              rw [ht]; ring
            · by_cases h75 : n % 7 = 5
              · set t := n / 168
                have ht : n = 168 * t + 145 := by omega
                refine sol_of_poly (42 * (t + 1)) (21 * (t + 1) * n) (2 * (t + 1) * n)
                  (by omega) (by omega) (by positivity) (by positivity) ?_
                rw [ht]; ring
              · by_cases h76 : n % 7 = 6
                · set t := n / 56
                  have ht : n = 56 * t + 41 := by omega
                  refine sol_of_poly (14 * (t + 1)) (14 * (t + 1) * n) ((t + 1) * n)
                    (by omega) (by omega) (by positivity) (by positivity) ?_
                  rw [ht]; ring
                · have h7 : n % 7 = 1 ∨ n % 7 = 2 ∨ n % 7 = 4 := by
                    clear h24 h50 h52 h53 h5 hmod; omega
                  exact False.elim (hmod (mod840_squares n h24 h5 h7))
  · exact sol_mod24 hn h24

private lemma sol_witness {n : ℕ} (x y z : ℕ)
    (h : 0 < n ∧ 0 < x ∧ 0 < y ∧ 0 < z ∧ 4 * x * y * z = n * (x * y + x * z + y * z)) :
    ErdosStrausSol n :=
  sol_of_poly x y z h.1 h.2.1 h.2.2.1 h.2.2.2.1 h.2.2.2.2

private lemma sol_small_dvd {n : ℕ} (d : ℕ)
    (h : 2 ≤ n ∧ 2 ≤ d ∧ d ≤ 100 ∧ n % d = 0) : ErdosStrausSol n :=
  dvd_scale (by omega) (Nat.dvd_of_mod_eq_zero h.2.2.2)
    (sol_mordell840 h.2.1 (by
      have hd : d ≤ 100 := h.2.2.1
      simp only [Finset.mem_insert, Finset.mem_singleton]
      omega))

private lemma distinct_of_pairwise {n a b c : ℕ} (ha : 0 < a) (hb : 0 < b) (hc : 0 < c)
    (hab : a ≠ b) (hac : a ≠ c) (hbc : b ≠ c)
    (h : (4 / n : ℚ) = 1 / a + 1 / b + 1 / c) : ErdosStrausDistinctSol n := by
  rcases lt_trichotomy a b with hab' | rfl | hba'
  · rcases lt_trichotomy b c with hbc' | rfl | hcb'
    · exact ⟨a, b, c, ha, hab', hbc', h⟩
    · exact (hbc rfl).elim
    · rcases lt_trichotomy a c with hac' | rfl | hca'
      · exact ⟨a, c, b, ha, hac', hcb', by linear_combination h⟩
      · exact (hac rfl).elim
      · exact ⟨c, a, b, hc, hca', hab', by linear_combination h⟩
  · exact (hab rfl).elim
  · rcases lt_trichotomy a c with hac' | rfl | hca'
    · exact ⟨b, a, c, hb, hba', hac', by linear_combination h⟩
    · exact (hac rfl).elim
    · rcases lt_trichotomy b c with hbc' | rfl | hcb'
      · exact ⟨b, c, a, hb, hbc', hca', by linear_combination h⟩
      · exact (hbc rfl).elim
      · exact ⟨c, b, a, hc, hcb', hba', by linear_combination h⟩

private lemma one_dup_to_distinct {n u v : ℕ} (hn : 3 ≤ n) (hu : 0 < u) (hv : 0 < v)
    (huv : u ≠ v) (h : (4 / n : ℚ) = 1 / u + 2 / v) : ErdosStrausDistinctSol n := by
  have hn0 : (n : ℚ) ≠ 0 := by positivity
  have hu0 : (u : ℚ) ≠ 0 := by positivity
  have hv0 : (v : ℚ) ≠ 0 := by positivity
  rcases Nat.even_or_odd' v with ⟨r, rfl | rfl⟩
  · have hr : 0 < r := by omega
    have hr0 : (r : ℚ) ≠ 0 := by positivity
    have h2 : (4 / n : ℚ) = 1 / u + 1 / r := by
      rw [h]; push_cast; field_simp
    rcases eq_or_ne u r with rfl | hur
    · have hnr : n = 2 * u := by
        have hq : (4 * u : ℚ) = 2 * n := by field_simp at h2; linarith
        have hnat : 4 * u = 2 * n := by exact_mod_cast hq
        omega
      have hu2 : 2 ≤ u := by omega
      refine ⟨u, u + 1, u * (u + 1), by omega, by omega, by nlinarith, ?_⟩
      subst hnr
      have hu1 : (u + 1 : ℚ) ≠ 0 := by positivity
      push_cast; field_simp; ring
    · have hsym : ∃ a b : ℕ, 1 ≤ a ∧ a < b ∧ (4 / n : ℚ) = 1 / a + 1 / b := by
        rcases lt_trichotomy u r with hlt | rfl | hgt
        · exact ⟨u, r, hu, hlt, h2⟩
        · exact (hur rfl).elim
        · exact ⟨r, u, hr, hgt, by linear_combination h2⟩
      rcases hsym with ⟨a, b, ha, hab, hab_eq⟩
      have hb2 : 2 ≤ b := by omega
      have hb0 : (b : ℚ) ≠ 0 := by positivity
      have hb1 : (b + 1 : ℚ) ≠ 0 := by positivity
      refine ⟨a, b + 1, b * (b + 1), ha, by omega, by nlinarith, ?_⟩
      rw [hab_eq]; push_cast; field_simp; ring
  · have hr : 1 ≤ r := by
      by_contra hr0
      have hr_eq : r = 0 := by omega
      subst hr_eq
      have hq : (4 * u : ℚ) = n * (1 + 2 * u) := by
        simp at h; field_simp at h; linarith
      have hnat : 4 * u = n * (1 + 2 * u) := by exact_mod_cast hq
      nlinarith
    have hr1_pos : 0 < r + 1 := by omega
    have hprod_pos : 0 < (r + 1) * (2 * r + 1) := by positivity
    have hsplit : (4 / n : ℚ) = 1 / u + 1 / (r + 1 : ℕ) + 1 / ((r + 1) * (2 * r + 1) : ℕ) := by
      rw [h]
      have h1 : (r + 1 : ℚ) ≠ 0 := by positivity
      have h2 : (2 * r + 1 : ℚ) ≠ 0 := by positivity
      push_cast; field_simp; ring
    refine distinct_of_pairwise hu hr1_pos hprod_pos ?_ ?_ (by nlinarith) hsplit
    · rintro rfl
      have h1 : (r + 1 : ℚ) ≠ 0 := by positivity
      have h2 : (2 * r + 1 : ℚ) ≠ 0 := by positivity
      have hq : (4 * (r + 1) * (2 * r + 1) : ℚ) = n * (4 * r + 3) := by
        push_cast at h ⊢; field_simp at h; linarith
      have hnat : (4 * (r + 1) * (2 * r + 1) : ℤ) = n * (4 * r + 3) := by exact_mod_cast hq
      have hdvd : (4 * r + 3) ∣ 1 := Int.ofNat_dvd.mp ⟨(4 * r + 3 : ℤ) - 2 * n, by
        push_cast; nlinarith⟩
      have := Nat.le_of_dvd (by norm_num) hdvd
      omega
    · rintro rfl
      have h1 : (r + 1 : ℚ) ≠ 0 := by positivity
      have h2 : (2 * r + 1 : ℚ) ≠ 0 := by positivity
      have hq : (4 * (r + 1) * (2 * r + 1) : ℚ) = n * (2 * r + 3) := by
        push_cast at h ⊢; field_simp at h; linarith
      have hnat : (4 * (r + 1) * (2 * r + 1) : ℤ) = n * (2 * r + 3) := by exact_mod_cast hq
      have hdvd : (2 * r + 3) ∣ 4 := Int.ofNat_dvd.mp ⟨(n : ℤ) - 4 * r, by
        push_cast; nlinarith⟩
      have := Nat.le_of_dvd (by norm_num) hdvd
      omega

private lemma sol_to_distinct {n : ℕ} (hn : 3 ≤ n) (hsol : ErdosStrausSol n) :
    ErdosStrausDistinctSol n := by
  rcases hsol with ⟨a, b, c, ha, hb, hc, h⟩
  by_cases hab : a = b
  · subst hab
    by_cases hac : a = c
    · subst hac
      have hn0 : (n : ℚ) ≠ 0 := by positivity
      have ha0 : (a : ℚ) ≠ 0 := by positivity
      have hq : (4 * a : ℚ) = 3 * n := by field_simp at h; linarith
      have hnat : 4 * a = 3 * n := by exact_mod_cast hq
      obtain ⟨m, rfl⟩ : 4 ∣ n := ⟨n / 4, by omega⟩
      have hm : 1 ≤ m := by omega
      have hm0 : (m : ℚ) ≠ 0 := by positivity
      refine ⟨2 * m, 3 * m, 6 * m, by omega, by omega, by omega, ?_⟩
      push_cast; field_simp; ring
    · exact one_dup_to_distinct hn hc ha (Ne.symm hac) (by linear_combination h)
  · by_cases hac : a = c
    · subst hac
      exact one_dup_to_distinct hn hb ha (Ne.symm hab) (by linear_combination h)
    · by_cases hbc : b = c
      · subst hbc
        exact one_dup_to_distinct hn ha hb hab (by linear_combination h)
      · exact distinct_of_pairwise ha hb hc hab hac hbc h

private lemma sol_le_10000 (n : ℕ) (hn2 : 2 ≤ n) (hn10000 : n ≤ 10000) : ErdosStrausSol n := by
  by_cases hmod : n % 840 ∈ ({1, 121, 169, 289, 361, 529} : Finset ℕ)
  · set q := n / 840
    set r := n % 840
    have hq : q < 12 := by omega
    have hn_qr : n = 840 * q + r := by omega
    have hr_mem : r = 1 ∨ r = 121 ∨ r = 169 ∨ r = 289 ∨ r = 361 ∨ r = 529 := by
      simpa only [Finset.mem_insert, Finset.mem_singleton] using hmod
    interval_cases q
    · rcases hr_mem with hr | hr | hr | hr | hr | hr
      · omega
      · rw [show n = 121 by omega]; exact sol_small_dvd 11 (by norm_num)
      · rw [show n = 169 by omega]; exact sol_small_dvd 13 (by norm_num)
      · rw [show n = 289 by omega]; exact sol_small_dvd 17 (by norm_num)
      · rw [show n = 361 by omega]; exact sol_small_dvd 19 (by norm_num)
      · rw [show n = 529 by omega]; exact sol_small_dvd 23 (by norm_num)
    · rcases hr_mem with hr | hr | hr | hr | hr | hr
      · rw [show n = 841 by omega]; exact sol_small_dvd 29 (by norm_num)
      · rw [show n = 961 by omega]; exact sol_small_dvd 31 (by norm_num)
      · rw [show n = 1009 by omega]; exact sol_witness 253 85096 1974822872 (by norm_num)
      · rw [show n = 1129 by omega]; exact sol_witness 285 29260 99103620 (by norm_num)
      · rw [show n = 1201 by omega]; exact sol_witness 306 15980 172727820 (by norm_num)
      · rw [show n = 1369 by omega]; exact sol_small_dvd 37 (by norm_num)
    · rcases hr_mem with hr | hr | hr | hr | hr | hr
      · rw [show n = 1681 by omega]; exact sol_small_dvd 41 (by norm_num)
      · rw [show n = 1801 by omega]; exact sol_witness 451 270754 19992746114 (by norm_num)
      · rw [show n = 1849 by omega]; exact sol_small_dvd 43 (by norm_num)
      · rw [show n = 1969 by omega]; exact sol_small_dvd 11 (by norm_num)
      · rw [show n = 2041 by omega]; exact sol_small_dvd 13 (by norm_num)
      · rw [show n = 2209 by omega]; exact sol_small_dvd 47 (by norm_num)
    · rcases hr_mem with hr | hr | hr | hr | hr | hr
      · rw [show n = 2521 by omega]; exact sol_witness 636 69748 131876031 (by norm_num)
      · rw [show n = 2641 by omega]; exact sol_small_dvd 19 (by norm_num)
      · rw [show n = 2689 by omega]; exact sol_witness 676 121186 8472598004 (by norm_num)
      · rw [show n = 2809 by omega]; exact sol_small_dvd 53 (by norm_num)
      · rw [show n = 2881 by omega]; exact sol_small_dvd 43 (by norm_num)
      · rw [show n = 3049 by omega]; exact sol_witness 765 212058 3232824210 (by norm_num)
    · rcases hr_mem with hr | hr | hr | hr | hr | hr
      · rw [show n = 3361 by omega]; exact sol_witness 841 942210 91836266490 (by norm_num)
      · rw [show n = 3481 by omega]; exact sol_small_dvd 59 (by norm_num)
      · rw [show n = 3529 by omega]; exact sol_witness 884 445666 53473680676 (by norm_num)
      · rw [show n = 3649 by omega]; exact sol_small_dvd 41 (by norm_num)
      · rw [show n = 3721 by omega]; exact sol_small_dvd 61 (by norm_num)
      · rw [show n = 3889 by omega]; exact sol_witness 975 344708 100542705900 (by norm_num)
    · rcases hr_mem with hr | hr | hr | hr | hr | hr
      · rw [show n = 4201 by omega]; exact sol_witness 1053 402246 1689835446 (by norm_num)
      · rw [show n = 4321 by omega]; exact sol_small_dvd 29 (by norm_num)
      · rw [show n = 4369 by omega]; exact sol_small_dvd 17 (by norm_num)
      · rw [show n = 4489 by omega]; exact sol_small_dvd 67 (by norm_num)
      · rw [show n = 4561 by omega]; exact sol_witness 1143 473964 6485249412 (by norm_num)
      · rw [show n = 4729 by omega]; exact sol_witness 1185 509550 2409661950 (by norm_num)
    · rcases hr_mem with hr | hr | hr | hr | hr | hr
      · rw [show n = 5041 by omega]; exact sol_small_dvd 71 (by norm_num)
      · rw [show n = 5161 by omega]; exact sol_small_dvd 13 (by norm_num)
      · rw [show n = 5209 by omega]; exact sol_witness 1305 617990 28971989190 (by norm_num)
      · rw [show n = 5329 by omega]; exact sol_small_dvd 73 (by norm_num)
      · rw [show n = 5401 by omega]; exact sol_small_dvd 11 (by norm_num)
      · rw [show n = 5569 by omega]; exact sol_witness 1394 1109029 506446965082 (by norm_num)
    · rcases hr_mem with hr | hr | hr | hr | hr | hr
      · rw [show n = 5881 by omega]; exact sol_witness 1473 787564 13894991652 (by norm_num)
      · rw [show n = 6001 by omega]; exact sol_small_dvd 17 (by norm_num)
      · rw [show n = 6049 by omega]; exact sol_small_dvd 23 (by norm_num)
      · rw [show n = 6169 by omega]; exact sol_small_dvd 31 (by norm_num)
      · rw [show n = 6241 by omega]; exact sol_small_dvd 79 (by norm_num)
      · rw [show n = 6409 by omega]; exact sol_small_dvd 13 (by norm_num)
    · rcases hr_mem with hr | hr | hr | hr | hr | hr
      · rw [show n = 6721 by omega]; exact sol_small_dvd 11 (by norm_num)
      · rw [show n = 6841 by omega]; exact sol_witness 1711 3901660 1574784107540 (by norm_num)
      · rw [show n = 6889 by omega]; exact sol_small_dvd 83 (by norm_num)
      · rw [show n = 7009 by omega]; exact sol_small_dvd 43 (by norm_num)
      · rw [show n = 7081 by omega]; exact sol_small_dvd 73 (by norm_num)
      · rw [show n = 7249 by omega]; exact sol_small_dvd 11 (by norm_num)
    · rcases hr_mem with hr | hr | hr | hr | hr | hr
      · rw [show n = 7561 by omega]; exact sol_witness 1895 754210 5702581810 (by norm_num)
      · rw [show n = 7681 by omega]; exact sol_witness 1921 4918406 4268945242918 (by norm_num)
      · rw [show n = 7729 by omega]; exact sol_small_dvd 59 (by norm_num)
      · rw [show n = 7849 by omega]; exact sol_small_dvd 47 (by norm_num)
      · rw [show n = 7921 by omega]; exact sol_small_dvd 89 (by norm_num)
      · rw [show n = 8089 by omega]; exact sol_witness 2023 5454688 5250633576608 (by norm_num)
    · rcases hr_mem with hr | hr | hr | hr | hr | hr
      · rw [show n = 8401 by omega]; exact sol_small_dvd 31 (by norm_num)
      · rw [show n = 8521 by omega]; exact sol_witness 2132 2595255 3626723528220 (by norm_num)
      · rw [show n = 8569 by omega]; exact sol_small_dvd 11 (by norm_num)
      · rw [show n = 8689 by omega]; exact sol_witness 2173 6293746 2898377026682 (by norm_num)
      · rw [show n = 8761 by omega]; exact sol_witness 2193 1746660 86714100140 (by norm_num)
      · rw [show n = 8929 by omega]; exact sol_witness 2233 6646156 12046735965572 (by norm_num)
    · rcases hr_mem with hr | hr | hr | hr | hr | hr
      · rw [show n = 9241 by omega]; exact sol_witness 2312 3052180 958976642920 (by norm_num)
      · rw [show n = 9361 by omega]; exact sol_small_dvd 11 (by norm_num)
      · rw [show n = 9409 by omega]; exact sol_small_dvd 97 (by norm_num)
      · rw [show n = 9529 by omega]; exact sol_small_dvd 13 (by norm_num)
      · rw [show n = 9601 by omega]; exact sol_witness 2405 1216930 898749610 (by norm_num)
      · rw [show n = 9769 by omega]; exact sol_witness 2444 3410784 1566037598112 (by norm_num)
  · exact sol_mordell840 hn2 hmod

/-- Verification of the Erdős–Straus conjecture up to `10,000`:
1. Every integer `2 ≤ n ≤ 10000` admits a positive unit-fraction decomposition
   `4 / n = 1 / x + 1 / y + 1 / z`.
2. Every integer `3 ≤ n ≤ 10000` admits a decomposition with strictly increasing denominators
   `1 ≤ x < y < z`. -/
theorem erdosStraus_le_10000 :
    (∀ n : ℕ, 2 ≤ n → n ≤ 10000 → ErdosStrausSol n) ∧
    (∀ n : ℕ, 3 ≤ n → n ≤ 10000 → ErdosStrausDistinctSol n) :=
  ⟨sol_le_10000, fun n hn3 hn10000 => sol_to_distinct hn3 (sol_le_10000 n (by omega) hn10000)⟩
