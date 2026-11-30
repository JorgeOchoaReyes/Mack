# Proof Route & Lemma Dependency Chain

## 1. Standalone Lean File Architecture

`check_lean`, `verify_lean`, and `start_proof` compile each `.lean` file standalone against Mathlib (`import Mathlib`) without a local Lake package prefix. Accordingly:
- Each frozen statement file `ErdosStraus/<Name>.lean` begins with `import Mathlib`, opens `namespace ErdosStraus`, declares the core predicate(s) (`ErdosStrausSol` and/or `ErdosStrausDistinctSol`), and states the target theorem proved by `sorry`.
- Candidate proofs are written in `.mack/scratch/ErdosStraus/<Name>.lean` and strictly checked with `verify_lean`.

---

## 2. Ordered Chain of Theorems

### Step 1 (`lemma-basic`): `ErdosStraus/Basic.lean` — Polynomial Form & Scaling
- **`erdosStraus_basic`**: Bundles the two foundational equivalences/implications:
  1. For `0 < n`, `ErdosStrausSol n ↔ ∃ x y z : ℕ, 0 < x ∧ 0 < y ∧ 0 < z ∧ 4 * x * y * z = n * (x * y + x * z + y * z)`.
  2. Divisibility scaling: for `0 < n` and `d ∣ n`, `ErdosStrausSol d → ErdosStrausSol n` (scaling `(x, y, z)` to `(k*x, k*y, k*z)` for `n = d * k`).

### Step 2 (`lemma-distinct`): `ErdosStraus/Distinct.lean` — Distinct Denominators (`n ≥ 3`)
- **`erdosStrausSol_iff_distinct`**: For `3 ≤ n`, `ErdosStrausSol n ↔ ErdosStrausDistinctSol n` (together with `¬ ErdosStrausDistinctSol 2`).
- *Proof route:* Sort a positive solution `0 < x ≤ y ≤ z`:
  - `x < y < z`: done.
  - `x = y = z`: `4 * x = 3 * n` implies `4 ∣ n`; write `n = 4 * m` (`m ≥ 1`) and use `(2*m, 3*m, 6*m)`.
  - One duplicate (`4 / n = 1 / u + 2 / v`, `u ≠ v`):
    - Even `v = 2*r`: `4 / n = 1 / u + 1 / r`. If `u = r`, `n = 2*m` (`m ≥ 2` since `n ≥ 3`), solved by `(m, m+1, m*(m+1))`. If `u ≠ r`, let `a = min u r < b = max u r` (`b ≥ 2`) and split `1 / b = 1 / (b + 1) + 1 / (b*(b + 1))`, giving `1 ≤ a < b + 1 < b*(b + 1)`.
    - Odd `v = 2*r + 1` (`r ≥ 1` since `n ≥ 3`): split `2 / (2*r + 1) = 1 / (r + 1) + 1 / ((r + 1)*(2*r + 1))`. Neither new denominator can equal `u` because:
      - `u = r + 1` forces `8*(r + 1)*(2*r + 1) = 2*n*(4*r + 3)` while `8*(r + 1)*(2*r + 1) = (4*r + 3)^2 - 1`, impossible for `4*r + 3 ≥ 7`;
      - `u = (r + 1)*(2*r + 1)` forces `n*(2*r + 3) = 4*(r + 1)*(2*r + 1) = 4*r*(2*r + 3) + 4`, impossible for `2*r + 3 ≥ 5`.

### Step 3 (`lemma-prime-red`): `ErdosStraus/PrimeReduction.lean` — Prime Reduction
- **`erdosStraus_prime_reduction`**:
  `(∀ p, Nat.Prime p → ErdosStrausSol p) ↔ (∀ n, 2 ≤ n → ErdosStrausSol n)` (plus the bounded version on `2 ≤ n ≤ N` via `Nat.minFac`).

### Step 4 (`lemma-mod24`): `ErdosStraus/Mod24.lean` — Modulo 2, 3, 4, 8 Covering
Covers every `n ≥ 2` with `n % 24 ≠ 1`:
- `n = 2*k` (`k ≥ 1`): `(k, 2*k, 2*k)`.
- `n = 3*k` (`k ≥ 1`): `(k, 4*k, 12*k)`.
- `n = 3*k + 2` (`k ≥ 0`): `(n, k + 1, n*(k + 1))`.
- `n = 4*k + 3` (`k ≥ 0`): `(k + 1, 2*n*(k + 1), 2*n*(k + 1))`.
- `n = 8*k + 5` (`k ≥ 0`): `(2*(k + 1), n*(k + 1), 2*n*(k + 1))`.

