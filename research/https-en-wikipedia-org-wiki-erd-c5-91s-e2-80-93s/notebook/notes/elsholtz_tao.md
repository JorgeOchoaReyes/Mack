# Wikipedia & Elsholtz–Tao (2013) Notes: Bounds, Signed Relaxation, and Prime Parametrization

Sources read directly in full:
1. Wikipedia, *Erdős–Straus conjecture* (`https://en.wikipedia.org/wiki/Erd%C5%91s%E2%80%93Straus_conjecture`).
2. Terence Tao, *On the number of solutions to $4/p = 1/n_1 + 1/n_2 + 1/n_3$*, What's New (July 7, 2011).
3. Christian Elsholtz & Terence Tao, *Counting the number of solutions to the Erdős–Straus equation on unit fractions*, J. Aust. Math. Soc. **94**(1) (2013), 50–105 (`arXiv:1107.1010v6`, Sections 1–2).

---

## 1. Denominator Bounds, Solution Finiteness, and Decidability (`ErdosStraus/SolutionBounds.lean`)

For any $n \in \mathbb{N}$ and ordered positive integers $0 < x \le y \le z$ satisfying
$$\frac{4}{n} = \frac{1}{x} + \frac{1}{y} + \frac{1}{z} \quad \Longleftrightarrow \quad 4xyz = n(xy + xz + yz) \text{ (for } n > 0\text{)}:$$

1. **No solution for $n = 0$ or $n = 1$:**
   - At $n = 0$: $(4 / 0 : \mathbb{Q}) = 0$, whereas $1/x + 1/y + 1/z > 0$.
   - At $n = 1$ ($f(1) = 0$, Elsholtz–Tao Section 1): $1/x + 1/y + 1/z \le 3 < 4/1$.
2. **Sharp ordered bounds ($n \ge 1$, $0 < x \le y \le z$):**
   - **Smallest denominator $x$:** Since $xy + xz + yz \le 3yz$ and $yz < xy + xz + yz$, clearing denominators gives
     $$n < 4x \le 3n.$$
     (At $n = 1$, $1 < 4x \le 3$ is impossible, immediately recovering $f(1) = 0$.)
   - **Middle denominator $y$:** Rewriting $4xyz = n(xy + xz + yz)$ as $(4x - n)yz = nx(y + z)$ and using $z < y + z \le 2z$ gives
     $$nx < (4x - n)y \le 2nx.$$
     Since $4x - n \ge 1$ and $4x \le 3n$, this yields $y \le 2nx$ and $2y \le 3n^2$.
   - **Largest denominator $z$:** Rewriting as $(4xy - n(x + y))z = nxy$ shows $1 \le 4xy - n(x + y)$, $z$ is uniquely determined by $(n, x, y)$, and
     $$z \le nxy, \qquad 8z \le 9n^4.$$
     (Sharpness: at $n = 3$, $(x, y, z) = (1, 4, 12)$ achieves $4x - n = 1$, $4xy - n(x + y) = 1$, and $z = nxy = 12$ with equality.)
3. **Unordered global bound, finiteness, and decidability:**
   - Sorting any positive triple $(x, y, z)$ shows every unordered solution $(x, y, z) \in \mathbb{N}^3$ satisfies $8x \le 9n^4$, $8y \le 9n^4$, $8z \le 9n^4$ (hence $x, y, z \le 2n^4$).
   - Consequently, for **every** $n \in \mathbb{N}$, the solution set
     $$\{(x, y, z) \in \mathbb{N}^3 \mid 0 < x \wedge 0 < y \wedge 0 < z \wedge (4 : \mathbb{Q}) / n = 1/x + 1/y + 1/z\}$$
     is finite (`Set.Finite`), so the Elsholtz–Tao counting function $f(n)$ is well-defined and both `ErdosStrausSol` and `ErdosStrausDistinctSol` are decidable (`DecidablePred`).

---

## 2. Signed Unit-Fraction Relaxation (`ErdosStraus/SignedUnitFractions.lean`)

Wikipedia Section 2.2 (*Negative-number solutions*, citing Sierpiński and Jaroma 2004) highlights why positivity of all three unit fractions is essential to the hardness of the Erdős–Straus conjecture:

