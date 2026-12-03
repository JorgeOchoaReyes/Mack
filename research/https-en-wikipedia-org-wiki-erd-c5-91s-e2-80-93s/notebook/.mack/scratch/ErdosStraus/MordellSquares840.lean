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

private lemma mordell840_core {n : ℕ} (hn : 2 ≤ n)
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

private lemma sq_mod8 : ∀ a < 8, a % 2 = 1 → a ^ 2 % 8 = 1 := by decide
private lemma sq_mod3 : ∀ a < 3, a ≠ 0 → a ^ 2 % 3 = 1 := by decide
private lemma sq_mod5 : ∀ a < 5, a ≠ 0 → a ^ 2 % 5 = 1 ∨ a ^ 2 % 5 = 4 := by decide
private lemma sq_mod7 : ∀ a < 7, a ≠ 0 → a ^ 2 % 7 = 1 ∨ a ^ 2 % 7 = 2 ∨ a ^ 2 % 7 = 4 := by decide

private lemma not_dvd_of_coprime_840 {r p : ℕ} (hcop : Nat.Coprime r 840) (hp : p ∣ 840) (hp1 : 1 < p) :
    ¬ (p ∣ r) := by
  intro hpr
  have hg : p ∣ Nat.gcd r 840 := Nat.dvd_gcd hpr hp
  rw [hcop] at hg
  exact absurd (Nat.le_of_dvd (by decide) hg) (by omega)

private lemma mordell_set_iff_coprime_sq (r : ℕ) (hr : r < 840) :
    r ∈ ({1, 121, 169, 289, 361, 529} : Finset ℕ) ↔
      Nat.Coprime r 840 ∧ ∃ m : ℕ, m ^ 2 % 840 = r := by
  constructor
  · intro hmem
    simp only [Finset.mem_insert, Finset.mem_singleton] at hmem
    rcases hmem with rfl | rfl | rfl | rfl | rfl | rfl
    · exact ⟨by decide, 1, by norm_num⟩
    · exact ⟨by decide, 11, by norm_num⟩
    · exact ⟨by decide, 13, by norm_num⟩
    · exact ⟨by decide, 17, by norm_num⟩
    · exact ⟨by decide, 19, by norm_num⟩
    · exact ⟨by decide, 23, by norm_num⟩
  · rintro ⟨hcop, m, hm⟩
    have hnot2 : ¬ (2 ∣ r) := not_dvd_of_coprime_840 hcop (by norm_num) (by decide)
    have hnot3 : ¬ (3 ∣ r) := not_dvd_of_coprime_840 hcop (by norm_num) (by decide)
    have hnot5 : ¬ (5 ∣ r) := not_dvd_of_coprime_840 hcop (by norm_num) (by decide)
    have hnot7 : ¬ (7 ∣ r) := not_dvd_of_coprime_840 hcop (by norm_num) (by decide)
    have hm2_mod8 : r % 8 = (m % 8) ^ 2 % 8 := by
      rw [← hm, Nat.mod_mod_of_dvd _ ⟨105, by norm_num⟩, Nat.pow_mod]
    have hm2_mod3 : r % 3 = (m % 3) ^ 2 % 3 := by
      rw [← hm, Nat.mod_mod_of_dvd _ ⟨280, by norm_num⟩, Nat.pow_mod]
    have hm2_mod5 : r % 5 = (m % 5) ^ 2 % 5 := by
      rw [← hm, Nat.mod_mod_of_dvd _ ⟨168, by norm_num⟩, Nat.pow_mod]
    have hm2_mod7 : r % 7 = (m % 7) ^ 2 % 7 := by
      rw [← hm, Nat.mod_mod_of_dvd _ ⟨120, by norm_num⟩, Nat.pow_mod]
    have hm_odd : (m % 8) % 2 = 1 := by
      by_contra h_even
      have hev : m % 2 = 0 := by omega
      have hr_ev : r % 8 % 2 = 0 := by
        rw [hm2_mod8]
        have h8 : m % 8 < 8 := Nat.mod_lt m (by decide)
        interval_cases h : m % 8 <;> omega
      exact hnot2 (by omega)
    have hr8 : r % 8 = 1 := by
      rw [hm2_mod8]
      exact sq_mod8 (m % 8) (Nat.mod_lt m (by decide)) hm_odd
    have hm3_ne : m % 3 ≠ 0 := by
      intro hm0
      rw [hm0] at hm2_mod3
      exact hnot3 (by omega)
    have hr3 : r % 3 = 1 := by
      rw [hm2_mod3]
      exact sq_mod3 (m % 3) (Nat.mod_lt m (by decide)) hm3_ne
    have hr24 : r % 24 = 1 := by omega
    have hm5_ne : m % 5 ≠ 0 := by
      intro hm0
      rw [hm0] at hm2_mod5
      exact hnot5 (by omega)
    have hr5 : r % 5 = 1 ∨ r % 5 = 4 := by
      rw [hm2_mod5]
      exact sq_mod5 (m % 5) (Nat.mod_lt m (by decide)) hm5_ne
    have hm7_ne : m % 7 ≠ 0 := by
      intro hm0
      rw [hm0] at hm2_mod7
      exact hnot7 (by omega)
    have hr7 : r % 7 = 1 ∨ r % 7 = 2 ∨ r % 7 = 4 := by
      rw [hm2_mod7]
      exact sq_mod7 (m % 7) (Nat.mod_lt m (by decide)) hm7_ne
    have hrmod := mod840_squares r hr24 hr5 hr7
    rwa [Nat.mod_eq_of_lt hr] at hrmod

