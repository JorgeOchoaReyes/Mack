# Computational Verification Notes (`compute-check`)

## 1. Symbolic Parametric Identities Verified (`sympy`)

All 12 parametric identities in `Mod24` and `Mod5And7` satisfy `4*x*y*z = n*(x*y + x*z + y*z)` identically:
- `2 | n` (`n = 2*k`): `(k, 2*k, 2*k)`
- `3 | n` (`n = 3*k`): `(k, 4*k, 12*k)`
- `n % 3 == 2` (`n = 3*k + 2`): `(n, k + 1, n*(k + 1))`
- `n % 4 == 3` (`n = 4*k + 3`): `(k + 1, 2*n*(k + 1), 2*n*(k + 1))`
- `n % 8 == 5` (`n = 8*k + 5`): `(2*(k + 1), n*(k + 1), 2*n*(k + 1))`
- `5 | n` (`n = 5*k`): `(2*k, 5*k, 10*k)`
- `7 | n` (`n = 7*k`): `(3*k, 6*k, 14*k)`
- `n % 60 == 37` (`n = 60*t + 37`, covering `n % 24 == 1` and `n % 5 == 2`): `x = 5*(3*t + 2)`, `B = 60*t^2 + 77*t + 25`, `y = 5*B`, `z = x*n*B`
- `n % 40 == 33` (`n = 40*t + 33`, covering `n % 24 == 1` and `n % 5 == 3`): `(10*(t + 1), 5*(t + 1)*n, 2*(t + 1)*n)`
- `n % 28 == 17` (`n = 28*t + 17`, covering `n % 24 == 1` and `n % 7 == 3`): `(7*t + 6, (t + 1)*n, (7*t + 6)*(t + 1)*n)`
- `n % 168 == 145` (`n = 168*t + 145`, covering `n % 24 == 1` and `n % 7 == 5`): `(42*(t + 1), 21*(t + 1)*n, 2*(t + 1)*n)`
- `n % 56 == 41` (`n = 56*t + 41`, covering `n % 24 == 1` and `n % 7 == 6`): `(14*(t + 1), 14*(t + 1)*n, (t + 1)*n)`

## 2. Exhaustive Check on `2 <= n <= 10,000`

- Mordell's modulo-840 covering directly solved all 9928 integers `2 <= n <= 10,000` with `n % 840` outside `{1, 121, 169, 289, 361, 529}`.
- Exactly **27 primes** `p <= 10,000` lie in the 6 uncovered residue classes modulo 840 (starting at `1009` and ending at `9769`).
- Combining `minFac` scaling, `Mordell840`, the 27 prime witnesses below, and the `Distinct.lean` duplicate-splitting map yielded verified `1 <= x < y < z` solutions for every `3 <= n <= 10,000`.
- Checked odd squares `m^2` (`m = 1, 3, 5, 7, 9, 11`): for `m = 1`, `1/x + 1/y + 1/z <= 3 < 4/1`; for `m = 3..11`, all 92 positive solutions with `x <= y <= z` (`x <= 400`, `y <= 600`) violate both Type I and Type II coprimality/divisibility patterns across all 6 permutations.

## 3. Witness Table for the 27 Uncovered Primes `p <= 10,000`

| `p` | `p % 840` | `x` | `y` | `z` |
|---:|---:|---:|---:|---:|
| 1009 | 169 | 253 | 85096 | 1974822872 |
| 1129 | 289 | 285 | 29260 | 99103620 |
| 1201 | 361 | 306 | 15980 | 172727820 |
| 1801 | 121 | 451 | 270754 | 19992746114 |
| 2521 | 1 | 636 | 69748 | 131876031 |
| 2689 | 169 | 676 | 121186 | 8472598004 |
| 3049 | 529 | 765 | 212058 | 3232824210 |
| 3361 | 1 | 841 | 942210 | 91836266490 |
| 3529 | 169 | 884 | 445666 | 53473680676 |
| 3889 | 529 | 975 | 344708 | 100542705900 |
| 4201 | 1 | 1053 | 402246 | 1689835446 |
| 4561 | 361 | 1143 | 473964 | 6485249412 |
| 4729 | 529 | 1185 | 509550 | 2409661950 |
| 5209 | 169 | 1305 | 617990 | 28971989190 |
| 5569 | 529 | 1394 | 1109029 | 506446965082 |
| 5881 | 1 | 1473 | 787564 | 13894991652 |
| 6841 | 121 | 1711 | 3901660 | 1574784107540 |
| 7561 | 1 | 1895 | 754210 | 5702581810 |
| 7681 | 121 | 1921 | 4918406 | 4268945242918 |
| 8089 | 529 | 2023 | 5454688 | 5250633576608 |
| 8521 | 121 | 2132 | 2595255 | 3626723528220 |
| 8689 | 289 | 2173 | 6293746 | 2898377026682 |
| 8761 | 361 | 2193 | 1746660 | 86714100140 |
| 8929 | 529 | 2233 | 6646156 | 12046735965572 |
| 9241 | 1 | 2312 | 3052180 | 958976642920 |
| 9601 | 361 | 2405 | 1216930 | 898749610 |
| 9769 | 529 | 2444 | 3410784 | 1566037598112 |

## 4. Exhaustive Check & Witness Certificates for `2 <= n <= 100,000`

- **Mordell-covered integers (`2 <= n <= 100,000`):** `99285` out of `99,999` integers (`99.286%`) satisfy `n % 840` outside `{1, 121, 169, 289, 361, 529}` and are solved directly by `Mordell840`.
- **Remaining Mordell-class integers (`n % 840 in {1, 121, 169, 289, 361, 529}`):** `714` integers in `[2, 100000]`:
  - **Composites:** `441` integers; every one has smallest prime factor `minFac <= 313 < 840`, which lies outside `{1, 121, 169, 289, 361, 529}` and scales directly from `Mordell840`.
  - **Uncovered primes:** `273` primes (by residue mod 840: `1 -> 45`, `121 -> 50`, `169 -> 43`, `289 -> 45`, `361 -> 40`, `529 -> 50`), from `p = 1009` to `p = 99961`.
- **Denominator optimization (`notes/witnesses_100000.json`):** Searching divisor pairs of `p^2 * x^2` over a window of `120` values of `x >= ceil((p+1)/4)` produces strictly increasing solutions `1 <= x < y < z` with `max(z) = 1423899410` (attained at `p = 92401`: `(23115, 37145202, 1423899410)`), fitting comfortably inside 31-bit arithmetic.
- **End-to-end check:** Verified `4*x*y*z = n*(x*y + x*z + y*z)` for all `2 <= n <= 100,000` and strictly increasing `1 <= a < b < c` after `Distinct.lean` conversion for all `3 <= n <= 100,000`.
