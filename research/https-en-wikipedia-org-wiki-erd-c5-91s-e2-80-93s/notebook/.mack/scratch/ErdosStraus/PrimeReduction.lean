import Mathlib

/-- `ErdosStrausSol n` holds when `4 / n` can be written as a sum of three positive unit
fractions `1 / x + 1 / y + 1 / z`. -/
def ErdosStrausSol (n : ℕ) : Prop :=
  ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧
    (4 / n : ℚ) = 1 / x + 1 / y + 1 / z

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

/-- Prime reduction for the Erdős–Straus conjecture (unbounded and bounded):
1. Every integer `n ≥ 2` admits a decomposition `4 / n = 1 / x + 1 / y + 1 / z` if and only if
   every prime `p` admits one.
2. For every bound `N`, every integer `2 ≤ n ≤ N` admits a decomposition if and only if
   every prime `p ≤ N` admits one. -/
theorem erdosStraus_prime_reduction :
    ((∀ p : ℕ, Nat.Prime p → ErdosStrausSol p) ↔
      (∀ n : ℕ, 2 ≤ n → ErdosStrausSol n)) ∧
    (∀ N : ℕ,
      (∀ p : ℕ, Nat.Prime p → p ≤ N → ErdosStrausSol p) ↔
        (∀ n : ℕ, 2 ≤ n → n ≤ N → ErdosStrausSol n)) := by
  refine ⟨⟨?_, ?_⟩, fun N => ⟨?_, ?_⟩⟩
  · intro hp n hn
    exact dvd_scale (by omega) (Nat.minFac_dvd n) (hp n.minFac (Nat.minFac_prime (by omega)))
  · intro hn p hp
    exact hn p hp.two_le
  · intro hp n hn2 hnN
    exact dvd_scale (by omega) (Nat.minFac_dvd n)
      (hp n.minFac (Nat.minFac_prime (by omega)) (le_trans (Nat.minFac_le (by omega)) hnN))
  · intro hn p hp hpN
    exact hn p hp.two_le hpN
