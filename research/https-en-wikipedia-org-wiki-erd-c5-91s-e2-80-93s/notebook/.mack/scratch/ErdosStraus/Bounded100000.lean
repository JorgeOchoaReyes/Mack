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

private def getCert (q r : ℕ) : ℕ × ℕ × ℕ :=
  if Nat.ble q 59 then
    if Nat.ble q 29 then
      if Nat.ble q 14 then
        if Nat.ble q 7 then
          if Nat.ble q 3 then
            if Nat.ble q 1 then
              if Nat.ble q 0 then
                if Nat.beq r 1 then (0, 0, 0)
                else if Nat.beq r 121 then (0, 11, 0)
                else if Nat.beq r 169 then (0, 13, 0)
                else if Nat.beq r 289 then (0, 17, 0)
                else if Nat.beq r 361 then (0, 19, 0)
                else (0, 23, 0)
              else
                if Nat.beq r 1 then (0, 29, 0)
                else if Nat.beq r 121 then (0, 31, 0)
                else if Nat.beq r 169 then (260, 10090, 52468)
                else if Nat.beq r 289 then (286, 24838, 161447)
                else if Nat.beq r 361 then (312, 9608, 46839)
                else (0, 37, 0)
            else
              if Nat.ble q 2 then
                if Nat.beq r 1 then (0, 41, 0)
                else if Nat.beq r 121 then (462, 25214, 59433)
                else if Nat.beq r 169 then (0, 43, 0)
                else if Nat.beq r 289 then (0, 11, 0)
                else if Nat.beq r 361 then (0, 13, 0)
                else (0, 47, 0)
              else
                if Nat.beq r 1 then (638, 55462, 804199)
                else if Nat.beq r 121 then (0, 19, 0)
                else if Nat.beq r 169 then (684, 48402, 204364)
                else if Nat.beq r 289 then (0, 53, 0)
                else if Nat.beq r 361 then (0, 43, 0)
                else (780, 36588, 396370)
          else
            if Nat.ble q 5 then
              if Nat.ble q 4 then
                if Nat.beq r 1 then (850, 84025, 571370)
                else if Nat.beq r 121 then (0, 59, 0)
                else if Nat.beq r 169 then (930, 17645, 656394)
                else if Nat.beq r 289 then (0, 41, 0)
                else if Nat.beq r 361 then (0, 61, 0)
                else (996, 46668, 322787)
              else
                if Nat.beq r 1 then (1056, 369688, 403296)
                else if Nat.beq r 121 then (0, 29, 0)
                else if Nat.beq r 169 then (0, 17, 0)
                else if Nat.beq r 289 then (0, 67, 0)
                else if Nat.beq r 361 then (1144, 474344, 1304446)
                else (1190, 331030, 401965)
            else
              if Nat.ble q 6 then
                if Nat.beq r 1 then (0, 71, 0)
                else if Nat.beq r 121 then (0, 13, 0)
                else if Nat.beq r 169 then (1326, 88553, 406302)
                else if Nat.beq r 289 then (0, 73, 0)
                else if Nat.beq r 361 then (0, 11, 0)
                else (1413, 100242, 1748666)
              else
                if Nat.beq r 1 then (1480, 235240, 4351940)
                else if Nat.beq r 121 then (0, 17, 0)
                else if Nat.beq r 169 then (0, 23, 0)
                else if Nat.beq r 289 then (0, 31, 0)
                else if Nat.beq r 361 then (0, 79, 0)
                else (0, 13, 0)
        else
          if Nat.ble q 11 then
            if Nat.ble q 9 then
              if Nat.ble q 8 then
                if Nat.beq r 1 then (0, 11, 0)
                else if Nat.beq r 121 then (1716, 978263, 1067196)
                else if Nat.beq r 169 then (0, 83, 0)
                else if Nat.beq r 289 then (0, 43, 0)
                else if Nat.beq r 361 then (0, 73, 0)
                else (0, 11, 0)
              else
                if Nat.beq r 1 then (1914, 219269, 499026)
                else if Nat.beq r 121 then (1924, 1136788, 7389122)
                else if Nat.beq r 169 then (0, 59, 0)
                else if Nat.beq r 289 then (0, 47, 0)
                else if Nat.beq r 361 then (0, 89, 0)
                else (2046, 266937, 501518)
            else
              if Nat.ble q 10 then
                if Nat.beq r 1 then (0, 31, 0)
                else if Nat.beq r 121 then (2200, 68168, 4686550)
                else if Nat.beq r 169 then (0, 11, 0)
                else if Nat.beq r 289 then (2184, 729876, 903656)
                else if Nat.beq r 361 then (2214, 359201, 473094)
                else (2256, 419663, 428592)
              else
                if Nat.beq r 1 then (2325, 462050, 1718826)
                else if Nat.beq r 121 then (0, 11, 0)
                else if Nat.beq r 169 then (0, 97, 0)
                else if Nat.beq r 289 then (0, 13, 0)
                else if Nat.beq r 361 then (2408, 806484, 9908232)
                else (2460, 586140, 801058)
          else
            if Nat.ble q 13 then
              if Nat.ble q 12 then
                if Nat.beq r 1 then (0, 17, 0)
                else if Nat.beq r 121 then (0, 101, 0)
                else if Nat.beq r 169 then (0, 37, 0)
                else if Nat.beq r 289 then (2640, 155535, 1824944)
                else if Nat.beq r 361 then (0, 53, 0)
                else (0, 103, 0)
              else
                if Nat.beq r 1 then (0, 67, 0)
                else if Nat.beq r 121 then (0, 61, 0)
                else if Nat.beq r 169 then (0, 13, 0)
                else if Nat.beq r 289 then (0, 11, 0)
                else if Nat.beq r 361 then (0, 29, 0)
                else (0, 107, 0)
            else
              if Nat.beq r 1 then (0, 19, 0)
              else if Nat.beq r 121 then (0, 109, 0)
              else if Nat.beq r 169 then (0, 79, 0)
              else if Nat.beq r 289 then (3040, 385568, 2289310)
              else if Nat.beq r 361 then (0, 17, 0)
              else (3080, 1892506, 3440920)
      else
        if Nat.ble q 22 then
          if Nat.ble q 18 then
            if Nat.ble q 16 then
              if Nat.ble q 15 then
                if Nat.beq r 1 then (3172, 655252, 1537322)
                else if Nat.beq r 121 then (3192, 1450194, 2137128)
                else if Nat.beq r 169 then (0, 113, 0)
                else if Nat.beq r 289 then (3234, 1263122, 2977359)
                else if Nat.beq r 361 then (0, 13, 0)
                else (0, 19, 0)
              else
                if Nat.beq r 1 then (3366, 2661318, 7540401)
                else if Nat.beq r 121 then (0, 71, 0)
                else if Nat.beq r 169 then (0, 31, 0)
                else if Nat.beq r 289 then (3450, 1029675, 1894602)
                else if Nat.beq r 361 then (0, 37, 0)
                else (0, 61, 0)
            else
              if Nat.ble q 17 then
                if Nat.beq r 1 then (3575, 4084366, 7854550)
                else if Nat.beq r 121 then (3614, 1123278, 6005217)
                else if Nat.beq r 169 then (3640, 577960, 2629718)
                else if Nat.beq r 289 then (0, 17, 0)
                else if Nat.beq r 361 then (0, 11, 0)
                else (0, 59, 0)
              else
                if Nat.beq r 1 then (3784, 5201624, 14304466)
                else if Nat.beq r 121 then (3822, 2240427, 2773862)
                else if Nat.beq r 169 then (3852, 550404, 4907769)
                else if Nat.beq r 289 then (0, 19, 0)
                else if Nat.beq r 361 then (0, 113, 0)
                else (3960, 344278, 5633640)
          else
            if Nat.ble q 20 then
              if Nat.ble q 19 then
                if Nat.beq r 1 then (0, 11, 0)
                else if Nat.beq r 121 then (0, 13, 0)
                else if Nat.beq r 169 then (0, 127, 0)
                else if Nat.beq r 289 then (4080, 1299920, 3314796)
                else if Nat.beq r 361 then (0, 19, 0)
                else (0, 11, 0)
              else
                if Nat.beq r 1 then (0, 53, 0)
                else if Nat.beq r 121 then (4248, 1218312, 5990034)
                else if Nat.beq r 169 then (0, 71, 0)
                else if Nat.beq r 289 then (0, 23, 0)
                else if Nat.beq r 361 then (0, 131, 0)
                else (0, 13, 0)
            else
              if Nat.ble q 21 then
                if Nat.beq r 1 then (0, 13, 0)
                else if Nat.beq r 121 then (4454, 1811622, 6980073)
                else if Nat.beq r 169 then (0, 11, 0)
                else if Nat.beq r 289 then (4488, 6705446, 7315032)
                else if Nat.beq r 361 then (0, 47, 0)
                else (4550, 3179575, 16533790)
              else
                if Nat.beq r 1 then (4648, 1034936, 3067846)
                else if Nat.beq r 121 then (0, 11, 0)
                else if Nat.beq r 169 then (0, 17, 0)
                else if Nat.beq r 289 then (0, 137, 0)
                else if Nat.beq r 361 then (0, 83, 0)
                else (4784, 874414, 3953872)
        else
          if Nat.ble q 26 then
            if Nat.ble q 24 then
              if Nat.ble q 23 then
                if Nat.beq r 1 then (0, 139, 0)
                else if Nat.beq r 121 then (4902, 738758, 2507889)
                else if Nat.beq r 169 then (4884, 2163279, 31728092)
                else if Nat.beq r 289 then (4920, 2353080, 3215876)
                else if Nat.beq r 361 then (4956, 1161179, 1653204)
                else (0, 23, 0)
              else
                if Nat.beq r 1 then (5088, 645152, 3205599)
                else if Nat.beq r 121 then (0, 17, 0)
                else if Nat.beq r 169 then (0, 29, 0)
                else if Nat.beq r 289 then (0, 11, 0)
                else if Nat.beq r 361 then (5180, 574588, 7592770)
                else (0, 17, 0)
            else
              if Nat.ble q 25 then
                if Nat.beq r 1 then (5270, 1785085, 6510310)
                else if Nat.beq r 121 then (5320, 802598, 5913880)
                else if Nat.beq r 169 then (5320, 1481830, 3217688)
                else if Nat.beq r 289 then (0, 61, 0)
                else if Nat.beq r 361 then (0, 41, 0)
                else (5418, 904218, 8331723)
              else
                if Nat.beq r 1 then (5474, 3014058, 7797237)
                else if Nat.beq r 121 then (5508, 2240022, 7115364)
                else if Nat.beq r 169 then (0, 13, 0)
                else if Nat.beq r 289 then (5580, 796644, 3429995)
                else if Nat.beq r 361 then (0, 149, 0)
                else (5610, 1901365, 25098018)
          else
            if Nat.ble q 28 then
              if Nat.ble q 27 then
                if Nat.beq r 1 then (0, 37, 0)
                else if Nat.beq r 121 then (0, 151, 0)
                else if Nat.beq r 169 then (0, 73, 0)
                else if Nat.beq r 289 then (0, 103, 0)
                else if Nat.beq r 361 then (5764, 12073484, 33202081)
                else (5856, 742688, 4247247)
              else
                if Nat.beq r 1 then (0, 43, 0)
                else if Nat.beq r 121 then (0, 47, 0)
                else if Nat.beq r 169 then (5940, 3198015, 5211580)
                else if Nat.beq r 289 then (0, 29, 0)
                else if Nat.beq r 361 then (0, 11, 0)
                else (6090, 505029, 6974210)
            else
              if Nat.beq r 1 then (0, 17, 0)
              else if Nat.beq r 121 then (6148, 2594986, 2839796)
              else if Nat.beq r 169 then (0, 19, 0)
              else if Nat.beq r 289 then (0, 157, 0)
              else if Nat.beq r 361 then (0, 59, 0)
              else (6240, 3982240, 4853355)
    else
      if Nat.ble q 44 then
        if Nat.ble q 37 then
          if Nat.ble q 33 then
            if Nat.ble q 31 then
              if Nat.ble q 30 then
                if Nat.beq r 1 then (0, 11, 0)
                else if Nat.beq r 121 then (6372, 1493939, 2734668)
                else if Nat.beq r 169 then (0, 23, 0)
                else if Nat.beq r 289 then (0, 71, 0)
                else if Nat.beq r 361 then (6444, 920196, 4575419)
                else (0, 11, 0)
              else
                if Nat.beq r 1 then (6552, 1640583, 2708264)
                else if Nat.beq r 121 then (6552, 6592572, 8162232)
                else if Nat.beq r 169 then (6566, 5268009, 7705446)
                else if Nat.beq r 289 then (0, 113, 0)
                else if Nat.beq r 361 then (0, 17, 0)
                else (0, 163, 0)
            else
              if Nat.ble q 32 then
                if Nat.beq r 1 then (6762, 1854789, 2634338)
                else if Nat.beq r 121 then (0, 13, 0)
                else if Nat.beq r 169 then (0, 11, 0)
                else if Nat.beq r 289 then (0, 101, 0)
                else if Nat.beq r 361 then (6864, 1062399, 4794416)
                else (6873, 4330622, 4769166)
              else
                if Nat.beq r 1 then (0, 19, 0)
                else if Nat.beq r 121 then (0, 11, 0)
                else if Nat.beq r 169 then (0, 167, 0)
                else if Nat.beq r 289 then (0, 37, 0)
                else if Nat.beq r 361 then (7052, 2302642, 4829932)
                else (0, 13, 0)
          else
            if Nat.ble q 35 then
              if Nat.ble q 34 then
                if Nat.beq r 1 then (0, 13, 0)
                else if Nat.beq r 121 then (0, 23, 0)
                else if Nat.beq r 169 then (7192, 6665128, 25827371)
                else if Nat.beq r 289 then (0, 17, 0)
                else if Nat.beq r 361 then (7250, 4193545, 7230250)
                else (0, 19, 0)
              else
                if Nat.beq r 1 then (7398, 1587654, 4027937)
                else if Nat.beq r 121 then (0, 53, 0)
                else if Nat.beq r 169 then (7400, 11827600, 17504848)
                else if Nat.beq r 289 then (0, 11, 0)
                else if Nat.beq r 361 then (7446, 13035318, 36933401)
                else (0, 173, 0)
            else
              if Nat.ble q 36 then
                if Nat.beq r 1 then (7584, 2903136, 14334234)
                else if Nat.beq r 121 then (0, 97, 0)
                else if Nat.beq r 169 then (0, 47, 0)
                else if Nat.beq r 289 then (7656, 3541364, 8059656)
                else if Nat.beq r 361 then (0, 71, 0)
                else (0, 29, 0)
              else
                if Nat.beq r 1 then (7790, 5905390, 6371605)
                else if Nat.beq r 121 then (0, 41, 0)
                else if Nat.beq r 169 then (7860, 1874940, 4093619)
                else if Nat.beq r 289 then (0, 13, 0)
                else if Nat.beq r 361 then (0, 23, 0)
                else (0, 73, 0)
        else
          if Nat.ble q 41 then
            if Nat.ble q 39 then
              if Nat.ble q 38 then
                if Nat.beq r 1 then (0, 137, 0)
                else if Nat.beq r 121 then (0, 179, 0)
                else if Nat.beq r 169 then (8036, 6289444, 18419086)
                else if Nat.beq r 289 then (0, 31, 0)
                else if Nat.beq r 361 then (0, 19, 0)
                else (0, 37, 0)
              else
                if Nat.beq r 1 then (0, 181, 0)
                else if Nat.beq r 121 then (0, 131, 0)
                else if Nat.beq r 169 then (0, 13, 0)
                else if Nat.beq r 289 then (8360, 727078, 25117240)
                else if Nat.beq r 361 then (0, 11, 0)
                else (8352, 3195744, 8688429)
            else
              if Nat.ble q 40 then
                if Nat.beq r 1 then (8415, 6652998, 17136510)
                else if Nat.beq r 121 then (8470, 1854655, 57123374)
                else if Nat.beq r 169 then (8448, 23773376, 25934592)
                else if Nat.beq r 289 then (8520, 2406119, 4066680)
                else if Nat.beq r 361 then (8514, 3362139, 32127106)
                else (8586, 1808837, 5528898)
              else
                if Nat.beq r 1 then (0, 11, 0)
                else if Nat.beq r 121 then (0, 17, 0)
                else if Nat.beq r 169 then (0, 53, 0)
                else if Nat.beq r 289 then (8764, 972412, 21740354)
                else if Nat.beq r 361 then (0, 13, 0)
                else (0, 11, 0)
          else
            if Nat.ble q 43 then
              if Nat.ble q 42 then
                if Nat.beq r 1 then (8832, 12983408, 13547904)
                else if Nat.beq r 121 then (8904, 1982456, 5628759)
                else if Nat.beq r 169 then (8910, 2871369, 3899390)
                else if Nat.beq r 289 then (8937, 1920726, 23546678)
                else if Nat.beq r 361 then (0, 29, 0)
                else (9006, 2041113, 5657822)
              else
                if Nat.beq r 1 then (0, 41, 0)
                else if Nat.beq r 121 then (9108, 3334172, 3587859)
                else if Nat.beq r 169 then (0, 11, 0)
                else if Nat.beq r 289 then (0, 23, 0)
                else if Nat.beq r 361 then (0, 191, 0)
                else (0, 67, 0)
            else
              if Nat.beq r 1 then (0, 23, 0)
              else if Nat.beq r 121 then (0, 11, 0)
              else if Nat.beq r 169 then (0, 107, 0)
              else if Nat.beq r 289 then (0, 193, 0)
              else if Nat.beq r 361 then (9360, 4366557, 8957040)
              else (9384, 14658199, 15295512)
      else
        if Nat.ble q 52 then
          if Nat.ble q 48 then
            if Nat.ble q 46 then
              if Nat.ble q 45 then
                if Nat.beq r 1 then (0, 103, 0)
                else if Nat.beq r 121 then (0, 13, 0)
                else if Nat.beq r 169 then (0, 43, 0)
                else if Nat.beq r 289 then (0, 41, 0)
                else if Nat.beq r 361 then (0, 31, 0)
                else (9660, 1341515, 10578804)
              else
                if Nat.beq r 1 then (0, 17, 0)
                else if Nat.beq r 121 then (0, 83, 0)
                else if Nat.beq r 169 then (0, 197, 0)
                else if Nat.beq r 289 then (0, 11, 0)
                else if Nat.beq r 361 then (0, 43, 0)
                else (0, 13, 0)
            else
              if Nat.ble q 47 then
                if Nat.beq r 1 then (0, 13, 0)
                else if Nat.beq r 121 then (0, 199, 0)
                else if Nat.beq r 169 then (0, 31, 0)
                else if Nat.beq r 289 then (9996, 2704292, 5846043)
                else if Nat.beq r 361 then (9990, 5378535, 8844702)
                else (10120, 880198, 36808280)
              else
                if Nat.beq r 1 then (0, 61, 0)
                else if Nat.beq r 121 then (0, 37, 0)
                else if Nat.beq r 169 then (0, 19, 0)
                else if Nat.beq r 289 then (10164, 12507572, 29482134)
                else if Nat.beq r 361 then (0, 17, 0)
                else (10248, 3431316, 19934312)
          else
            if Nat.ble q 50 then
              if Nat.ble q 49 then
                if Nat.beq r 1 then (10332, 3375202, 10372572)
                else if Nat.beq r 121 then (10350, 6192150, 8545167)
                else if Nat.beq r 169 then (0, 37, 0)
                else if Nat.beq r 289 then (0, 181, 0)
                else if Nat.beq r 361 then (10434, 3072554, 5854461)
                else (0, 47, 0)
              else
                if Nat.beq r 1 then (0, 97, 0)
                else if Nat.beq r 121 then (0, 73, 0)
                else if Nat.beq r 169 then (10556, 15349516, 17120614)
                else if Nat.beq r 289 then (0, 13, 0)
                else if Nat.beq r 361 then (0, 11, 0)
                else (0, 71, 0)
            else
              if Nat.ble q 51 then
                if Nat.beq r 1 then (10716, 28189378, 68374236)
                else if Nat.beq r 121 then (10780, 4210178, 9451420)
                else if Nat.beq r 169 then (0, 41, 0)
                else if Nat.beq r 289 then (0, 17, 0)
                else if Nat.beq r 361 then (10854, 3499281, 5788934)
                else (0, 31, 0)
              else
                if Nat.beq r 1 then (0, 11, 0)
                else if Nat.beq r 121 then (11004, 3679284, 5737931)
                else if Nat.beq r 169 then (0, 13, 0)
                else if Nat.beq r 289 then (11070, 1802729, 11871630)
                else if Nat.beq r 361 then (11040, 5064715, 21139680)
                else (0, 11, 0)
        else
          if Nat.ble q 56 then
            if Nat.ble q 54 then
              if Nat.ble q 53 then
                if Nat.beq r 1 then (0, 211, 0)
                else if Nat.beq r 121 then (11214, 3973049, 5624766)
                else if Nat.beq r 169 then (0, 23, 0)
                else if Nat.beq r 289 then (11286, 1702742, 13308273)
                else if Nat.beq r 361 then (0, 37, 0)
                else (0, 19, 0)
              else
                if Nat.beq r 1 then (11408, 2086606, 22499056)
                else if Nat.beq r 121 then (11424, 4366176, 5412239)
                else if Nat.beq r 169 then (0, 11, 0)
                else if Nat.beq r 289 then (0, 191, 0)
                else if Nat.beq r 361 then (0, 13, 0)
                else (0, 109, 0)
            else
              if Nat.ble q 55 then
                if Nat.beq r 1 then (0, 47, 0)
                else if Nat.beq r 121 then (0, 11, 0)
                else if Nat.beq r 169 then (0, 89, 0)
                else if Nat.beq r 289 then (11704, 1766582, 28637224)
                else if Nat.beq r 361 then (0, 101, 0)
                else (0, 83, 0)
              else
                if Nat.beq r 1 then (11800, 5550838, 9408200)
                else if Nat.beq r 121 then (11832, 4810422, 10941352)
                else if Nat.beq r 169 then (0, 17, 0)
                else if Nat.beq r 289 then (0, 19, 0)
                else if Nat.beq r 361 then (0, 107, 0)
                else (11970, 2140605, 12653354)
          else
            if Nat.ble q 58 then
              if Nat.ble q 57 then
                if Nat.beq r 1 then (12036, 2824979, 9767724)
                else if Nat.beq r 121 then (0, 23, 0)
                else if Nat.beq r 169 then (12032, 12300544, 18066424)
                else if Nat.beq r 289 then (0, 11, 0)
                else if Nat.beq r 361 then (0, 19, 0)
                else (12180, 2033178, 28077220)
              else
                if Nat.beq r 1 then (0, 83, 0)
                else if Nat.beq r 121 then (0, 13, 0)
                else if Nat.beq r 169 then (12306, 2053338, 14324477)
                else if Nat.beq r 289 then (12300, 4018738, 14702700)
                else if Nat.beq r 361 then (12285, 13251870, 44663710)
                else (0, 17, 0)
            else
              if Nat.beq r 1 then (0, 29, 0)
              else if Nat.beq r 121 then (12460, 6955340, 8843218)
              else if Nat.beq r 169 then (0, 223, 0)
              else if Nat.beq r 289 then (0, 79, 0)
              else if Nat.beq r 361 then (12540, 2995260, 20866978)
              else (0, 13, 0)
  else
    if Nat.ble q 89 then
      if Nat.ble q 74 then
        if Nat.ble q 67 then
          if Nat.ble q 63 then
            if Nat.ble q 61 then
              if Nat.ble q 60 then
                if Nat.beq r 1 then (0, 13, 0)
                else if Nat.beq r 121 then (0, 19, 0)
                else if Nat.beq r 169 then (0, 61, 0)
                else if Nat.beq r 289 then (0, 173, 0)
                else if Nat.beq r 361 then (0, 23, 0)
                else (12740, 29946252, 69518085)
              else
                if Nat.beq r 1 then (12852, 4304244, 47039238)
                else if Nat.beq r 121 then (12888, 3697992, 55161714)
                else if Nat.beq r 169 then (0, 101, 0)
                else if Nat.beq r 289 then (0, 227, 0)
                else if Nat.beq r 361 then (0, 11, 0)
                else (12950, 36238300, 53632684)
            else
              if Nat.ble q 62 then
                if Nat.beq r 1 then (13050, 7551745, 23436450)
                else if Nat.beq r 121 then (13068, 15503697, 25265284)
                else if Nat.beq r 169 then (13104, 6583374, 10867792)
                else if Nat.beq r 289 then (13140, 4713210, 15291748)
                else if Nat.beq r 361 then (0, 229, 0)
                else (13172, 14046603, 23358396)
              else
                if Nat.beq r 1 then (0, 11, 0)
                else if Nat.beq r 121 then (0, 29, 0)
                else if Nat.beq r 169 then (13300, 9290575, 20173820)
                else if Nat.beq r 289 then (0, 13, 0)
                else if Nat.beq r 361 then (13386, 3676389, 10336514)
                else (0, 11, 0)
          else
            if Nat.ble q 65 then
              if Nat.ble q 64 then
                if Nat.beq r 1 then (0, 37, 0)
                else if Nat.beq r 121 then (13490, 15356085, 22953306)
                else if Nat.beq r 169 then (0, 199, 0)
                else if Nat.beq r 289 then (13536, 15241818, 15566112)
                else if Nat.beq r 361 then (13570, 4979132, 63862780)
                else (0, 233, 0)
              else
                if Nat.beq r 1 then (13680, 7862544, 31122570)
                else if Nat.beq r 121 then (13728, 5253216, 15650206)
                else if Nat.beq r 169 then (0, 11, 0)
                else if Nat.beq r 289 then (0, 131, 0)
                else if Nat.beq r 361 then (0, 17, 0)
                else (0, 29, 0)
            else
              if Nat.ble q 66 then
                if Nat.beq r 1 then (13875, 24615804, 27720500)
                else if Nat.beq r 121 then (0, 11, 0)
                else if Nat.beq r 169 then (13944, 9231094, 9342312)
                else if Nat.beq r 289 then (0, 23, 0)
                else if Nat.beq r 361 then (0, 41, 0)
                else (0, 97, 0)
              else
                if Nat.beq r 1 then (0, 23, 0)
                else if Nat.beq r 121 then (14136, 6429714, 41962344)
                else if Nat.beq r 169 then (0, 19, 0)
                else if Nat.beq r 289 then (14168, 9503592, 42935871)
                else if Nat.beq r 361 then (0, 13, 0)
                else (14280, 3181304, 14486295)
        else
          if Nat.ble q 71 then
            if Nat.ble q 69 then
              if Nat.ble q 68 then
                if Nat.beq r 1 then (0, 239, 0)
                else if Nat.beq r 121 then (14322, 24842594, 58557543)
                else if Nat.beq r 169 then (0, 59, 0)
                else if Nat.beq r 289 then (0, 11, 0)
                else if Nat.beq r 361 then (0, 47, 0)
                else (14448, 6456688, 59493768)
              else
                if Nat.beq r 1 then (0, 149, 0)
                else if Nat.beq r 121 then (0, 241, 0)
                else if Nat.beq r 169 then (14560, 9300640, 42317912)
                else if Nat.beq r 289 then (0, 31, 0)
                else if Nat.beq r 361 then (14616, 9797928, 15221781)
                else (0, 23, 0)
            else
              if Nat.ble q 70 then
                if Nat.beq r 1 then (0, 127, 0)
                else if Nat.beq r 121 then (14742, 33408207, 41362542)
                else if Nat.beq r 169 then (0, 109, 0)
                else if Nat.beq r 289 then (0, 37, 0)
                else if Nat.beq r 361 then (0, 67, 0)
                else (0, 79, 0)
              else
                if Nat.beq r 1 then (0, 19, 0)
                else if Nat.beq r 121 then (0, 13, 0)
                else if Nat.beq r 169 then (14994, 5861282, 64055439)
                else if Nat.beq r 289 then (15060, 3595740, 15042179)
                else if Nat.beq r 361 then (0, 29, 0)
                else (15050, 54332607, 63177450)
          else
            if Nat.ble q 73 then
              if Nat.ble q 72 then
                if Nat.beq r 1 then (0, 31, 0)
                else if Nat.beq r 121 then (15189, 7393322, 30179298)
                else if Nat.beq r 169 then (15190, 14859005, 18801190)
                else if Nat.beq r 289 then (0, 67, 0)
                else if Nat.beq r 361 then (0, 11, 0)
                else (0, 13, 0)
              else
                if Nat.beq r 1 then (0, 13, 0)
                else if Nat.beq r 121 then (15438, 3809342, 15298809)
                else if Nat.beq r 169 then (0, 17, 0)
                else if Nat.beq r 289 then (15498, 2587578, 68201163)
                else if Nat.beq r 361 then (15486, 5489609, 10732494)
                else (0, 127, 0)
            else
              if Nat.beq r 1 then (0, 11, 0)
              else if Nat.beq r 121 then (0, 61, 0)
              else if Nat.beq r 169 then (0, 157, 0)
              else if Nat.beq r 289 then (0, 197, 0)
              else if Nat.beq r 361 then (0, 103, 0)
              else (0, 11, 0)
      else
        if Nat.ble q 82 then
          if Nat.ble q 78 then
            if Nat.ble q 76 then
              if Nat.ble q 75 then
                if Nat.beq r 1 then (0, 251, 0)
                else if Nat.beq r 121 then (0, 17, 0)
                else if Nat.beq r 169 then (0, 181, 0)
                else if Nat.beq r 289 then (0, 19, 0)
                else if Nat.beq r 361 then (15906, 4181826, 45810003)
                else (0, 17, 0)
              else
                if Nat.beq r 1 then (15990, 13087405, 24897990)
                else if Nat.beq r 121 then (0, 167, 0)
                else if Nat.beq r 169 then (0, 11, 0)
                else if Nat.beq r 289 then (0, 13, 0)
                else if Nat.beq r 361 then (0, 19, 0)
                else (0, 59, 0)
            else
              if Nat.ble q 77 then
                if Nat.beq r 1 then (0, 71, 0)
                else if Nat.beq r 121 then (0, 11, 0)
                else if Nat.beq r 169 then (16250, 8430370, 40530625)
                else if Nat.beq r 289 then (16281, 8705846, 31574934)
                else if Nat.beq r 361 then (0, 193, 0)
                else (0, 61, 0)
              else
                if Nat.beq r 1 then (16470, 3538134, 19983905)
                else if Nat.beq r 121 then (0, 41, 0)
                else if Nat.beq r 169 then (0, 13, 0)
                else if Nat.beq r 289 then (16500, 8686788, 16452250)
                else if Nat.beq r 361 then (16536, 6851624, 10475079)
                else (0, 257, 0)
          else
            if Nat.ble q 80 then
              if Nat.ble q 79 then
                if Nat.beq r 1 then (16629, 9157818, 31986002)
                else if Nat.beq r 121 then (0, 19, 0)
                else if Nat.beq r 169 then (16646, 27010774, 79102981)
                else if Nat.beq r 289 then (0, 11, 0)
                else if Nat.beq r 361 then (16728, 9074056, 16413366)
                else (16762, 7759124, 77323684)
              else
                if Nat.beq r 1 then (0, 17, 0)
                else if Nat.beq r 121 then (0, 23, 0)
                else if Nat.beq r 169 then (16926, 4176878, 18391737)
                else if Nat.beq r 289 then (16905, 15522470, 19841766)
                else if Nat.beq r 361 then (0, 13, 0)
                else (0, 89, 0)
            else
              if Nat.ble q 81 then
                if Nat.beq r 1 then (17040, 16329840, 24154555)
                else if Nat.beq r 121 then (17160, 2658279, 29990840)
                else if Nat.beq r 169 then (17136, 4297167, 18552848)
                else if Nat.beq r 289 then (17094, 42090664, 60676152)
                else if Nat.beq r 361 then (0, 73, 0)
                else (0, 191, 0)
              else
                if Nat.beq r 1 then (17286, 8885649, 9230054)
                else if Nat.beq r 121 then (17290, 8970130, 45885665)
                else if Nat.beq r 169 then (0, 29, 0)
                else if Nat.beq r 289 then (0, 263, 0)
                else if Nat.beq r 361 then (0, 17, 0)
                else (0, 31, 0)
        else
          if Nat.ble q 86 then
            if Nat.ble q 84 then
              if Nat.ble q 83 then
                if Nat.beq r 1 then (0, 113, 0)
                else if Nat.beq r 121 then (0, 211, 0)
                else if Nat.beq r 169 then (0, 47, 0)
                else if Nat.beq r 289 then (17577, 4340558, 79390206)
                else if Nat.beq r 361 then (0, 11, 0)
                else (17664, 3231454, 53951232)
              else
                if Nat.beq r 1 then (0, 41, 0)
                else if Nat.beq r 121 then (0, 13, 0)
                else if Nat.beq r 169 then (17708, 16126212, 49439571)
                else if Nat.beq r 289 then (17760, 11335840, 15728478)
                else if Nat.beq r 361 then (17738, 62552322, 115530309)
                else (17820, 11516418, 15639580)
            else
              if Nat.ble q 85 then
                if Nat.beq r 1 then (0, 11, 0)
                else if Nat.beq r 121 then (0, 37, 0)
                else if Nat.beq r 169 then (17919, 14170662, 77723934)
                else if Nat.beq r 289 then (0, 17, 0)
                else if Nat.beq r 361 then (18018, 5525597, 16792074)
                else (0, 11, 0)
              else
                if Nat.beq r 1 then (0, 13, 0)
                else if Nat.beq r 121 then (0, 269, 0)
                else if Nat.beq r 169 then (0, 19, 0)
                else if Nat.beq r 289 then (0, 29, 0)
                else if Nat.beq r 361 then (0, 79, 0)
                else (0, 53, 0)
          else
            if Nat.ble q 88 then
              if Nat.ble q 87 then
                if Nat.beq r 1 then (0, 107, 0)
                else if Nat.beq r 121 then (0, 71, 0)
                else if Nat.beq r 169 then (0, 11, 0)
                else if Nat.beq r 289 then (18370, 16141180, 49010492)
                else if Nat.beq r 361 then (0, 271, 0)
                else (18480, 5888720, 17003679)
              else
                if Nat.beq r 1 then (0, 29, 0)
                else if Nat.beq r 121 then (0, 11, 0)
                else if Nat.beq r 169 then (0, 43, 0)
                else if Nat.beq r 289 then (18630, 6010929, 17068070)
                else if Nat.beq r 361 then (0, 59, 0)
                else (18720, 3350205, 92912352)
            else
              if Nat.beq r 1 then (18720, 17494074, 35885280)
              else if Nat.beq r 121 then (0, 103, 0)
              else if Nat.beq r 169 then (18768, 15285516, 27573872)
              else if Nat.beq r 289 then (0, 13, 0)
              else if Nat.beq r 361 then (0, 43, 0)
              else (18864, 10841616, 39451436)
    else
      if Nat.ble q 104 then
        if Nat.ble q 97 then
          if Nat.ble q 93 then
            if Nat.ble q 91 then
              if Nat.ble q 90 then
                if Nat.beq r 1 then (0, 19, 0)
                else if Nat.beq r 121 then (18960, 18173040, 35891754)
                else if Nat.beq r 169 then (0, 17, 0)
                else if Nat.beq r 289 then (0, 11, 0)
                else if Nat.beq r 361 then (0, 37, 0)
                else (19040, 85264480, 103535440)
              else
                if Nat.beq r 1 then (19118, 83244249, 108699102)
                else if Nat.beq r 121 then (19152, 52367724, 77173488)
                else if Nat.beq r 169 then (0, 13, 0)
                else if Nat.beq r 289 then (0, 277, 0)
                else if Nat.beq r 361 then (19228, 16051409, 77722612)
                else (0, 19, 0)
            else
              if Nat.ble q 92 then
                if Nat.beq r 1 then (0, 109, 0)
                else if Nat.beq r 121 then (0, 17, 0)
                else if Nat.beq r 169 then (0, 41, 0)
                else if Nat.beq r 289 then (19418, 22650148, 41266708)
                else if Nat.beq r 361 then (19488, 6754767, 17391584)
                else (0, 17, 0)
              else
                if Nat.beq r 1 then (19580, 13905538, 17186620)
                else if Nat.beq r 121 then (19608, 8919474, 80744712)
                else if Nat.beq r 169 then (0, 79, 0)
                else if Nat.beq r 289 then (0, 89, 0)
                else if Nat.beq r 361 then (0, 13, 0)
                else (19710, 10617615, 34448262)
          else
            if Nat.ble q 95 then
              if Nat.ble q 94 then
                if Nat.beq r 1 then (0, 281, 0)
                else if Nat.beq r 121 then (0, 31, 0)
                else if Nat.beq r 169 then (0, 53, 0)
                else if Nat.beq r 289 then (0, 19, 0)
                else if Nat.beq r 361 then (0, 11, 0)
                else (0, 29, 0)
              else
                if Nat.beq r 1 then (19980, 21546270, 35431644)
                else if Nat.beq r 121 then (0, 229, 0)
                else if Nat.beq r 169 then (0, 211, 0)
                else if Nat.beq r 289 then (0, 283, 0)
                else if Nat.beq r 361 then (0, 19, 0)
                else (20100, 43056344, 48197400)
            else
              if Nat.ble q 96 then
                if Nat.beq r 1 then (0, 11, 0)
                else if Nat.beq r 121 then (20240, 9287515, 71069680)
                else if Nat.beq r 169 then (20224, 20687104, 204285152)
                else if Nat.beq r 289 then (20240, 81900148, 148909360)
                else if Nat.beq r 361 then (20358, 4374054, 30537377)
                else (0, 11, 0)
              else
                if Nat.beq r 1 then (0, 17, 0)
                else if Nat.beq r 121 then (0, 13, 0)
                else if Nat.beq r 169 then (20448, 23188316, 23514912)
                else if Nat.beq r 289 then (20520, 7768055, 17662104)
                else if Nat.beq r 361 then (0, 223, 0)
                else (20564, 8692954, 31819492)
        else
          if Nat.ble q 101 then
            if Nat.ble q 99 then
              if Nat.ble q 98 then
                if Nat.beq r 1 then (0, 191, 0)
                else if Nat.beq r 121 then (0, 19, 0)
                else if Nat.beq r 169 then (0, 11, 0)
                else if Nat.beq r 289 then (20678, 24287046, 52291497)
                else if Nat.beq r 361 then (0, 89, 0)
                else (0, 13, 0)
              else
                if Nat.beq r 1 then (0, 13, 0)
                else if Nat.beq r 121 then (0, 11, 0)
                else if Nat.beq r 169 then (0, 23, 0)
                else if Nat.beq r 289 then (20898, 14353228, 81112428)
                else if Nat.beq r 361 then (0, 17, 0)
                else (20960, 13390240, 87706072)
            else
              if Nat.ble q 100 then
                if Nat.beq r 1 then (0, 167, 0)
                else if Nat.beq r 121 then (21060, 27255204, 32807190)
                else if Nat.beq r 169 then (0, 73, 0)
                else if Nat.beq r 289 then (0, 31, 0)
                else if Nat.beq r 361 then (0, 29, 0)
                else (0, 137, 0)
              else
                if Nat.beq r 1 then (0, 37, 0)
                else if Nat.beq r 121 then (21318, 8666022, 17756849)
                else if Nat.beq r 169 then (21280, 23802520, 51685472)
                else if Nat.beq r 289 then (0, 11, 0)
                else if Nat.beq r 361 then (21318, 47797761, 55039846)
                else (21392, 9561328, 228276706)
          else
            if Nat.ble q 103 then
              if Nat.ble q 102 then
                if Nat.beq r 1 then (0, 47, 0)
                else if Nat.beq r 121 then (0, 239, 0)
                else if Nat.beq r 169 then (0, 293, 0)
                else if Nat.beq r 289 then (0, 13, 0)
                else if Nat.beq r 361 then (0, 139, 0)
                else (21630, 9051945, 17759054)
              else
                if Nat.beq r 1 then (0, 31, 0)
                else if Nat.beq r 121 then (0, 23, 0)
                else if Nat.beq r 169 then (21692, 27653791, 170950708)
                else if Nat.beq r 289 then (0, 47, 0)
                else if Nat.beq r 361 then (0, 283, 0)
                else (21780, 31598787, 172357020)
            else
              if Nat.beq r 1 then (0, 199, 0)
              else if Nat.beq r 121 then (21909, 19070858, 35167362)
              else if Nat.beq r 169 then (0, 13, 0)
              else if Nat.beq r 289 then (21924, 66262644, 106756482)
              else if Nat.beq r 361 then (21948, 32632212, 160441709)
              else (0, 179, 0)
      else
        if Nat.ble q 112 then
          if Nat.ble q 108 then
            if Nat.ble q 106 then
              if Nat.ble q 105 then
                if Nat.beq r 1 then (0, 193, 0)
                else if Nat.beq r 121 then (22110, 17487558, 266287815)
                else if Nat.beq r 169 then (0, 19, 0)
                else if Nat.beq r 289 then (0, 107, 0)
                else if Nat.beq r 361 then (0, 11, 0)
                else (22204, 32297356, 75774566)
              else
                if Nat.beq r 1 then (22308, 11753412, 90287574)
                else if Nat.beq r 121 then (0, 163, 0)
                else if Nat.beq r 169 then (22330, 27476372, 51741220)
                else if Nat.beq r 289 then (22344, 71284542, 105050904)
                else if Nat.beq r 361 then (0, 13, 0)
                else (0, 43, 0)
            else
              if Nat.ble q 107 then
                if Nat.beq r 1 then (0, 11, 0)
                else if Nat.beq r 121 then (22512, 60300670, 151201680)
                else if Nat.beq r 169 then (0, 17, 0)
                else if Nat.beq r 289 then (0, 37, 0)
                else if Nat.beq r 361 then (0, 31, 0)
                else (0, 11, 0)
              else
                if Nat.beq r 1 then (0, 257, 0)
                else if Nat.beq r 121 then (22806, 5722983, 98653326)
                else if Nat.beq r 169 then (0, 97, 0)
                else if Nat.beq r 289 then (22792, 14015386, 188570648)
                else if Nat.beq r 361 then (22848, 10838639, 17487552)
                else (22848, 17519808, 86869048)
          else
            if Nat.ble q 110 then
              if Nat.ble q 109 then
                if Nat.beq r 1 then (0, 19, 0)
                else if Nat.beq r 121 then (0, 17, 0)
                else if Nat.beq r 169 then (0, 11, 0)
                else if Nat.beq r 289 then (0, 53, 0)
                else if Nat.beq r 361 then (23058, 11214362, 17373069)
                else (0, 17, 0)
              else
                if Nat.beq r 1 then (23115, 37145202, 1423899410)
                else if Nat.beq r 121 then (0, 11, 0)
                else if Nat.beq r 169 then (23226, 9071762, 21938853)
                else if Nat.beq r 289 then (0, 59, 0)
                else if Nat.beq r 361 then (23226, 18181156, 87937428)
                else (0, 19, 0)
            else
              if Nat.ble q 111 then
                if Nat.beq r 1 then (23349, 24056178, 33753242)
                else if Nat.beq r 121 then (0, 89, 0)
                else if Nat.beq r 169 then (0, 29, 0)
                else if Nat.beq r 289 then (23408, 37318071, 49383312)
                else if Nat.beq r 361 then (23478, 12074529, 17035382)
                else (0, 13, 0)
              else
                if Nat.beq r 1 then (0, 13, 0)
                else if Nat.beq r 121 then (23628, 12434532, 16861979)
                else if Nat.beq r 169 then (0, 307, 0)
                else if Nat.beq r 289 then (0, 11, 0)
                else if Nat.beq r 361 then (23650, 16243852, 103885100)
                else (0, 37, 0)
        else
          if Nat.ble q 116 then
            if Nat.ble q 114 then
              if Nat.ble q 113 then
                if Nat.beq r 1 then (0, 23, 0)
                else if Nat.beq r 121 then (0, 101, 0)
                else if Nat.beq r 169 then (23798, 41648982, 46498521)
                else if Nat.beq r 289 then (0, 19, 0)
                else if Nat.beq r 361 then (0, 151, 0)
                else (0, 31, 0)
              else
                if Nat.beq r 1 then (0, 17, 0)
                else if Nat.beq r 121 then (24048, 13806864, 16012127)
                else if Nat.beq r 169 then (24021, 29354274, 30121706)
                else if Nat.beq r 289 then (0, 139, 0)
                else if Nat.beq r 361 then (0, 19, 0)
                else (24150, 14443350, 15502529)
            else
              if Nat.ble q 115 then
                if Nat.beq r 1 then (24190, 19803205, 56994590)
                else if Nat.beq r 121 then (0, 311, 0)
                else if Nat.beq r 169 then (24200, 117090490, 212891800)
                else if Nat.beq r 289 then (0, 13, 0)
                else if Nat.beq r 361 then (0, 47, 0)
                else (0, 23, 0)
              else
                if Nat.beq r 1 then (24420, 14421268, 32155530)
                else if Nat.beq r 121 then (24444, 12292686, 113561004)
                else if Nat.beq r 169 then (24440, 22938115, 50756680)
                else if Nat.beq r 289 then (24516, 10554732, 22184483)
                else if Nat.beq r 361 then (0, 11, 0)
                else (0, 313, 0)
          else
            if Nat.ble q 118 then
              if Nat.ble q 117 then
                if Nat.beq r 1 then (0, 29, 0)
                else if Nat.beq r 121 then (0, 19, 0)
                else if Nat.beq r 169 then (0, 13, 0)
                else if Nat.beq r 289 then (0, 241, 0)
                else if Nat.beq r 361 then (24780, 5819819, 41429220)
                else (24750, 19564182, 37053375)
              else
                if Nat.beq r 1 then (0, 11, 0)
                else if Nat.beq r 121 then (24840, 26795070, 91301720)
                else if Nat.beq r 169 then (24864, 22240736, 44084316)
                else if Nat.beq r 289 then (24900, 14911350, 99011364)
                else if Nat.beq r 361 then (0, 53, 0)
                else (0, 11, 0)
            else
              if Nat.beq r 1 then (25080, 9496295, 26389704)
              else if Nat.beq r 121 then (0, 0, 0)
              else if Nat.beq r 169 then (0, 0, 0)
              else if Nat.beq r 289 then (0, 0, 0)
              else if Nat.beq r 361 then (0, 0, 0)
              else (0, 0, 0)

