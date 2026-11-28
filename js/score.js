/* Fit Room: outfit scoring. Office days score the whole outfit; WFH days score the top only. */
(function (FR) {
  'use strict';

  const PP = {
    black: { white: [10, 'High contrast, clean and classic'], navy: [2, 'Two darks, so it reads a bit flat'], blue: [6, 'Soft contrast that works'], grey: [12, 'Cool grey on black looks sharp'], black: [4, 'All black is sleek but heavy for summer'] },
    tan: { white: [10, 'Bright and summery'], navy: [15, 'The classic pairing'], blue: [14, 'Light, fresh and very office'], grey: [6, 'Fine, a little muted'], black: [12, 'Bold contrast that looks expensive'] },
    navy: { white: [12, 'Crisp and nautical'], navy: [-20, 'Navy on navy, and the two shades fight'], blue: [14, 'Tonal blues, an easy win'], grey: [8, 'Calm and professional'], black: [3, 'Black and navy are hard to tell apart'] },
    grey: { white: [10, 'Clean and modern'], navy: [12, 'Navy over grey is sharp'], blue: [10, 'Cool and easy'], grey: [-8, 'Grey on grey washes out'], black: [8, 'Strong and simple'] },
    olive: { white: [12, 'Fresh contrast'], navy: [10, 'Earthy and sharp'], blue: [6, 'Works, a little casual'], grey: [4, 'A bit muted'], black: [8, 'Bold and grounded'] }
  };
  const QP = {
    oat: { black: [8, 'A warm layer over black works'], tan: [-15, 'Too close to the pants, so it looks washed out'], navy: [12, 'Cream over navy is sharp'], grey: [8, 'Soft and warm'], olive: [12, 'Earth tones that match'] },
    navy: { black: [6, 'Solid dark combo'], tan: [14, 'Navy over tan is the classic'], navy: [-12, 'Navy layer on navy pants blends together'], grey: [10, 'Sharp and professional'], olive: [10, 'Rich and grounded'] },
    grey: { black: [8, 'Easy neutral over black'], tan: [8, 'Easy neutral over tan'], navy: [8, 'Easy neutral over navy'], grey: [-6, 'Grey on grey washes out'], olive: [8, 'Easy neutral over olive'] },
    black: { black: [-6, 'All black is heavy in summer'], tan: [12, 'Bold contrast over tan'], navy: [2, 'Dark on dark'], grey: [8, 'Clean and sharp'], olive: [8, 'Grounded'] }
  };
  const BP = {
    black: { black: [6, 'Belt matches the pants'], brown: [-10, 'Brown belt with black pants clashes'], tan: [-6, 'Too casual against black'] },
    tan: { brown: [6, 'Brown grounds the tan'], black: [-4, 'A black belt is harsh on light tan'], tan: [5, 'Tan on tan stays summery'] },
    navy: { brown: [6, 'Brown and navy is always right'], black: [0, 'Fine, but brown looks warmer'], tan: [4, 'Relaxed and summery'] },
    grey: { black: [6, 'Black belt keeps grey crisp'], brown: [4, 'Warm and easy'], tan: [2, 'A bit casual'] },
    olive: { brown: [6, 'Brown and olive go together'], tan: [5, 'Summery'], black: [0, 'Works, brown is warmer'] }
  };

  const contrast = (a, b) => {
    const d = Math.abs(FR.lstar(a) - FR.lstar(b));
    if (d < 8) return [-12, 'Too close in tone'];
    if (d < 18) return [0, 'Low contrast'];
    return [Math.round(6 + Math.min(8, (d - 18) / 6)), 'Good contrast'];
  };
  const lookup = (table, a, b) => (table[a] && table[a][b]) || null;

  FR.collar = function (qz, polo) {
    if (qz.family !== 'other' && qz.family === polo.family) return [-10, 'The collar disappears into the layer'];
    const d = Math.abs(FR.lstar(qz.color) - FR.lstar(polo.color));
    if (d < 12) return [-6, 'Collar gets lost against the layer'];
    if (d < 22) return [-2, 'Low contrast at the collar'];
    return [3, 'The polo collar pops against the layer'];
  };

  /* outfit: { polo, pants, qz, belt, shoes } holding item objects (pants/qz may be null). */
  FR.rate = function (o) {
    const rows = [];
    const pp = lookup(PP, o.pants.family, o.polo.family) || contrast(o.pants.color, o.polo.color);
    rows.push({ k: 'Pants and polo', pts: pp[0], note: pp[1] });
    if (o.qz) {
      const qp = lookup(QP, o.qz.family, o.pants.family) || contrast(o.qz.color, o.pants.color);
      rows.push({ k: 'Quarter-zip and pants', pts: qp[0], note: qp[1] });
      const c = FR.collar(o.qz, o.polo);
      rows.push({ k: 'Collar contrast', pts: c[0], note: c[1] });
    } else {
      rows.push({ k: 'Layer', pts: 0, note: 'No layer today' });
    }
    if (o.belt) {
      const bp = lookup(BP, o.pants.family, o.belt.family) || [0, 'Neutral'];
      rows.push({ k: 'Belt', pts: bp[0], note: bp[1] });
    }
    rows.push({ k: 'Polish', pts: o.qz ? 2 : 5, note: o.qz ? 'Tucked under the layer keeps the line clean' : 'A tucked polo with a belt reads office-ready' });
    if (o.shoes) {
      const white = o.shoes.family === 'white';
      rows.push({ k: 'Shoes', pts: white ? 2 : 0, note: white ? 'Crisp white keeps it clean' : 'Works with everything here' });
    }
    const score = Math.max(0, Math.min(99, Math.round(60 + rows.reduce((a, r) => a + r.pts, 0))));
    return { score, rows, top: false };
  };

  /* WFH: only the polo and quarter-zip are on camera. */
  FR.rateTop = function (o) {
    if (!o.qz) return { score: 85, rows: [{ k: 'Polo only', pts: 0, note: 'No layer, so nothing to clash' }], top: true };
    const d = Math.abs(FR.lstar(o.qz.color) - FR.lstar(o.polo.color));
    const same = o.qz.family !== 'other' && o.qz.family === o.polo.family;
    const score = Math.max(50, Math.min(99, Math.round(70 + 28 * Math.min(1, d / 65) - (same ? 8 : 0))));
    const note = d >= 45 ? 'Strong contrast at the collar' : d >= 22 ? 'The collar pops' : 'Collar gets lost against the layer';
    return { score, rows: [{ k: 'Polo and quarter-zip', pts: score - 70, note }], top: true };
  };

  FR.grade = (s) => [[93, 'A+'], [86, 'A'], [80, 'A−'], [75, 'B+'], [70, 'B'], [65, 'B−'], [60, 'C+'], [55, 'C'], [45, 'D'], [0, 'F']].find((g) => s >= g[0])[1];

  FR.bestBeltFor = function (pants, belts) {
    let best = null;
    belts.forEach((b) => {
      const pts = (lookup(BP, pants.family, b.family) || [0])[0];
      if (!best || pts > best.pts) best = { b, pts };
    });
    return best ? best.b : null;
  };
})(window.FR);