1. **Universal odd-denominator identity with one negative term ($n = 2k + 1 \ge 3$):**
   $$\frac{4}{n} = \frac{1}{(n - 1)/2} + \frac{1}{(n + 1)/2} - \frac{1}{n(n - 1)(n + 1)/4}.$$
   Writing $n = 2k + 1$ with $k \ge 1$, the denominators are $(x, y, z) = (k, k + 1, k(k + 1)(2k + 1))$, which satisfy $1 \le x < y < z$ and
   $$\frac{1}{k} + \frac{1}{k + 1} - \frac{1}{k(k + 1)(2k + 1)} = \frac{(2k + 1)^2 - 1}{k(k + 1)(2k + 1)} = \frac{4k(k + 1)}{k(k + 1)(2k + 1)} = \frac{4}{2k + 1}.$$
   Crucially, this single rational-polynomial identity works for **all** odd $n \ge 3$—including odd squares $n = m^2$ and Mordell's six residue classes $\{1, 121, 169, 289, 361, 529\} \pmod{840}$—bypassing Schinzel's obstruction once one negative unit fraction is allowed.
2. **Even denominators and exact boundary classification:**
   - For $n = 2k \ge 4$ ($k \ge 2$): $(x, y, z) = (k, k + 1, k(k + 1))$ satisfies $1 \le x < y < z$ with **all positive** signs $\frac{4}{2k} = \frac{1}{k} + \frac{1}{k+1} + \frac{1}{k(k+1)}$.
   - Even stronger, if we require **specifically** the form $\frac{4}{n} = \frac{1}{x} + \frac{1}{y} - \frac{1}{z}$ with strictly increasing $1 \le x < y < z$:
     - For $n = 2k \ge 6$ ($k \ge 3$): $(x, y, z) = (k - 1, k, k(k - 1))$ satisfies $2 \le x < y < z$ and $\frac{1}{k-1} + \frac{1}{k} - \frac{1}{k(k-1)} = \frac{2(k-1)}{k(k-1)} = \frac{2}{k} = \frac{4}{2k}$.
     - At $n = 4$: $\frac{4}{4} = 1$ has repeated solution $\frac{1}{1} + \frac{1}{2} - \frac{1}{2}$, **no** distinct solution of the form $\frac{1}{x} + \frac{1}{y} - \frac{1}{z}$ (since $x = 1 \implies y = z$, while $2 \le x < y \implies \frac{1}{x} + \frac{1}{y} - \frac{1}{z} < \frac{5}{6} < 1$), and positive distinct solution $\frac{1}{2} + \frac{1}{3} + \frac{1}{6}$.
   - At $n = 2$: $\frac{4}{2} = 2$ has **no** distinct signed solution $\frac{\varepsilon_1}{x} + \frac{\varepsilon_2}{y} + \frac{\varepsilon_3}{z}$ for any signs $\varepsilon_i \in \{-1, 1\}$ and $1 \le x < y < z$ (since $|\sum \varepsilon_i / x_i| \le 1 + \frac{1}{2} + \frac{1}{3} = \frac{11}{6} < 2$).
   - At $n = 1$: $\frac{4}{1} = 4$ has **no** signed 3-term unit fraction representation even with repetitions ($|\sum \varepsilon_i / x_i| \le 3 < 4$).
   - **Complete theorem:** A strictly increasing signed decomposition $\frac{4}{n} = \frac{\varepsilon_1}{x} + \frac{\varepsilon_2}{y} + \frac{\varepsilon_3}{z}$ ($\varepsilon_i \in \{-1, 1\}$, $1 \le x < y < z$) exists **if and only if $n \ge 3$** (in fact with $\varepsilon_1 = \varepsilon_2 = 1$).

---

## 3. Elsholtz–Tao Prime Parametrization (`ErdosStraus/ElsholtzTaoParam.lean`)

From Elsholtz & Tao (2013, Section 2: Propositions 2.2, 2.3, 2.6, 2.7, Lemma 2.8, Remark 2.9, Proposition 2.11) and Tao's July 7, 2011 blog post (Lemma 2):