### Step 5 (`lemma-mod5-7`): `ErdosStraus/Mod5And7.lean` — Modulo 5 and 7 Identities
Covers multiples of `5` and `7`, and when `n % 24 = 1` covers `n % 5 ∈ {2, 3}` and `n % 7 ∈ {3, 5, 6}`:
- `5 ∣ n` (`n = 5*k`): `(2*k, 5*k, 10*k)`.
- `7 ∣ n` (`n = 7*k`): `(3*k, 6*k, 14*k)`.
- `n ≡ 2 (mod 5)` and `n ≡ 1 (mod 12)` (`n = 60*t + 37`, `t ≥ 0`): `x = 5*(3*t + 2)`, `B = 60*t^2 + 77*t + 25`, `y = 5*B`, `z = x*n*B`.
- `n ≡ 3 (mod 5)` and `n ≡ 1 (mod 8)` (`n = 40*t + 33`, `t ≥ 0`): `(10*(t + 1), 5*(t + 1)*n, 2*(t + 1)*n)`.
- `n ≡ 3 (mod 7)` and `n ≡ 1 (mod 4)` (`n = 28*t + 17`, `t ≥ 0`): `(7*t + 6, (t + 1)*n, (7*t + 6)*(t + 1)*n)`.
- `n ≡ 5 (mod 7)` and `n ≡ 1 (mod 24)` (`n = 168*t + 145`, `t ≥ 0`): `(42*(t + 1), 21*(t + 1)*n, 2*(t + 1)*n)`.
- `n ≡ 6 (mod 7)` and `n ≡ 1 (mod 8)` (`n = 56*t + 41`, `t ≥ 0`): `(14*(t + 1), 14*(t + 1)*n, (t + 1)*n)`.

### Step 6 (`assembly-mordell840`): `ErdosStraus/Mordell840.lean` — Mordell's Modulo-840 Theorem
- **`erdosStraus_mordell840`**: For every `n ≥ 2`, if `n % 840 ∉ ({1, 121, 169, 289, 361, 529} : Finset ℕ)`, then `ErdosStrausSol n`.
- Combines `Mod24` and `Mod5And7` with modular arithmetic (`omega`) classifying `{r < 840 | r % 24 = 1 ∧ r % 5 ∈ {1, 4} ∧ r % 7 ∈ {1, 2, 4}}`.

### Step 7 (`bounded-10000`): `ErdosStraus/Bounded10000.lean` — Verification for `2 ≤ n ≤ 10000`
- **`erdosStraus_le_10000`**: `∀ n, 2 ≤ n → n ≤ 10000 → ErdosStrausSol n` (and distinct version for `3 ≤ n ≤ 10000`).
- Reduces via `Nat.minFac` to primes `p ≤ 10000`, dispatches `p % 840 ∉ {1, 121, 169, 289, 361, 529}` via Mordell's covering, and verifies the 27 uncovered primes in `[1009, 10000]` via the explicit witness table in `notes/witnesses_10000.json`.

### Step 8 (`obstruction-squares`): `ErdosStraus/SquareObstruction.lean` — Odd-Square Obstruction
- **`erdosStraus_odd_square_obstruction`**: For every odd `m ≥ 1` and positive `x, y, z` with `4 / (m^2 : ℚ) = 1 / x + 1 / y + 1 / z`:
  - **No Type I solution:** `¬ (Nat.Coprime x (m^2) ∧ Nat.Coprime y (m^2) ∧ m^2 ∣ z)`.
  - **No Type II solution:** `¬ (Nat.Coprime x (m^2) ∧ m^2 ∣ y ∧ m^2 ∣ z)`.
  (Whereas for any odd prime `p`, every solution to `4 / p = 1 / x + 1 / y + 1 / z` is Type I or Type II up to permutation.)
- *Unified Jacobi-symbol proof:*
  - Factoring out `gcd(x, y) = k * c` (Type I) or `gcd(y / m^2, z / m^2) = k * c` (Type II) and completing the rectangle yields:
    - Type I: `(4*c*k*u - m^2)*(4*c*k*v - m^2) = m^4 + 4*c*k^2`.
    - Type II: `(4*c*k*a - 1)*(4*c*k*b - 1) = 1 + 4*c*(m*k)^2`.
  - Both are instances of a single master lemma: for odd `t`, `c ≥ 1`, `M ≥ 1`, `A > 0` with `gcd(A, t) = 1`, `A + t^2 = 4*c*N`, and `A ∣ t^4 + 4*c*M^2`:
    - `A ≡ 3 (mod 4)` gives `J(-1 | A) = -1` and `1 = J(t^4 | A) = J(-4*c*M^2 | A) = -J(c | A)`, so `J(c | A) = -1`.
    - Writing `c = 2^e * c_0` (`c_0` odd), `e ≥ 1 → A ≡ 7 (mod 8) → J(2 | A) = 1`, while quadratic reciprocity on `J(c_0 | A)` with `A ≡ -t^2 (mod c_0)` gives `J(c_0 | A) = 1`, contradiction!
