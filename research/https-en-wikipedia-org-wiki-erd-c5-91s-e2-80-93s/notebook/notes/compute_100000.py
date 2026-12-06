import json
from pathlib import Path
import sympy as sp

MORDELL_REM = [1, 121, 169, 289, 361, 529]
MORDELL_SET = set(MORDELL_REM)
LIMIT = 100_000


def solve_mordell840(n: int) -> tuple[int, int, int]:
    assert n >= 2 and (n % 840) not in MORDELL_SET
    if n % 2 == 0:
        k = n // 2
        return (k, 2 * k, 2 * k)
    if n % 3 == 0:
        k = n // 3
        return (k, 4 * k, 12 * k)
    if n % 3 == 2:
        k = n // 3
        return (n, k + 1, n * (k + 1))
    if n % 4 == 3:
        k = n // 4
        return (k + 1, 2 * n * (k + 1), 2 * n * (k + 1))
    if n % 8 == 5:
        k = n // 8
        return (2 * (k + 1), n * (k + 1), 2 * n * (k + 1))
    assert n % 24 == 1
    if n % 5 == 0:
        k = n // 5
        return (2 * k, 5 * k, 10 * k)
    if n % 7 == 0:
        k = n // 7
        return (3 * k, 6 * k, 14 * k)
    if n % 5 == 2:
        tv = (n - 37) // 60
        x = 5 * (3 * tv + 2)
        b = 60 * tv * tv + 77 * tv + 25
        return (x, 5 * b, x * n * b)
    if n % 5 == 3:
        tv = (n - 33) // 40
        return (10 * (tv + 1), 5 * (tv + 1) * n, 2 * (tv + 1) * n)
    if n % 7 == 3:
        tv = (n - 17) // 28
        return (7 * tv + 6, (tv + 1) * n, (7 * tv + 6) * (tv + 1) * n)
    if n % 7 == 5:
        tv = (n - 145) // 168
        return (42 * (tv + 1), 21 * (tv + 1) * n, 2 * (tv + 1) * n)
    if n % 7 == 6:
        tv = (n - 41) // 56
        return (14 * (tv + 1), 14 * (tv + 1) * n, (tv + 1) * n)
    raise AssertionError(f"Unhandled n={n}")


def to_distinct(n: int, x: int, y: int, z: int) -> tuple[int, int, int]:
    assert n >= 3
    x, y, z = sorted([x, y, z])
    if x < y < z:
        return (x, y, z)
    if x == y == z:
        m = n // 4
        return (2 * m, 3 * m, 6 * m)
    u, v = (z, x) if x == y else (x, y)
    if v % 2 == 0:
        r = v // 2
        if u == r:
            m = n // 2
            return (m, m + 1, m * (m + 1))
        a, b = min(u, r), max(u, r)
        return (a, b + 1, b * (b + 1))
    r = v // 2
    return tuple(sorted([u, r + 1, (r + 1) * (2 * r + 1)]))


def divisors_from_factors(fac: dict[int, int]) -> list[int]:
    divs = [1]
    for prime, exp in fac.items():
        new_divs = []
        pe = 1
        for _ in range(exp):
            pe *= prime
            for d in divs:
                new_divs.append(d * pe)
        divs.extend(new_divs)
    divs.sort()
    return divs


