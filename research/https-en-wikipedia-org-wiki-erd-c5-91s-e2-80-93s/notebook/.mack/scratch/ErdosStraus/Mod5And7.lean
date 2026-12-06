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

/-- Modulo-5 and modulo-7 parametric coverings for the Erdős–Straus conjecture:
1. Every multiple of `5` (`n ≥ 2`) admits an Erdős–Straus decomposition.
2. Every multiple of `7` (`n ≥ 2`) admits an Erdős–Straus decomposition.
3. Among integers `n ≥ 2` with `n ≡ 1 (mod 24)`, every `n` whose residue modulo `5` is not
   a nonzero square (`1, 4`) or whose residue modulo `7` is not a nonzero square (`1, 2, 4`)
   admits an explicit parametric Erdős–Straus decomposition. -/
theorem erdosStraus_mod5_and_7 {n : ℕ} (hn : 2 ≤ n) :
    (n % 5 = 0 → ErdosStrausSol n) ∧
    (n % 7 = 0 → ErdosStrausSol n) ∧
    (n % 24 = 1 →
      ((n % 5 ≠ 1 ∧ n % 5 ≠ 4) ∨ (n % 7 ≠ 1 ∧ n % 7 ≠ 2 ∧ n % 7 ≠ 4)) →
        ErdosStrausSol n) := by
  refine ⟨sol_mod5_zero hn, sol_mod7_zero hn, ?_⟩
  intro h24 h57
  rcases h57 with ⟨h51, h54⟩ | ⟨h71, h72, h74⟩
  · by_cases h50 : n % 5 = 0
    · exact sol_mod5_zero hn h50
    · by_cases h52 : n % 5 = 2
      · set t := n / 60
        have ht : n = 60 * t + 37 := by omega
        set x := 15 * t + 10
        set B := 60 * t ^ 2 + 77 * t + 25
        have hx : 0 < x := by omega
        have hB : 0 < B := by positivity
        refine sol_of_poly x (5 * B) (x * n * B) (by omega) hx (by positivity) (by positivity) ?_
        dsimp only [x, B]
        rw [ht]; ring
      · have h53 : n % 5 = 3 := by omega
        set t := n / 40
        have ht : n = 40 * t + 33 := by omega
        refine sol_of_poly (10 * (t + 1)) (5 * (t + 1) * n) (2 * (t + 1) * n)
          (by omega) (by omega) (by positivity) (by positivity) ?_
        rw [ht]; ring
  · by_cases h70 : n % 7 = 0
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
        · have h76 : n % 7 = 6 := by omega
          set t := n / 56
          have ht : n = 56 * t + 41 := by omega
          refine sol_of_poly (14 * (t + 1)) (14 * (t + 1) * n) ((t + 1) * n)
            (by omega) (by omega) (by positivity) (by positivity) ?_
          rw [ht]; ring