1. **Exact coordinate parametrizations (Propositions 2.2 & 2.6):**
   - **Type I ($n \mid x$, $\gcd(n, y) = \gcd(n, z) = 1$):** $(x, y, z)$ is a Type I solution for $n \ge 1$ iff there exist $a, b, c, d > 0$ with $\gcd(\gcd(a, b), c) = 1$ and $\gcd(n, abcd) = 1$ such that
     $$(x, y, z) = (abdn,\; acd,\; bcd) \quad \text{and} \quad 4abcd = na + nb + c$$
     (whence $c \mid a + b$; setting $e = (a + b)/c$, we get $4abd = ne + 1$).
   - **Type II ($\gcd(n, x) = 1$, $n \mid y$, $n \mid z$):** $(x, y, z)$ is a Type II solution for $n \ge 1$ iff there exist $a, b, c, d > 0$ with $\gcd(\gcd(a, b), c) = 1$ and $\gcd(n, abd) = 1$ such that
     $$(x, y, z) = (abd,\; acdn,\; bcdn) \quad \text{and} \quad 4abcd = a + b + nc$$
     (whence $c \mid a + b$; setting $e = (a + b)/c$, we get $4abd = n + e$).
2. **Divisibility characterization for odd primes (Tao Blog Lemma 2 / Wikipedia Section 4.3):**
   For every odd prime $p$, `ErdosStrausSol p` holds **if and only if** there exist positive integers $a, b, e > 0$ with $\gcd(a, b) = 1$ and $e \mid (a + b)$ such that
   $$4ab \mid (p e + 1) \quad \text{or} \quad 4ab \mid (p + e).$$
   - *Automatic coprimality in Type II for prime $p$:* If $\gcd(a, b) = 1$, $e \mid (a + b)$, and $p + e = 4abd$:
     - $p \nmid ab$: if $p \mid ab$, then $p \mid 4abd - p = e \mid a + b$, forcing $p \mid a$ and $p \mid b$, contradicting $\gcd(a, b) = 1$.
     - $p \nmid d$: since $a, b \ge 1$, $(a - 1)(b - 1) \ge 0 \implies e \le a + b \le ab + 1 \le 2ab$, so $p + e \le p + 2ab < 4abp$ (as $4abp - p - 2ab = (2ab - 1)p + 2ab(p - 1) > 0$ for $p \ge 2$), whence $d < p$ and $p \nmid d$.
   - *Modular corollary (Wikipedia Section 4.3):* Whenever $\gcd(a, b) = 1$ and $e$ is an odd divisor of $a + b$, any $n \ge 2$ satisfying $n \cdot e \equiv -1 \pmod{4ab}$ (i.e. $4ab \mid ne + 1$) or $n \equiv -e \pmod{4ab}$ with $n + e > 0$ (i.e. $4ab \mid n + e$) satisfies `ErdosStrausSol n` via the explicit witnesses
     - Type I ($4abd = ne + 1$, $ce = a + b$): $(x, y, z) = (abdn,\; acd,\; bcd)$.
     - Type II ($4abd = n + e$, $ce = a + b$): $(x, y, z) = (abd,\; acdn,\; bcdn)$.
3. **Prime structural properties (Remark 2.9 & Proposition 2.11):**
   For every prime $p$ and every positive solution $\frac{4}{p} = \frac{1}{x} + \frac{1}{y} + \frac{1}{z}$:
   - **Largest denominator property (Remark 2.9):** $p \mid \max(x, \max(y, z))$.
     (At $p = 2$, $(1, 2, 2)$ up to permutation has max $2$; for odd prime $p$, in Type I with $y \le z$ Lemma 2.8 gives $y \le z < x$ with $p \mid x$, and in Type II with $y \le z$ we have $a < p \le cp$ so $x = abd < bcdp = z$ with $p \mid z$.)
   - **Square-free $p$-valuation (Proposition 2.11):** If $p \ge 3$ is an odd prime, none of $x, y, z$ is divisible by $p^2$ ($\neg (p^2 \mid x) \wedge \neg (p^2 \mid y) \wedge \neg (p^2 \mid z)$).
     (Proof: in Type I, $\gcd(p, abcd) = 1$; in Type II, $\gcd(p, abd) = 1$, and if $p \mid c$ then $p^2 \mid y, z$, so $\frac{1}{y} + \frac{1}{z} \le \frac{2}{p^2}$, forcing $\frac{4}{p} - \frac{2}{p^2} \le \frac{1}{x} < \frac{4}{p}$, i.e., $(4p - 2)x \le p^2 < 4px$, so $4p^2 - 2p \ge (4p - 2)(4x) \ge 
     (4p - 2)(p + 1) = 4p^2 + 2p - 2$, absurd since $4p > 2$!)
