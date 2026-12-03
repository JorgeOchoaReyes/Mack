import Mathlib

/-- `ErdosStrausSol n` holds when `4 / n` can be written as a sum of three positive unit
fractions `1 / x + 1 / y + 1 / z`. -/
def ErdosStrausSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z

/-- `ErdosStrausSolutionSet n` is the set of all ordered triples `(x, y, z) ∈ ℕ³` of positive
integers satisfying `4 / n = 1 / x + 1 / y + 1 / z` (whose cardinality is the Elsholtz–Tao
solution-counting function `f(n)`). -/
def ErdosStrausSolutionSet (n : ℕ) : Set (ℕ × ℕ × ℕ) :=
  {p | 0 < p.1 ∧ 0 < p.2.1 ∧ 0 < p.2.2 ∧
    (4 / n : ℚ) = 1 / p.1 + 1 / p.2.1 + 1 / p.2.2}

private lemma poly_of_sol {n x y z : ℕ} (hn : 0 < n) (hx : 0 < x) (hy : 0 < y) (hz : 0 < z)
    (h : (4 / n : ℚ) = 1 / x + 1 / y + 1 / z) :
    4 * x * y * z = n * (x * y + x * z + y * z) := by
  have hn' : (n : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr hn.ne'
  have hx' : (x : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr hx.ne'
  have hy' : (y : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr hy.ne'
  have hz' : (z : ℚ) ≠ 0 := Nat.cast_ne_zero.mpr hz.ne'
  have hq : (4 * x * y * z : ℚ) = n * (x * y + x * z + y * z) := by
    field_simp at h
    linarith
  exact_mod_cast hq

private lemma not_sol_zero : ¬ ErdosStrausSol 0 := by
  rintro ⟨x, y, z, hx, hy, hz, h⟩
  have hrhs : (0 : ℚ) < 1 / x + 1 / y + 1 / z := by positivity
  rw [Nat.cast_zero, div_zero] at h
  linarith

private lemma not_sol_one : ¬ ErdosStrausSol 1 := by
  rintro ⟨x, y, z, hx, hy, hz, h⟩
  have hp := poly_of_sol (by norm_num) hx hy hz h
  have hxy : x * y ≤ x * y * z := Nat.le_mul_of_pos_right (x * y) hz
  have hxz : x * z ≤ x * y * z := by
    calc x * z ≤ x * z * y := Nat.le_mul_of_pos_right (x * z) hy
    _ = x * y * z := by ring
  have hyz : y * z ≤ x * y * z := by
    calc y * z ≤ y * z * x := Nat.le_mul_of_pos_right (y * z) hx
    _ = x * y * z := by ring
  have hxyz : 0 < x * y * z := Nat.mul_pos (Nat.mul_pos hx hy) hz
  nlinarith

