// The numbers of the lesson. One source for the site and for the videos.
// Every curve is a function from price to quantity.
(function () {
  const bisect = (f, lo, hi) => {
    for (let i = 0; i < 60; i++) {
      const m = (lo + hi) / 2;
      if (f(lo) * f(m) <= 0) hi = m; else lo = m;
    }
    return (lo + hi) / 2;
  };
  const cross = (d, s, lo, hi) => {
    const p = bisect((x) => d(x) - s(x), lo, hi);
    return { p, q: d(p) };
  };

  // Pizza: the class example, 80 pizzas at 30 shekels. Demand is unit elastic.
  const pizza = {
    P0: 30, q0: 80, maxQ: 140, maxP: 60, tax: 20,
    D: (p) => 2400 / p,
    S: (p) => 80 + 1.75 * (p - 30) - 0.025 * (p - 30) ** 2,
  };
  pizza.S1 = (p) => pizza.S(p - pizza.tax);

  // Black bread: maximum price 8 and a subsidy that closes the shortage.
  const bread = {
    P0: 10, q0: 100, maxQ: 180, maxP: 20, cap: 8, sub: 6,
    D: (p) => 100 * (10 / p) ** (Math.log(1.4) / Math.log(1.25)),
    S: (p) => 100 + (35 / 3) * (p - 10) - (5 / 12) * (p - 10) ** 2,
  };
  bread.S1 = (p) => bread.S(p + bread.sub);

  // Eggs: minimum price 24, the government buys the surplus.
  const eggs = {
    P0: 20, q0: 50, maxQ: 90, maxP: 40, floor: 24,
    D: (p) => 50 * (20 / p) ** (Math.log(1.25) / Math.log(1.2)),
    S: (p) => 50 + 2.75 * (p - 20) - 0.0625 * (p - 20) ** 2,
  };

  // Tax burden with straight lines, as drawn in class. d is the steepness of demand.
  const burden = (d, t = 20) => {
    const dq = t / (d + 0.5), q1 = 80 - dq, P1 = 30 + d * dq, P2 = P1 - t;
    const eta = (dq / ((80 + q1) / 2)) / ((P1 - 30) / ((30 + P1) / 2));
    return { q1, P1, P2, eta, consumer: (P1 - 30) * q1, producer: (30 - P2) * q1, spend: P1 * q1 };
  };

  globalThis.MODEL = { pizza, bread, eggs, burden, cross, bisect };
})();
