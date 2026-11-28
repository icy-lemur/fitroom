/* Fit Room: outfit scoring, out of 100.
   You wear a quarter-zip over a tucked polo every day, so the layer and the pants carry the
   look and the polo mostly shows as a collar in the V. Office days score five parts:
     quarter-zip and pants 35, collar 25, polo and pants 15 (for when the layer comes off),
     light and dark balance 15, details 10.
   WFH days score the top only: collar 65, layer on camera 35.
   Grades are straight letters: A 90+, B 80s, C 70s, D 60s, F below. */
(function (FR) {
  'use strict';

  FR.GOOD = 80;      /* office floor: the planner only goes lower when nothing else works */
  FR.WFH_FLOOR = 75;
  FR.floorFor = (s) => (FR.isWfh(s) ? FR.WFH_FLOOR : FR.GOOD);

  /* Quarter-zip (rows) over pants (columns), out of 35. */
  const QP = {
    oat: { black: [31, 'Cream over black is sharp'], tan: [22, 'Tonal neutrals, soft but a little washed out'], navy: [35, 'Cream over navy is a standout'], grey: [28, 'Soft and warm'], olive: [30, 'Earth tones that match'] },
    navy: { black: [22, 'Navy over black is dark and a bit heavy'], tan: [35, 'Navy over tan is the classic'], navy: [13, 'Navy on navy, and the shades never quite match'], grey: [31, 'Sharp and professional'], olive: [30, 'Rich and grounded'] },
    grey: { black: [30, 'Heather grey over black looks clean and modern'], tan: [28, 'Grey over tan, an easy neutral'], navy: [31, 'Grey over navy is calm and professional'], grey: [12, 'Grey on grey washes out'], olive: [27, 'Easy neutral over olive'] },
    black: { black: [12, 'All black is heavy in summer'], tan: [31, 'Bold contrast over tan'], navy: [16, 'Dark on dark'], grey: [29, 'Clean and sharp'], olive: [28, 'Grounded'] }
  };
  /* Polo collar (rows) inside the quarter-zip's V (columns), out of 25. */
  const CP = {
    white: { oat: [17, 'White under cream is soft, the collar barely shows'], navy: [25, 'Crisp white collar against navy'], grey: [22, 'White collar stands out on grey'], black: [25, 'Crisp white collar against black'] },
    navy: { oat: [24, 'Navy collar pops against cream'], navy: [5, 'The collar disappears into the layer'], grey: [21, 'Navy collar shows well on grey'], black: [10, 'Navy against black looks muddy'] },
    blue: { oat: [19, 'Light blue against cream, gentle contrast'], navy: [24, 'Light blue pops against navy'], grey: [16, 'Blue on grey is a bit muted'], black: [22, 'Light blue stands out on black'] },
    grey: { oat: [14, 'Grey under cream, low contrast'], navy: [22, 'Grey collar shows well on navy'], grey: [5, 'The collar disappears into the layer'], black: [20, 'Grey collar is clean on black'] },
    black: { oat: [22, 'Black collar is bold against cream'], navy: [10, 'Black against navy looks muddy'], grey: [21, 'Black collar is sharp on grey'], black: [5, 'The collar disappears into the layer'] }
  };
  /* Pants (rows) and polo (columns), out of 15: how it looks with the layer off. */
  const PP = {
    black: { white: [14, 'White on black, clean and classic'], navy: [7, 'Two darks, flat with the layer off'], blue: [12, 'Soft contrast that works'], grey: [13, 'Cool grey on black looks sharp'], black: [6, 'All black, heavy for summer'] },
    tan: { white: [13, 'Bright and summery'], navy: [15, 'The classic pairing'], blue: [15, 'Fresh and very office'], grey: [10, 'Fine, a little muted'], black: [13, 'Bold contrast'] },
    navy: { white: [15, 'Crisp and nautical'], navy: [4, 'Navy on navy, and the shades fight'], blue: [14, 'Tonal blues, an easy win'], grey: [12, 'Calm and professional'], black: [6, 'Black and navy blur together'] },
    grey: { white: [13, 'Clean and modern'], navy: [14, 'Navy over grey is sharp'], blue: [12, 'Cool and easy'], grey: [5, 'Grey on grey washes out'], black: [12, 'Strong and simple'] },
    olive: { white: [13, 'Fresh contrast'], navy: [13, 'Earthy and sharp'], blue: [10, 'Works, a little casual'], grey: [9, 'A bit muted'], black: [12, 'Bold and grounded'] }
  };
  const BP = {
    black: { black: [6, 'Belt matches the pants'], brown: [-10, 'Brown belt with black pants clashes'], tan: [-6, 'Too casual against black'] },
    tan: { brown: [6, 'Brown grounds the tan'], black: [-4, 'A black belt is harsh on light tan'], tan: [5, 'Tan on tan stays summery'] },
    navy: { brown: [6, 'Brown and navy is always right'], black: [0, 'Fine, but brown looks warmer'], tan: [4, 'Relaxed and summery'] },
    grey: { black: [6, 'Black belt keeps grey crisp'], brown: [4, 'Warm and easy'], tan: [2, 'A bit casual'] },
    olive: { brown: [6, 'Brown and olive go together'], tan: [5, 'Summery'], black: [0, 'Works, brown is warmer'] }
  };
  const CAMERA = { navy: [35, 'Navy reads sharp on camera'], grey: [32, 'Heather grey is easy on camera'], oat: [31, 'Oatmeal looks warm on camera'], black: [28, 'Black can look flat on camera'] };

  const lookup = (table, a, b) => (table[a] && table[a][b]) || null;

  /* Color difference (CIELAB ΔE), so hue counts as well as lightness. */
  const labCache = {};
  FR.lab = function (hex) {
    if (labCache[hex]) return labCache[hex];
    const n = parseInt(String(hex).replace('#', ''), 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    const x = (0.4124 * c[0] + 0.3576 * c[1] + 0.1805 * c[2]) / 0.95047;
    const y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const z = (0.0193 * c[0] + 0.1192 * c[1] + 0.9505 * c[2]) / 1.08883;
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    return (labCache[hex] = [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]);
  };
  FR.deltaE = function (a, b) {
    const A = FR.lab(a), B = FR.lab(b);
    return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
  };

  /* Fallback for colors the tables don't know, scaled to a part's max. */
  const contrast = (a, b, max) => {
    const d = FR.deltaE(a, b);
    if (d < 10) return [Math.round(max * 0.2), 'Too close in tone'];
    if (d < 25) return [Math.round(max * 0.5), 'Low contrast'];
    return [Math.round(max * Math.min(0.87, 0.6 + (d - 25) / 150)), 'Good contrast'];
  };

  FR.collar = function (qz, polo) {
    const t = lookup(CP, polo.family, qz.family);
    if (t) return t;
    if (qz.family !== 'other' && qz.family === polo.family) return [5, 'The collar disappears into the layer'];
    const d = FR.deltaE(qz.color, polo.color);
    if (d < 12) return [6, 'Collar gets lost against the layer'];
    if (d < 25) return [12, 'Low contrast at the collar'];
    if (d < 40) return [18, 'The collar shows against the layer'];
    if (d < 55) return [22, 'The collar pops'];
    return [25, 'Strong contrast at the collar'];
  };

  const balance = (colors) => {
    const ls = colors.map(FR.lstar);
    const hi = Math.max.apply(null, ls), lo = Math.min.apply(null, ls), spread = hi - lo;
    if (hi < 40) return [3, 'All dark, heavy for summer'];
    if (spread < 30 && lo > 55) return [7, 'All light and summery, nothing dark anchors it'];
    if (spread >= 60) return [15, 'Light and dark balance well'];
    if (spread >= 45) return [12, 'Good light and dark balance'];
    if (spread >= 30) return [8, 'A bit one-note'];
    return [5, 'All one tone, nothing anchors it'];
  };

  /* outfit: { polo, pants, qz, belt, shoes } holding item objects (qz may be null). */
  FR.rate = function (o) {
    const rows = [];
    const pp = lookup(PP, o.pants.family, o.polo.family) || contrast(o.pants.color, o.polo.color, 15);
    if (o.qz) {
      const qp = lookup(QP, o.qz.family, o.pants.family) || contrast(o.qz.color, o.pants.color, 35);
      rows.push({ k: 'Quarter-zip and pants', pts: qp[0], max: 35, note: qp[1] });
      const c = FR.collar(o.qz, o.polo);
      rows.push({ k: 'Collar', pts: c[0], max: 25, note: c[1] });
      rows.push({ k: 'Polo and pants', pts: pp[0], max: 15, note: pp[1] + ', for when the layer comes off' });
    } else {
      rows.push({ k: 'Polo and pants', pts: Math.round(pp[0] * 35 / 15), max: 35, note: pp[1] });
      rows.push({ k: 'Collar', pts: 15, max: 25, note: 'Open collar, nothing to frame it' });
      rows.push({ k: 'Layer', pts: 8, max: 15, note: 'No layer today' });
    }
    const bal = balance([o.polo.color, o.pants.color].concat(o.qz ? [o.qz.color] : []));
    rows.push({ k: 'Balance', pts: bal[0], max: 15, note: bal[1] });
    let det = 2;
    const notes = ['tucked'];
    if (o.belt) {
      const bp = (lookup(BP, o.pants.family, o.belt.family) || [0])[0];
      const b = bp >= 5 ? 5 : bp >= 0 ? 3 : 0;
      det += b;
      notes.push(b === 5 ? 'belt matches' : b === 3 ? 'belt works' : 'belt clashes');
    } else notes.push('no belt');
    if (o.shoes) { det += o.shoes.family === 'white' ? 3 : 2; notes.push(o.shoes.family === 'white' ? 'white sneakers' : 'shoes work'); }
    const dn = notes.join(', ');
    rows.push({ k: 'Details', pts: det, max: 10, note: dn.charAt(0).toUpperCase() + dn.slice(1) });
    const score = Math.max(0, Math.min(99, rows.reduce((a, r) => a + r.pts, 0)));
    return { score, rows, top: false };
  };

  /* WFH: only the polo and quarter-zip are on camera. */
  FR.rateTop = function (o) {
    if (!o.qz) return { score: 80, rows: [{ k: 'Polo only', pts: 80, max: 100, note: 'No layer, so nothing to frame the collar' }], top: true };
    const c = FR.collar(o.qz, o.polo);
    const col = Math.round(c[0] * 65 / 25);
    const cam = CAMERA[o.qz.family] || [30, 'Reads fine on camera'];
    const rows = [
      { k: 'Collar', pts: col, max: 65, note: c[1] },
      { k: 'Layer on camera', pts: cam[0], max: 35, note: cam[1] }
    ];
    return { score: Math.min(99, col + cam[0]), rows, top: true };
  };

  FR.grade = (s) => (s >= 90 ? 'A' : s >= 80 ? 'B' : s >= 70 ? 'C' : s >= 60 ? 'D' : 'F');

  FR.bestBeltFor = function (pants, belts) {
    let best = null;
    belts.forEach((b) => {
      const pts = (lookup(BP, pants.family, b.family) || [0])[0];
      if (!best || pts > best.pts) best = { b, pts };
    });
    return best ? best.b : null;
  };
})(window.FR);
