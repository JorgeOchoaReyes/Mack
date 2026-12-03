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

/-- Mordell's modulo-840 theorem for the Erdős–Straus conjecture:
every integer `n ≥ 2` whose residue modulo `840` is not one of the six coprime square residues
`{1, 121, 169, 289, 361, 529}` (`1², 11², 13², 17², 19², 23²`) admits an explicit decomposition
`4 / n = 1 / x + 1 / y + 1 / z` into three positive unit fractions. -/
theorem erdosStraus_mordell840 {n : ℕ} (hn : 2 ≤ n)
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
