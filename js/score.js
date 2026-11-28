/* Fit Room: outfit scoring, out of 100.
   Office days score the whole outfit in five parts:
     pants and polo 30, quarter-zip and pants 25, collar 20, balance 15, details 10.
   WFH days score the top only: collar 70, layer on camera 30.
   Grades are straight letters: A 90+, B 80s, C 70s, D 60s, F below. Planner suggestions need 85+. */
(function (FR) {
  'use strict';

  FR.GOOD = 85;    /* office floor: the planner doesn't suggest less */
  FR.GREAT = 90;   /* office target */
  FR.WFH_FLOOR = 75;
  FR.floorFor = (s) => (FR.isWfh(s) ? FR.WFH_FLOOR : FR.GOOD);

  const PP = {
    black: { white: [27, 'High contrast, clean and classic'], navy: [13, 'Two darks, so it reads flat'], blue: [22, 'Soft contrast that works'], grey: [25, 'Cool grey on black looks sharp'], black: [10, 'All black is heavy for a summer office'] },
    tan: { white: [24, 'Bright and summery, a little light'], navy: [30, 'The classic pairing'], blue: [28, 'Light, fresh and very office'], grey: [19, 'Fine, a little muted'], black: [26, 'Bold contrast that looks expensive'] },
    navy: { white: [28, 'Crisp and nautical'], navy: [5, 'Navy on navy, and the two shades fight'], blue: [27, 'Tonal blues, an easy win'], grey: [23, 'Calm and professional'], black: [12, 'Black and navy are hard to tell apart'] },
    grey: { white: [25, 'Clean and modern'], navy: [27, 'Navy over grey is sharp'], blue: [24, 'Cool and easy'], grey: [8, 'Grey on grey washes out'], black: [23, 'Strong and simple'] },
    olive: { white: [26, 'Fresh contrast'], navy: [25, 'Earthy and sharp'], blue: [19, 'Works, a little casual'], grey: [16, 'A bit muted'], black: [23, 'Bold and grounded'] }
  };
  const QP = {
    oat: { black: [21, 'A warm layer over black works'], tan: [5, 'Too close to the pants, so it washes out'], navy: [25, 'Cream over navy is sharp'], grey: [20, 'Soft and warm'], olive: [22, 'Earth tones that match'] },
    navy: { black: [14, 'Dark on dark, a bit heavy'], tan: [25, 'Navy over tan is the classic'], navy: [5, 'Navy layer on navy pants blends together'], grey: [23, 'Sharp and professional'], olive: [22, 'Rich and grounded'] },
    grey: { black: [22, 'Easy neutral over black'], tan: [18, 'Neutral over tan, a little muted'], navy: [22, 'Easy neutral over navy'], grey: [6, 'Grey on grey washes out'], olive: [20, 'Easy neutral over olive'] },
    black: { black: [6, 'All black is heavy in summer'], tan: [23, 'Bold contrast over tan'], navy: [10, 'Dark on dark'], grey: [22, 'Clean and sharp'], olive: [20, 'Grounded'] }
  };
  const BP = {
    black: { black: [6, 'Belt matches the pants'], brown: [-10, 'Brown belt with black pants clashes'], tan: [-6, 'Too casual against black'] },
    tan: { brown: [6, 'Brown grounds the tan'], black: [-4, 'A black belt is harsh on light tan'], tan: [5, 'Tan on tan stays summery'] },
    navy: { brown: [6, 'Brown and navy is always right'], black: [0, 'Fine, but brown looks warmer'], tan: [4, 'Relaxed and summery'] },
    grey: { black: [6, 'Black belt keeps grey crisp'], brown: [4, 'Warm and easy'], tan: [2, 'A bit casual'] },
    olive: { brown: [6, 'Brown and olive go together'], tan: [5, 'Summery'], black: [0, 'Works, brown is warmer'] }
  };
  const CAMERA = { navy: [30, 'Navy reads sharp on camera'], grey: [27, 'Heather grey is easy on camera'], oat: [26, 'Oatmeal looks warm on camera'], black: [24, 'Black can look flat on camera'] };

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
    if (qz.family !== 'other' && qz.family === polo.family) return [3, 'The collar disappears into the layer'];
    const d = FR.deltaE(qz.color, polo.color);
    if (d < 12) return [5, 'Collar gets lost against the layer'];
    if (d < 25) return [10, 'Low contrast at the collar'];
    if (d < 40) return [15, 'The collar shows against the layer'];
    if (d < 55) return [18, 'The collar pops'];
    return [20, 'Strong contrast at the collar'];
  };

  const balance = (colors) => {
    const ls = colors.map(FR.lstar);
    const hi = Math.max.apply(null, ls), lo = Math.min.apply(null, ls), spread = hi - lo;
    if (hi < 40) return [3, 'All dark, heavy for summer'];
    if (spread >= 60) return [15, 'Light and dark balance well'];
    if (spread >= 45) return [12, 'Good light and dark balance'];
    if (spread >= 30) return [8, 'A bit one-note'];
    return [3, 'All one tone, nothing anchors it'];
  };

  /* outfit: { polo, pants, qz, belt, shoes } holding item objects (qz may be null). */
  FR.rate = function (o) {
    const rows = [];
    const pp = lookup(PP, o.pants.family, o.polo.family) || contrast(o.pants.color, o.polo.color, 30);
    rows.push({ k: 'Pants and polo', pts: pp[0], max: 30, note: pp[1] });
    if (o.qz) {
      const qp = lookup(QP, o.qz.family, o.pants.family) || contrast(o.qz.color, o.pants.color, 25);
      rows.push({ k: 'Quarter-zip and pants', pts: qp[0], max: 25, note: qp[1] });
      const c = FR.collar(o.qz, o.polo);
      rows.push({ k: 'Collar', pts: c[0], max: 20, note: c[1] });
    } else {
      rows.push({ k: 'Layer', pts: 15, max: 25, note: 'No layer, so the polo carries it' });
      rows.push({ k: 'Collar', pts: 12, max: 20, note: 'Open collar, nothing to frame it' });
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
    const same = o.qz.family !== 'other' && o.qz.family === o.polo.family;
    const d = FR.deltaE(o.qz.color, o.polo.color);
    const col = same ? 20 : Math.round(20 + 50 * Math.min(1, d / 60));
    const colNote = same ? 'The collar disappears into the layer' : d >= 55 ? 'Strong contrast at the collar' : d >= 40 ? 'The collar pops' : d >= 25 ? 'The collar shows, but softly' : 'Collar gets lost against the layer';
    const cam = CAMERA[o.qz.family] || [24, 'Reads fine on camera'];
    const rows = [
      { k: 'Collar', pts: col, max: 70, note: colNote },
      { k: 'Layer on camera', pts: cam[0], max: 30, note: cam[1] }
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