private lemma ordered_bounds {n x y z : ℕ} (hx : 0 < x) (hxy : x ≤ y) (hyz : y ≤ z)
    (h : (4 / n : ℚ) = 1 / x + 1 / y + 1 / z) :
    2 ≤ n ∧
    (n < 4 * x ∧ 4 * x ≤ 3 * n) ∧
    (n * x < (4 * x - n) * y ∧ (4 * x - n) * y ≤ 2 * n * x ∧ 2 * y ≤ 3 * n ^ 2) ∧
    ((4 * x * y - n * (x + y)) * z = n * x * y ∧ z ≤ n * x * y ∧ 8 * z ≤ 9 * n ^ 4) := by
  have hy : 0 < y := lt_of_lt_of_le hx hxy
  have hz : 0 < z := lt_of_lt_of_le hy hyz
  have hn2 : 2 ≤ n := by
    by_contra hlt
    interval_cases n
    · exact not_sol_zero ⟨x, y, z, hx, hy, hz, h⟩
    · exact not_sol_one ⟨x, y, z, hx, hy, hz, h⟩
  have hn : 0 < n := by omega
  have hp := poly_of_sol hn hx hy hz h
  have hyz_pos : 0 < y * z := Nat.mul_pos hy hz
  have hn4x : n < 4 * x := by
    have hnxy_pos : 0 < n * (x * y) := Nat.mul_pos hn (Nat.mul_pos hx hy)
    have h1 : n * (y * z) < 4 * x * (y * z) := by
      calc n * (y * z) < n * (x * y) + n * (y * z) := by omega
      _ ≤ n * (x * y) + n * (x * z) + n * (y * z) := by omega
      _ = n * (x * y + x * z + y * z) := by ring
      _ = 4 * x * y * z := hp.symm
      _ = 4 * x * (y * z) := by ring
    exact lt_of_mul_lt_mul_right h1 (Nat.zero_le _)
  have h4x3n : 4 * x ≤ 3 * n := by
    have hxy_yz : x * y ≤ y * z := by nlinarith
    have hxz_yz : x * z ≤ y * z := by nlinarith
    have h1 : 4 * x * (y * z) ≤ 3 * n * (y * z) := by nlinarith
    nlinarith
  have hIdZ : ((4 * (x : ℤ) - n) * y - n * x) * z = (n : ℤ) * x * y := by
    have hpZ : (4 : ℤ) * x * y * z = n * (x * y + x * z + y * z) := by exact_mod_cast hp
    linarith
  have hD_pos : 0 < (4 * (x : ℤ) - n) * y - n * x := by
    have hrhs : (0 : ℤ) < (n : ℤ) * x * y := by positivity
    have hzZ : (0 : ℤ) < z := by positivity
    nlinarith
  have hnx_lt : n * x < (4 * x - n) * y := by
    zify [le_of_lt hn4x]
    linarith
  have hD_le_nx : (4 * (x : ℤ) - n) * y - n * x ≤ (n : ℤ) * x := by
    have hyzZ : (y : ℤ) ≤ z := by exact_mod_cast hyz
    have hyZ : (0 : ℤ) < y := by positivity
    have h1 : ((4 * (x : ℤ) - n) * y - n * x) * y ≤ (n : ℤ) * x * y := by nlinarith
    nlinarith
  have h4xny_le : (4 * x - n) * y ≤ 2 * n * x := by
    zify [le_of_lt hn4x]
    linarith
  have h2y_le : 2 * y ≤ 3 * n ^ 2 := by
    have hsub_pos : 1 ≤ 4 * x - n := by omega
    have hy_le : y ≤ (4 * x - n) * y := le_mul_of_one_le_left (Nat.zero_le y) hsub_pos
    nlinarith
  have hnxy_lt : n * (x + y) < 4 * x * y := by
    zify
    linarith
  have hz_eq : (4 * x * y - n * (x + y)) * z = n * x * y := by
    zify [le_of_lt hnxy_lt]
    linarith
  have hz_le_nxy : z ≤ n * x * y := by
    have hsub_pos : 1 ≤ 4 * x * y - n * (x + y) := by omega
    calc z ≤ (4 * x * y - n * (x + y)) * z := le_mul_of_one_le_left (Nat.zero_le z) hsub_pos
    _ = n * x * y := hz_eq
  have h8z_le : 8 * z ≤ 9 * n ^ 4 := by
    calc 8 * z ≤ 8 * (n * x * y) := Nat.mul_le_mul_left 8 hz_le_nxy
    _ = n * (4 * x) * (2 * y) := by ring
    _ ≤ n * (3 * n) * (3 * n ^ 2) := by
      exact Nat.mul_le_mul (Nat.mul_le_mul_left n h4x3n) h2y_le
    _ = 9 * n ^ 4 := by ring
  exact ⟨hn2, ⟨hn4x, h4x3n⟩, ⟨hnx_lt, h4xny_le, h2y_le⟩, ⟨hz_eq, hz_le_nxy, h8z_le⟩⟩

private lemma sort_sol {n x y z : ℕ} (hx : 0 < x) (hy : 0 < y) (hz : 0 < z)
    (h : (4 / n : ℚ) = 1 / x + 1 / y + 1 / z) :
    ∃ a b c : ℕ, 0 < a ∧ a ≤ b ∧ b ≤ c ∧
      (4 / n : ℚ) = 1 / a + 1 / b + 1 / c ∧
      x ≤ c ∧ y ≤ c ∧ z ≤ c := by
  rcases le_total x y with hxy | hyx <;>
    rcases le_total y z with hyz | hzy <;>
    rcases le_total x z with hxz | hzx
  · exact ⟨x, y, z, hx, hxy, hyz, h, hxz, hyz, le_rfl⟩
  · exact ⟨x, y, z, hx, hxy, hyz, h, by omega, hyz, le_rfl⟩
  · exact ⟨x, z, y, hx, hxz, hzy, by linarith, hxy, le_rfl, hzy⟩
  · exact ⟨z, x, y, hz, hzx, hxy, by linarith, hxy, le_rfl, hzy⟩
  · exact ⟨y, x, z, hy, hyx, hxz, by linarith, hxz, hyz, le_rfl⟩
  · exact ⟨y, z, x, hy, hyz, hzx, by linarith, le_rfl, hyx, hzx⟩
  · exact ⟨z, y, x, hz, hzy, hyx, by linarith, le_rfl, hyx, by omega⟩
  · exact ⟨z, y, x, hz, hzy, hyx, by linarith, le_rfl, hyx, hzx⟩

/-- **Sharp Denominator Bounds, Solution Finiteness, and Bounded Search (`SolutionBounds`)**:
1. Neither `n = 0` nor `n = 1` admits an Erdős–Straus decomposition (`f(0) = f(1) = 0`).
2. Every non-decreasing positive solution `0 < x ≤ y ≤ z` to `4 / n = 1 / x + 1 / y + 1 / z`
   satisfies:
   - `2 ≤ n`,
   - `n < 4 * x ≤ 3 * n`,
   - `n * x < (4 * x - n) * y ≤ 2 * n * x` and `2 * y ≤ 3 * n ^ 2`,
   - `(4 * x * y - n * (x + y)) * z = n * x * y`, `z ≤ n * x * y`, and `8 * z ≤ 9 * n ^ 4`.
