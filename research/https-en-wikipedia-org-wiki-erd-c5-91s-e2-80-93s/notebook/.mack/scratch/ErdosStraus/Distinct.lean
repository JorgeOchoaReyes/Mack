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

private lemma not_distinct_two : ¬ ErdosStrausDistinctSol 2 := by
  rintro ⟨x, y, z, hx, hxy, hyz, h⟩
  have hx1 : (1 / x : ℚ) ≤ 1 := div_le_self zero_le_one (by exact_mod_cast hx)
  have hy2 : (1 / y : ℚ) ≤ 1 / 2 :=
    one_div_le_one_div_of_le (by norm_num) (by exact_mod_cast (show 2 ≤ y by omega))
  have hz3 : (1 / z : ℚ) ≤ 1 / 3 :=
    one_div_le_one_div_of_le (by norm_num) (by exact_mod_cast (show 3 ≤ z by omega))
  linarith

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

/-- Distinct-denominators equivalence for Erdős–Straus decompositions:
1. For `n = 2`, `4 / 2 = 2` cannot be written as `1 / x + 1 / y + 1 / z` with `1 ≤ x < y < z`.
2. For every `n ≥ 3`, `4 / n` has an Erdős–Straus decomposition if and only if it has one
   with strictly increasing denominators `1 ≤ x < y < z`. -/
theorem erdosStrausSol_iff_distinct :
    ¬ ErdosStrausDistinctSol 2 ∧
    ∀ n : ℕ, 3 ≤ n → (ErdosStrausSol n ↔ ErdosStrausDistinctSol n) := by
  refine ⟨not_distinct_two, fun n hn => ⟨?_, ?_⟩⟩
  · rintro ⟨a, b, c, ha, hb, hc, h⟩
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
  · rintro ⟨x, y, z, hx, hxy, hyz, h⟩
    exact ⟨x, y, z, hx, by omega, by omega, h⟩