private lemma zmod840_unit_sq_iff (n : ℕ) :
    (IsUnit (n : ZMod 840) ∧ IsSquare (n : ZMod 840)) ↔
      Nat.Coprime (n % 840) 840 ∧ ∃ m : ℕ, m ^ 2 % 840 = n % 840 := by
  have hcast : (n : ZMod 840) = ((n % 840 : ℕ) : ZMod 840) := by
    rw [ZMod.natCast_eq_natCast_iff']
    exact (Nat.mod_mod n 840).symm
  constructor
  · rintro ⟨hu, z, hz⟩
    rw [hcast, ZMod.isUnit_iff_coprime] at hu
    refine ⟨hu, z.val, ?_⟩
    have hsq : ((z.val ^ 2 : ℕ) : ZMod 840) = (n : ZMod 840) := by
      push_cast
      rw [ZMod.natCast_zmod_val, sq, ← hz]
    exact (ZMod.natCast_eq_natCast_iff' (z.val ^ 2) n 840).mp hsq
  · rintro ⟨hcop, m, hm⟩
    refine ⟨?_, (m : ZMod 840), ?_⟩
    · rw [hcast, ZMod.isUnit_iff_coprime]
      exact hcop
    · have hsq : ((m ^ 2 : ℕ) : ZMod 840) = (n : ZMod 840) := by
        exact (ZMod.natCast_eq_natCast_iff' (m ^ 2) n 840).mpr hm
      push_cast at hsq
      rw [← hsq, sq]

/-- **Quadratic-Residue Characterization of Mordell's Modulo-840 Theorem**:
1. Among residues `r < 840`, Mordell's six uncovered classes `{1, 121, 169, 289, 361, 529}`
   are precisely the residues coprime to `840` that are congruent modulo `840` to a square.
2. Equivalently, in `ZMod 840`, `n % 840` lies in `{1, 121, 169, 289, 361, 529}` if and only if
   `(n : ZMod 840)` is a unit square (`IsUnit` and `IsSquare`).
3. Consequently, every integer `n ≥ 2` that is not a unit square modulo `840` admits a positive
   unit-fraction decomposition `4 / n = 1 / x + 1 / y + 1 / z`. -/
theorem erdosStraus_mordell_squares840 :
    (∀ r : ℕ, r < 840 →
      (r ∈ ({1, 121, 169, 289, 361, 529} : Finset ℕ) ↔
        Nat.Coprime r 840 ∧ ∃ m : ℕ, m ^ 2 % 840 = r)) ∧
    (∀ n : ℕ,
      (n % 840 ∈ ({1, 121, 169, 289, 361, 529} : Finset ℕ) ↔
        IsUnit (n : ZMod 840) ∧ IsSquare (n : ZMod 840))) ∧
    (∀ n : ℕ, 2 ≤ n →
      ¬ (IsUnit (n : ZMod 840) ∧ IsSquare (n : ZMod 840)) →
      ErdosStrausSol n) := by
  have h2 : ∀ n : ℕ,
      n % 840 ∈ ({1, 121, 169, 289, 361, 529} : Finset ℕ) ↔
        IsUnit (n : ZMod 840) ∧ IsSquare (n : ZMod 840) := by
    intro n
    rw [mordell_set_iff_coprime_sq (n % 840) (Nat.mod_lt n (by decide)), zmod840_unit_sq_iff]
  refine ⟨mordell_set_iff_coprime_sq, h2, ?_⟩
  intro n hn hnot
  apply mordell840_core hn
  rwa [h2]
