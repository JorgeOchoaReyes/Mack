# Literature Notes: The Erdős–Straus Conjecture

## 1. Statement and Equivalent Formulations

- **Conjecture (Erdős & Straus, 1948; Obláth, 1950; Erdős Problem #242):**
  For every integer $n \ge 2$, there exist positive integers $x, y, z \ge 1$ such that
  $$\frac{4}{n} = \frac{1}{x} + \frac{1}{y} + \frac{1}{z}.$$
- **Polynomial / Diophantine form:**
  For positive integers $n, x, y, z \ge 1$, the rational equation $\frac{4}{n} = \frac{1}{x} + \frac{1}{y} + \frac{1}{z}$ is equivalent to
  $$4xyz = n(xy + xz + yz).$$
- **Strictly distinct denominators ($n \ge 3$):**
  In Google DeepMind's `formal-conjectures` (`Erdos242.erdos_242`) and `erdosproblems.com/242`, the conjecture is stated for $n > 2$ with strictly increasing positive integers $1 \le x < y < z$.
  - For $n = 2$, the unique positive solution up to permutation is $\frac{4}{2} = \frac{1}{1} + \frac{1}{2} + \frac{1}{2}$, which requires a repeated denominator.
  - For every $n \ge 3$, Eppstein (1995) and Graham (2013) show that any positive solution $(x, y, z)$ can be transformed into one with pairwise distinct positive denominators via the identity $\frac{1}{2r} + \frac{1}{2r} = \frac{1}{r+1} + \frac{1}{r(r+1)}$ (for even repeated denominators, or $\frac{1}{r}$ when reducing term count) and $\frac{1}{2r+1} + \frac{1}{2r+1} = \frac{1}{r+1} + \frac{1}{(r+1)(2r+1)}$ (for odd repeated denominators).

## 2. Current Status (Open)

- **Open problem:** As of late 2026, the Erdős–Straus conjecture remains **open** (`erdosproblems.com/242`, active research preprints through November 2026).
- **Computational verification:**
  - Obláth (1950): $n \le 10^5$.
  - Swett (1999): $n \le 10^{14}$.
  - Salez (2014): $n \le 10^{17}$.
  - Mihnea & Bogdan (2025, `arXiv:2509.00128`): $n \le 10^{18}$.
- **Exceptional set bounds (natural density zero):**
  - Vaughan (1970) proved that the number of counterexamples $n \le N$ is at most $N \exp(-c (\log N)^{2/3})$ for some $c > 0$.
  - Dahan (Nov 2026 preprint, `arXiv:2611.08717`) claims an improvement of the exponent from $2/3$ to $5/7$, bounding $|E(N)| \ll N \exp(-c'(\log N)^{5/7}/(\log\log N)^{2/7})$.
- **Counting solutions:**
  - Elsholtz & Tao (2013) proved that the sum of solution counts over primes $p \le N$ satisfies $N (\log N)^2 \ll \sum_{p \le N} f(p) \ll N (\log N)^2 \log\log N$. Because the average number of solutions grows polylogarithmically rather than polynomially, the circle method faces a fundamental barrier.
  - OEIS `A073101` tabulates the number of strictly increasing solutions $0 < x < y < z$ for $n \ge 1$: $0, 0, 1, 1, 2, 5, 5, 6, 4, 9, 7, 15, \dots$.
- **Brauer–Manin obstruction:**
  - Bright & Loughran (2020, *Bull. LMS*, `arXiv:1908.02526`) proved there is no Brauer–Manin obstruction to the existence of solutions.

## 3. Standard Reductions and Mordell's Theorem

1. **Scaling and Prime Reduction:**
   If $\frac{4}{d} = \frac{1}{x} + \frac{1}{y} + \frac{1}{z}$, then for any $m \ge 1$, $\frac{4}{md} = \frac{1}{mx} + \frac{1}{my} + \frac{1}{mz}$. Since every integer $n \ge 2$ has a prime divisor $p \mid n$, the conjecture holds for all $n \ge 2$ (or all $2 \le n \le N$) if and only if it holds for all primes $p$ (or all primes $p \le N$).
2. **Mordell's Modulo-840 Theorem (Mordell, 1967/1969):**
   Explicit parametric identities solve $\frac{4}{n} = \frac{1}{x} + \frac{1}{y} + \frac{1}{z}$ for:
   - Multiples of $2, 3, 5, 7$ (by scaling base solutions for $2, 3, 5, 7$),
   - $n \equiv 2 \pmod 3$,
   - $n \equiv 3 \pmod 4$,
   - $n \equiv 5 \pmod 8$,
   - $n \equiv 2, 3 \pmod 5$,
   - $n \equiv 3, 5, 6 \pmod 7$.
   By the Chinese Remainder Theorem ($840 = 8 \times 3 \times 5 \times 7$), the only uncovered residue classes modulo $840$ satisfy $n \equiv 1 \pmod 8$, $n \equiv 1 \pmod 3$, $n \equiv 1, 4 \pmod 5$, and $n \equiv 1, 2, 4 \pmod 7$. There are $1 \times 1 \times 2 \times 3 = 6$ such classes:
   $$n \equiv 1, 121, 169, 289, 361, 529 \pmod{840},$$
   which are precisely the squares of units modulo $840$ ($1^2, 11^2, 13^2, 17^2, 19^2, 23^2$). The smallest prime in any of these 6 classes is $p = 1009$ ($1009 = 840 + 169$).
3. **Mordell / Elsholtz–Tao Square Obstruction:**
   For a prime $p$, every solution to $\frac{4}{p} = \frac{1}{x} + \frac{1}{y} + \frac{1}{z}$ has either exactly one denominator divisible by $p$ (Type I) or two denominators divisible by $p$ (Type II), never all three (for odd $p$). Elsholtz & Tao (2013) and Mordell (1967) show via quadratic reciprocity / Jacobi symbols that when $n = m^2$ is an odd perfect square, **no** primitive Type I or Type II decomposition exists (where one or two of $x, y, z$ are divisible by $n$ and the remaining denominator(s) are coprime to $n$). Consequently, no finite covering system of polynomial modular identities can resolve all residue classes.
4. **Signed Unit-Fraction Relaxation (Jaroma, 2004):**
   If negative unit fractions are allowed, every odd $n \ge 3$ satisfies
   $$\frac{4}{n} = \frac{1}{(n-1)/2} + \frac{1}{(n+1)/2} - \frac{1}{n(n-1)(n+1)/4}.$$

## 4. Key Sources

- P. Erdős (1950), "Az $1/x_1 + 1/x_2 + \dots + 1/x_n = a/b$ egyenlet egész számú megoldásairól", *Mat. Lapok* 1, 192–210.
- R. Obláth (1950), "Sur l'équation diophantienne $4/n = 1/x_1 + 1/x_2 + 1/x_3$", *Mathesis* 59, 308–316.
- L. J. Mordell (1969), *Diophantine Equations*, Academic Press, pp. 287–290.
- R. C. Vaughan (1970), "On a problem of Erdős, Straus and Schinzel", *Mathematika* 17, 193–198.
- D. Eppstein (1995), "Ten algorithms for Egyptian fractions", *Mathematica in Education and Research* 4(2), 5–15.
- C. Elsholtz & T. Tao (2013), "Counting the number of solutions to the Erdős–Straus equation on unit fractions", *J. Aust. Math. Soc.* 94(1), 50–105; Terence Tao blog post (July 7, 2011).
- T. F. Bloom, Erdős Problem #242 (`https://www.erdosproblems.com/242`) and DeepMind `formal-conjectures` (`FormalConjectures/ErdosProblems/242.lean`).