private def checkCert (n : ℕ) (c : ℕ × ℕ × ℕ) : Bool :=
  if Nat.beq c.1 0 then
    let d := c.2.1
    Nat.ble 2 d && Nat.ble d 313 && !(Nat.beq d 121) && !(Nat.beq d 169) && !(Nat.beq d 289) &&
      Nat.beq (n % d) 0
  else
    let x := c.1
    let y := c.2.1
    let z := c.2.2
    Nat.ble 1 x && Nat.ble 1 y && Nat.ble 1 z &&
      Nat.beq (4 * x * y * z) (n * (x * y + x * z + y * z))

private def checkEntry (q r : ℕ) : Bool :=
  if Nat.ble (840 * q + r) 1 || Nat.ble 100001 (840 * q + r) then true
  else checkCert (840 * q + r) (getCert q r)

private def checkRow (q : ℕ) : Bool :=
  checkEntry q 1 && checkEntry q 121 && checkEntry q 169 &&
    checkEntry q 289 && checkEntry q 361 && checkEntry q 529

private lemma all_rows_valid : ∀ q < 120, checkRow q = true := by
  decide

private lemma nat_ne_of_beq_false {a b : ℕ} (h : Nat.beq a b = false) : a ≠ b := by
  rintro rfl
  simp at h