3. For every `n : ℕ`, every `(x, y, z) ∈ ErdosStrausSolutionSet n` satisfies
   `8 * x ≤ 9 * n ^ 4`, `8 * y ≤ 9 * n ^ 4`, and `8 * z ≤ 9 * n ^ 4`, and
   `ErdosStrausSolutionSet n` is finite.
4. `ErdosStrausSol n` is equivalent to a finitely bounded search over
   `x ≤ (3 * n) / 4`, `y ≤ (3 * n ^ 2) / 2`, and `z ≤ (9 * n ^ 4) / 8`. -/
theorem erdosStraus_solution_bounds :
    (¬ ErdosStrausSol 0 ∧ ¬ ErdosStrausSol 1) ∧
    (∀ n x y z : ℕ, 0 < x → x ≤ y → y ≤ z →
      (4 / n : ℚ) = 1 / x + 1 / y + 1 / z →
        2 ≤ n ∧
        (n < 4 * x ∧ 4 * x ≤ 3 * n) ∧
        (n * x < (4 * x - n) * y ∧ (4 * x - n) * y ≤ 2 * n * x ∧ 2 * y ≤ 3 * n ^ 2) ∧
        ((4 * x * y - n * (x + y)) * z = n * x * y ∧ z ≤ n * x * y ∧ 8 * z ≤ 9 * n ^ 4)) ∧
    (∀ n : ℕ,
      (∀ p ∈ ErdosStrausSolutionSet n,
        8 * p.1 ≤ 9 * n ^ 4 ∧ 8 * p.2.1 ≤ 9 * n ^ 4 ∧ 8 * p.2.2 ≤ 9 * n ^ 4) ∧
      (ErdosStrausSolutionSet n).Finite) ∧
    (∀ n : ℕ,
      ErdosStrausSol n ↔
        ∃ x ≤ (3 * n) / 4, ∃ y ≤ (3 * n ^ 2) / 2, ∃ z ≤ (9 * n ^ 4) / 8,
          (x, y, z) ∈ ErdosStrausSolutionSet n) := by
  refine ⟨⟨not_sol_zero, not_sol_one⟩, ?_, ?_, ?_⟩
  · intro n x y z hx hxy hyz h
    exact ordered_bounds hx hxy hyz h
  · intro n
    have hbnd : ∀ p ∈ ErdosStrausSolutionSet n,
        8 * p.1 ≤ 9 * n ^ 4 ∧ 8 * p.2.1 ≤ 9 * n ^ 4 ∧ 8 * p.2.2 ≤ 9 * n ^ 4 := by
      rintro ⟨x, y, z⟩ ⟨hx, hy, hz, h⟩
      obtain ⟨a, b, c, ha, hab, hbc, hc_eq, hxc, hyc, hzc⟩ := sort_sol hx hy hz h
      have h8c := (ordered_bounds ha hab hbc hc_eq).2.2.2.2.2
      exact ⟨by omega, by omega, by omega⟩
    refine ⟨hbnd, ?_⟩
    let M := (9 * n ^ 4) / 8
    have hfin : (Set.Iic M ×ˢ (Set.Iic M ×ˢ Set.Iic M)).Finite :=
      (Set.finite_Iic M).prod ((Set.finite_Iic M).prod (Set.finite_Iic M))
    refine hfin.subset ?_
    rintro ⟨x, y, z⟩ hp
    obtain ⟨hxM, hyM, hzM⟩ := hbnd ⟨x, y, z⟩ hp
    dsimp only at hxM hyM hzM
    refine ⟨?_, ?_, ?_⟩ <;> simp only [Set.mem_Iic, M] <;> omega
  · intro n
    constructor
    · rintro ⟨x, y, z, hx, hy, hz, h⟩
      obtain ⟨a, b, c, ha, hab, hbc, hc_eq, _, _, _⟩ := sort_sol hx hy hz h
      have hob := ordered_bounds ha hab hbc hc_eq
      have ha_le : a ≤ (3 * n) / 4 := by have := hob.2.1.2; omega
      have hb_le : b ≤ (3 * n ^ 2) / 2 := by have := hob.2.2.1.2.2; omega
      have hc_le : c ≤ (9 * n ^ 4) / 8 := by have := hob.2.2.2.2.2; omega
      exact ⟨a, ha_le, b, hb_le, c, hc_le, ha, lt_of_lt_of_le ha hab,
        lt_of_lt_of_le (lt_of_lt_of_le ha hab) hbc, hc_eq⟩
    · rintro ⟨x, _, y, _, z, _, hx, hy, hz, h⟩
      exact ⟨x, y, z, hx, hy, hz, h⟩