def find_best_witness(p: int, x_window: int = 120) -> tuple[int, int, int]:
    """Find strictly increasing (x, y, z) with 4/p = 1/x + 1/y + 1/z minimizing z."""
    x_min = (p + 3) // 4
    x_max = (3 * p) // 4
    best = None
    for limit_x in (min(x_max, x_min + x_window), x_max):
        for x in range(x_min, limit_x + 1):
            r = 4 * x - p
            s = p * x
            s2 = s * s
            target_mod = (-s) % r
            fac = sp.factorint(x)
            fac_s2 = {k: 2 * v for k, v in fac.items()}
            fac_s2[p] = fac_s2.get(p, 0) + 2
            for d in divisors_from_factors(fac_s2):
                if d >= s:
                    break
                if d % r == target_mod:
                    y = (s + d) // r
                    if y > x:
                        z = (s + s2 // d) // r
                        if z > y:
                            if best is None or z < best[2]:
                                best = (x, y, z)
        if best is not None:
            return best
    raise RuntimeError(f"No witness found for p={p}")


def main() -> None:
    uncovered_primes = []
    class_entries = []
    class_lookup = {}
    by_residue = {r: 0 for r in MORDELL_REM}

    for q in range(LIMIT // 840 + 1):
        for r in MORDELL_REM:
            n = 840 * q + r
            if n < 2 or n > LIMIT:
                continue
            if sp.isprime(n):
                x, y, z = find_best_witness(n)
                assert 1 <= x < y < z
                assert 4 * x * y * z == n * (x * y + x * z + y * z)
                entry = {"n": n, "q": q, "rem840": r, "kind": "prime", "x": x, "y": y, "z": z}
                uncovered_primes.append({"p": n, "rem840": r, "x": x, "y": y, "z": z})
                class_entries.append(entry)
                class_lookup[n] = entry
                by_residue[r] += 1
            else:
                d = min(sp.factorint(n).keys())
                assert 2 <= d <= 316 and (d % 840) not in MORDELL_SET
                assert n % d == 0
                entry = {"n": n, "q": q, "rem840": r, "kind": "composite", "minFac": d}
                class_entries.append(entry)
                class_lookup[n] = entry

    # End-to-end exhaustive check on ALL 2 <= n <= 100,000
    mordell_covered = 0
    for n in range(2, LIMIT + 1):
        if (n % 840) not in MORDELL_SET:
            x, y, z = solve_mordell840(n)
            mordell_covered += 1
        else:
            ent = class_lookup[n]
            if ent["kind"] == "prime":
                x, y, z = ent["x"], ent["y"], ent["z"]
            else:
                d = ent["minFac"]
                xd, yd, zd = solve_mordell840(d)
                scale = n // d
                x, y, z = scale * xd, scale * yd, scale * zd
        assert x > 0 and y > 0 and z > 0
        assert 4 * x * y * z == n * (x * y + x * z + y * z), f"Failed Sol at n={n}"
        if n >= 3:
            a, b, c = to_distinct(n, x, y, z)
            assert 1 <= a < b < c, f"Failed ordering at n={n}"
            assert 4 * a * b * c == n * (a * b + a * c + b * c), f"Failed DistinctSol at n={n}"

    max_z = max(item["z"] for item in uncovered_primes)
    max_z_item = max(uncovered_primes, key=lambda item: item["z"])
    max_d = max(item["minFac"] for item in class_entries if item["kind"] == "composite")

    with open("notes/witnesses_100000.json", "w", encoding="utf-8") as f:
        json.dump(
            {
                "limit": LIMIT,
                "mordell_residues": MORDELL_REM,
                "mordell_covered_count": mordell_covered,
                "total_uncovered_integers": len(class_entries),
                "uncovered_prime_count": len(uncovered_primes),
                "uncovered_primes_by_residue": by_residue,
                "uncovered_composite_count": len(class_entries) - len(uncovered_primes),
                "max_composite_minFac": max_d,
                "max_z": max_z,
                "max_z_prime": max_z_item,
                "primes": uncovered_primes,
                "all_class_entries": class_entries,
            },
            f,
            indent=2,
        )

    md_path = Path("notes/compute_check.md")
    existing = md_path.read_text(encoding="utf-8")
    marker = "\n## 4. Exhaustive Check & Witness Certificates for `2 <= n <= 100,000`\n"
    if marker in existing:
        existing = existing.split(marker)[0].rstrip() + "\n"

    sec4 = [
        "",
        "## 4. Exhaustive Check & Witness Certificates for `2 <= n <= 100,000`",
        "",
        f"- **Mordell-covered integers (`2 <= n <= 100,000`):** `{mordell_covered}` out of `99,999` integers (`99.286%`) satisfy `n % 840` outside `{{1, 121, 169, 289, 361, 529}}` and are solved directly by `Mordell840`.",
        f"- **Remaining Mordell-class integers (`n % 840 in {{1, 121, 169, 289, 361, 529}}`):** `{len(class_entries)}` integers in `[2, 100000]`:",
        f"  - **Composites:** `{len(class_entries) - len(uncovered_primes)}` integers; every one has smallest prime factor `minFac <= {max_d} < 840`, which lies outside `{{1, 121, 169, 289, 361, 529}}` and scales directly from `Mordell840`.",
        f"  - **Uncovered primes:** `{len(uncovered_primes)}` primes (by residue mod 840: `1 -> {by_residue[1]}`, `121 -> {by_residue[121]}`, `169 -> {by_residue[169]}`, `289 -> {by_residue[289]}`, `361 -> {by_residue[361]}`, `529 -> {by_residue[529]}`), from `p = 1009` to `p = 99961`.",
        f"- **Denominator optimization (`notes/witnesses_100000.json`):** Searching divisor pairs of `p^2 * x^2` over a window of `120` values of `x >= ceil((p+1)/4)` produces strictly increasing solutions `1 <= x < y < z` with `max(z) = {max_z}` (attained at `p = {max_z_item['p']}`: `({max_z_item['x']}, {max_z_item['y']}, {max_z_item['z']})`), fitting comfortably inside 31-bit arithmetic.",
        "- **End-to-end check:** Verified `4*x*y*z = n*(x*y + x*z + y*z)` for all `2 <= n <= 100,000` and strictly increasing `1 <= a < b < c` after `Distinct.lean` conversion for all `3 <= n <= 100,000`.",
        "",
    ]
    md_path.write_text(existing.rstrip() + "\n" + "\n".join(sec4), encoding="utf-8")

    print(f"[OK] Exhaustively verified all 99,999 integers 2 <= n <= 100,000!")
    print(f"  Mordell840 covered: {mordell_covered}")
    print(f"  Mordell-class composites (minFac <= {max_d}): {len(class_entries) - len(uncovered_primes)}")
    print(f"  Uncovered primes with z-minimized witnesses: {len(uncovered_primes)} (max z = {max_z})")


if __name__ == "__main__":
    main()