private lemma sol_of_checkCert {n : ℕ} (hn : 2 ≤ n) (c : ℕ × ℕ × ℕ)
    (hc : checkCert n c = true) : ErdosStrausSol n := by
  unfold checkCert at hc
  by_cases hx0 : Nat.beq c.1 0 = true
  · rw [hx0] at hc
    simp only [↓reduceIte, Bool.and_eq_true, Bool.not_eq_true', Nat.ble_eq, Nat.beq_eq] at hc
    have hd2 : 2 ≤ c.2.1 := hc.1.1.1.1.1
    have hd313 : c.2.1 ≤ 313 := hc.1.1.1.1.2
    have hd121 : c.2.1 ≠ 121 := nat_ne_of_beq_false hc.1.1.1.2
    have hd169 : c.2.1 ≠ 169 := nat_ne_of_beq_false hc.1.1.2
    have hd289 : c.2.1 ≠ 289 := nat_ne_of_beq_false hc.1.2
    have hmod : n % c.2.1 = 0 := hc.2
    refine dvd_scale (by omega) (Nat.dvd_of_mod_eq_zero hmod) (sol_mordell840 hd2 ?_)
    simp only [Finset.mem_insert, Finset.mem_singleton]
    omega
  · have hx0f : Nat.beq c.1 0 = false := Bool.eq_false_iff.mpr hx0
    rw [hx0f] at hc
    simp only [Bool.false_eq_true, ↓reduceIte, Bool.and_eq_true, Nat.ble_eq, Nat.beq_eq] at hc
    exact sol_of_poly c.1 c.2.1 c.2.2 (by omega) hc.1.1.1 hc.1.1.2 hc.1.2 hc.2

private lemma sol_of_checkEntry {q r : ℕ} (hn2 : 2 ≤ 840 * q + r) (hn100k : 840 * q + r ≤ 100000)
    (h : checkEntry q r = true) : ErdosStrausSol (840 * q + r) := by
  unfold checkEntry at h
  have hb1 : Nat.ble (840 * q + r) 1 = false := Bool.eq_false_iff.mpr (by
    intro h1; rw [Nat.ble_eq] at h1; omega)
  have hb2 : Nat.ble 100001 (840 * q + r) = false := Bool.eq_false_iff.mpr (by
    intro h2; rw [Nat.ble_eq] at h2; omega)
  rw [hb1, hb2] at h
  simp only [Bool.or_self, Bool.false_eq_true, ↓reduceIte] at h
  exact sol_of_checkCert hn2 (getCert q r) h

private lemma sol_le_100000 (n : ℕ) (hn2 : 2 ≤ n) (hn100k : n ≤ 100000) : ErdosStrausSol n := by
  by_cases hmod : n % 840 ∈ ({1, 121, 169, 289, 361, 529} : Finset ℕ)
  · set q := n / 840
    set r := n % 840
    have hq : q < 120 := by omega
    have hn_qr : 840 * q + r = n := by omega
    have hrow : checkRow q = true := all_rows_valid q hq
    simp only [checkRow, Bool.and_eq_true] at hrow
    have hr_mem : r = 1 ∨ r = 121 ∨ r = 169 ∨ r = 289 ∨ r = 361 ∨ r = 529 := by
      simpa only [Finset.mem_insert, Finset.mem_singleton] using hmod
    rw [← hn_qr] at hn2 hn100k ⊢
    rcases hr_mem with hr | hr | hr | hr | hr | hr <;> rw [hr] at hn2 hn100k ⊢
    · exact sol_of_checkEntry hn2 hn100k hrow.1.1.1.1.1
    · exact sol_of_checkEntry hn2 hn100k hrow.1.1.1.1.2
    · exact sol_of_checkEntry hn2 hn100k hrow.1.1.1.2
    · exact sol_of_checkEntry hn2 hn100k hrow.1.1.2
    · exact sol_of_checkEntry hn2 hn100k hrow.1.2
    · exact sol_of_checkEntry hn2 hn100k hrow.2
  · exact sol_mordell840 hn2 hmod

/-- Verification of the Erdős–Straus conjecture up to 100,000 (Obláth's 1950 bound):
1. Every integer 2 ≤ n ≤ 100000 admits a positive unit-fraction decomposition
   4 / n = 1 / x + 1 / y + 1 / z.
2. Every integer 3 ≤ n ≤ 100000 admits a decomposition with strictly increasing denominators
   1 ≤ x < y < z. -/
theorem erdosStraus_le_100000 :
    (∀ n : ℕ, 2 ≤ n → n ≤ 100000 → ErdosStrausSol n) ∧
    (∀ n : ℕ, 3 ≤ n → n ≤ 100000 → ErdosStrausDistinctSol n) := by
  exact ⟨sol_le_100000, fun n hn3 hn100k => sol_to_distinct hn3 (sol_le_100000 n (by omega) hn100k)⟩
