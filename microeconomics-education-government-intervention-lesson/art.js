// Flat vector pictures, one for each chapter, and a small icon set. Shapes only: no outlines, no gradients, no shadows.
// A group with class "mv" moves once when the chapter opens, from the transform in --from to its place.
(function () {
  const P = "#8C50FB", K = "#332669", W = "#fff", F = "#F2AAAA", A = "#FAD7C3", C = "#BDD0FF", Y = "#FFCD00", R = "#F37468", B = "#8E5636";
  const mv = (from, origin, inner) => `<g class="mv" style="--from:${from};transform-origin:${origin}">${inner}</g>`;
  const at = (x, y, inner, more = "") => `<g transform="translate(${x} ${y})${more}">${inner}</g>`;
  const shekel = (s, c = K) => `<g transform="scale(${s})" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"><path d="M-8 8V-8h5a6 6 0 0 1 6 6v5"/><path d="M8-8V8H3a6 6 0 0 1-6-6v-5"/></g>`;
  const coin = (x, y, r = 22) => at(x, y, `<circle r="${r}" fill="${Y}"/>${shekel(r / 22)}`);
  const spark = (x, y, s, c = W) => at(x, y, `<path class="tw" d="M0-14C2.500-5 5-2.500 14 0 5 2.500 2.500 5 0 14-2.500 5-5 2.500-14 0-5-2.500-2.500-5 0-14z" fill="${c}"/>`, ` rotate(9) scale(${s})`);
  const pep = (x, y, r = 9) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${R}"/>`;
  const gov = (c) => `<path d="M0-12 13-4v3h-26v-3zM-10 2h4v7h-4zM-2 2h4v7h-4zM6 2h4v7H6zM-13 11h26v3h-26z" fill="${c}"/>`;
  const svg = (inner) => `<svg viewBox="0 0 320 240" aria-hidden="true" focusable="false">${inner}</svg>`;
  const limb = (d, c, w = 15) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const thin = (d, c = K, w = 2.6) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

  const plate = (x, what) => thin(`M${x} 74L${x - 38} 146M${x} 74L${x + 38} 146`, K, 3) + what + `<path d="M${x - 50} 144h100a50 30 0 0 1-100 0z" fill="${W}"/>`;
  const ART = [
    "",
    // The market finds its balance.
    svg(`<rect x="149" y="66" width="22" height="146" rx="11" fill="${K}"/><rect x="100" y="198" width="120" height="22" rx="11" fill="${K}"/>` +
      mv("rotate(-13deg)", "160px 70px", `<rect x="46" y="62" width="228" height="17" rx="8.500" fill="${P}"/>` +
        plate(68, `<path d="M40 144 68 92l28 52z" fill="#FFE08A"/><path d="M61 105a10 10 0 0 1 14 0l-7-13z" fill="#E9A05F"/>${pep(60, 130, 6)}${pep(76, 124, 6)}`) +
        plate(252, coin(236, 128, 17) + coin(268, 128, 17) + coin(252, 104, 17)) + `<circle cx="160" cy="70" r="17" fill="${Y}"/>`) + spark(160, 24, 1.1)),
    // Price times quantity is a rectangle.
    svg(`<rect x="62" y="34" width="110" height="168" rx="16" fill="${P}"/>` +
      mv("translateX(74px)", "0 0", `<rect x="140" y="34" width="90" height="168" rx="16" fill="${P}"/>` + [0, 1, 2].map((r) => coin(198, 66 + r * 52)).join("")) +
      [0, 1, 2].map((r) => [0, 1].map((q) => coin(94 + q * 52, 66 + r * 52)).join("")).join("") +
      limb("M52 24V210H290", K, 11) + spark(270, 60, 1.2) + spark(292, 96, 0.7)),
    // A ceiling that the price cannot pass.
    svg(`<rect x="78" y="-10" width="16" height="50" fill="${K}"/><rect x="226" y="-10" width="16" height="50" fill="${K}"/><rect x="34" y="34" width="252" height="28" rx="14" fill="${P}"/><circle cx="86" cy="48" r="5" fill="${W}"/><circle cx="234" cy="48" r="5" fill="${W}"/>` +
      mv("translateY(64px)", "0 0", at(160, 122, `<path d="M-6-54a13 13 0 0 1 12 0l30 18a13 13 0 0 1 7 11v72a13 13 0 0 1-13 13h-60a13 13 0 0 1-13-13v-72a13 13 0 0 1 7-11z" fill="${W}"/><circle cy="-30" r="8" fill="${K}"/><g transform="translate(0 20)">${shekel(2)}</g>`, " rotate(-7)")) +
      thin("M92 82l-15 13M80 114H60M228 82l15 13M240 114h20", K, 5) +
      [0, 1, 2, 3].map((n) => `<ellipse cx="${97 + n * 42}" cy="214" rx="17" ry="22" fill="${[F, W, A, W][n]}"/>`).join("") + `<rect x="62" y="212" width="196" height="60" rx="14" fill="${K}"/>`),
    // The government takes a slice.
    svg(`<circle cx="142" cy="130" r="104" fill="${W}"/><path d="M142 130 227 107.200A88 88 0 1 1 179.200 50.200z" fill="#E9A05F"/><path d="M142 130 212.500 111.100A73 73 0 1 1 172.900 63.800z" fill="#FFE08A"/>` +
      pep(108, 92) + pep(96, 140) + pep(136, 172) + pep(180, 158) + pep(140, 78, 7) + pep(118, 122, 6) + pep(160, 130, 6) +
      mv("translate(-34px,32px)", "0 0", at(34, -32, `<path d="M142 130 227 107.200A88 88 0 0 0 179.200 50.200z" fill="#E9A05F"/><path d="M142 130 212.500 111.100A73 73 0 0 0 172.900 63.800z" fill="#FFE08A"/>` + pep(180, 98) + at(222, 66, `<circle r="25" fill="${P}"/>${gov(W)}`)))),
    // Two people carry the tax, and it leans toward one of them.
    svg(limb("M50 170l-6 66M74 170l4 66", K, 17) + `<path d="M34 116a28 28 0 0 1 56 0v62H34z" fill="${W}"/><circle cx="62" cy="66" r="22" fill="#C98A62"/><path d="M40 54c-14-6-8-28 8-24 6-14 26-14 31 0 15-3 19 18 5 24v8H40z" fill="${W}"/>` +
      thin("M66 68q4-4 8 0M54 68q4-4 8 0M58 77q7 6 14 0") +
      limb("M250 172l-12 64M272 172l10 64", P, 17) + `<path d="M232 122a28 28 0 0 1 56 0v58h-56z" fill="${K}"/><circle cx="252" cy="76" r="22" fill="#F0B48F"/><path d="M230 74c-4-26 20-36 36-26 18 2 22 24 10 40-4-10-10-16-18-18-10 0-20 0-28 4z" fill="#7A3B1E"/>` +
      thin("M238 80l7 2M252 82l7-2M242 91q5-4 10 0") + thin("M284 52l11-7M288 66h13", K, 3.500) +
      `<rect x="78" y="136" width="164" height="13" rx="6.500" fill="${K}"/>` + limb("M66 122l24 20", "#C98A62", 14) + limb("M254 130l-24 13", "#F0B48F", 14) +
      mv("translateX(-52px)", "0 0", `<path d="M162 136c-14-30 0-48 18-56h16c18 8 32 26 18 56z" fill="${P}"/><path d="M176 82c-4-10-8-12-10-18h44c-2 6-6 8-10 18z" fill="${P}"/><rect x="172" y="78" width="32" height="8" rx="4" fill="${Y}"/>${at(188, 111, shekel(1.25, W))}`)),
    // Black bread gets a coin from the government.
    svg(`<path d="M44 214c-12-10-16-36-10-60 8-32 38-46 126-46s118 14 126 46c6 24 2 50-10 60z" fill="${B}"/><path d="M34 160c-8 24-2 44 10 54h34c-12-12-16-34-8-58 6-20 18-30 34-40-42 4-62 18-70 44z" fill="${A}"/>` +
      limb("M132 128l-16 34M178 126l-16 34M224 130l-16 34", A, 10) +
      mv("translateY(-76px)", "0 0", coin(186, 66, 34)) + thin("M140 58l-13-7M136 80h-14M232 58l13-7M236 80h14", W, 5) + spark(66, 66, 1.3) + spark(286, 100, 0.8)),
    // Cards for the exam.
    svg(mv("rotate(16deg)", "150px 230px", at(92, 128, `<rect x="-52" y="-72" width="104" height="144" rx="20" fill="${F}"/>${thin("M-26-34h52M-26-12h36", K, 6)}`, " rotate(-16)")) +
      mv("rotate(-16deg)", "170px 230px", at(228, 128, `<rect x="-52" y="-72" width="104" height="144" rx="20" fill="${C}"/><path d="M-6 6l12 13 24-29" fill="none" stroke="${K}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>`, " rotate(16)")) +
      at(160, 120, `<rect x="-56" y="-78" width="112" height="156" rx="22" fill="${W}"/><path d="M-20-22a21 21 0 1 1 31 19c-8 5-11 9-11 18" fill="none" stroke="${P}" stroke-width="13" stroke-linecap="round"/><circle cy="38" r="8.500" fill="${P}"/>`) + spark(42, 40, 1.1, Y) + spark(282, 34, 0.8, Y)),
  ];
  const i = (inner) => `<svg viewBox="-16 -16 32 32" aria-hidden="true" focusable="false">${inner}</svg>`;
  const ICON = {
    buyer: i(`<path d="M-12-2h24l-3 12a3 3 0 0 1-3 2H-6a3 3 0 0 1-3-2z" fill="${K}"/><path d="M-6-3 0-12l6 9" fill="none" stroke="${K}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`),
    maker: i(`<path d="M-8 2c-8-2-5-13 2-11 3-6 9-6 12 0 7-2 10 9 2 11v3H-8zM-8 8H8v4H-8z" fill="${K}"/>`),
    ok: i(`<path d="M-7 1l5 5L8-6" fill="none" stroke="${K}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`),
    no: i(`<path d="M-6-6 6 6M6-6-6 6" fill="none" stroke="${K}" stroke-width="4" stroke-linecap="round"/>`),
    spark: i(`<path class="tw" d="M0-14C2.500-5 5-2.500 14 0 5 2.500 2.500 5 0 14-2.500 5-5 2.500-14 0-5-2.500-2.500-5 0-14z" fill="currentColor"/>`),
  };
  globalThis.ART = ART; globalThis.ICON = ICON;
})();
