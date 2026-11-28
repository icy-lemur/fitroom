/* Fit Room: weekly planner and swap suggestions.
   Each week is planned as a whole (a small beam search), office days first.
   The planner trades a little score for variety:
   - Office days need 80+ (a B) unless nothing else works. A polo is never worn twice at
     the office before laundry; chinos and quarter-zips rarely take an extra wear.
   - Repeating an exact outfit costs more the sooner it comes back (2, 4 and 6 weeks),
     and every earlier use of an outfit makes it a little less likely to be picked again,
     so the summer spreads across as many good outfits as it can.
   - WFH days need 75+ and only the top counts, so they can repeat and re-wear more freely. */
(function (FR) {
  'use strict';

  const PIECES = ['polo', 'pants', 'qz'];
  const BEAM = 120;
  FR.AHEAD = 3; /* weeks kept planned: this one and the next two */
  const shuffleHistory = {}; /* per week, this session only */

  const key = (ids) => [ids.polo, ids.pants || '-', ids.qz || '-'].join('|');
  FR.outfitKey = key;
  const pieceName = (id) => { const it = FR.item(id); return it ? it.name.charAt(0).toLowerCase() + it.name.slice(1) : 'piece'; };

  /* Clean wears available for a week's planning, before assigning the open days. */
  function capsFor(weekI, exclude) {
    const t = FR.today();
    const current = FR.weekIndex(t) === weekI;
    const caps = {};
    FR.state.items.forEach((it) => {
      if (!FR.CATS[it.cat].washes) return;
      caps[it.id] = FR.capacity(it) - (current ? FR.used(it) : 0);
    });
    FR.weekDays(weekI).forEach((s) => {
      if (exclude.has(s) || FR.state.log[s] || FR.isOff(s)) return;
      const p = FR.state.plan[s];
      if (!p) return;
      if (current && s < t) return;
      PIECES.forEach((k) => { if (p[k] && caps[p[k]] !== undefined) caps[p[k]] -= 1; });
    });
    return caps;
  }

  /* Outfits worn or planned near a date, for the repeat rules. */
  function nearby(s, weekI) {
    const inWeek = [], recent = [];
    const add = (d, ids) => {
      if (!ids || !ids.polo || d === s) return;
      const e = { d, k: key(ids), polo: ids.polo, ids, pp: ids.polo + '|' + ids.pants, qp: ids.qz + '|' + ids.pants };
      if (FR.weekIndex(d) === weekI) inWeek.push(e);
      else if (Math.abs(FR.diffDays(d, s)) <= 41) recent.push(e);
    };
    Object.keys(FR.state.log).forEach((d) => add(d, FR.state.log[d]));
    Object.keys(FR.state.plan).forEach((d) => { if (!FR.state.log[d] && !FR.isOff(d)) add(d, FR.state.plan[d]); });
    /* Lookups so judging a candidate stays cheap. */
    const nearest = {}, pairs = {};
    recent.forEach((x) => { const g = Math.abs(FR.diffDays(x.d, s)); if (!nearest[x.k] || g < nearest[x.k].gap) nearest[x.k] = { d: x.d, gap: g }; });
    const addPair = (pk, k) => { (pairs[pk] = pairs[pk] || new Set()).add(k); };
    recent.filter((x) => Math.abs(FR.diffDays(x.d, s)) < 14).concat(inWeek).forEach((x) => { addPair('p' + x.pp, x.k); addPair('q' + x.qp, x.k); });
    return { inWeek, recent, nearest, pairs };
  }

  /* How often each exact outfit has been worn or planned so far this summer. */
  const useCount = () => {
    const c = {};
    const add = (ids) => { if (ids && ids.polo) { const k = key(ids); c[k] = (c[k] || 0) + 1; } };
    Object.values(FR.state.log).forEach(add);
    Object.keys(FR.state.plan).forEach((d) => { if (!FR.state.log[d] && !FR.isOff(d)) add(FR.state.plan[d]); });
    return c;
  };

  function options(s) {
    const wfh = FR.isWfh(s);
    const polos = FR.owned('polo');
    const pants = wfh ? [null] : FR.owned('pants');
    let qzs = FR.owned('qz');
    if (!FR.state.settings.qzDaily || !qzs.length) qzs = qzs.concat([null]);
    const belts = FR.owned('belt');
    const shoes = FR.owned('shoes')[0] || null;
    const out = [];
    polos.forEach((p) => pants.forEach((pa) => qzs.forEach((q) => {
      if (!wfh && !pa) return;
      const belt = !wfh && pa ? FR.bestBeltFor(pa, belts) : null;
      out.push({ polo: p.id, pants: pa ? pa.id : null, qz: q ? q.id : null, belt: belt ? belt.id : null, shoes: wfh ? null : (shoes ? shoes.id : null) });
    })));
    return out;
  }

  /* Score one candidate for a day, with planning penalties and notes.
     picks: outfits already chosen for other days of this week in the same pass. */
  function judge(s, ids, caps, near, counts, picks, memo) {
    const wfh = FR.isWfh(s);
    const mk = (wfh ? 'w' : 'o') + key(ids);
    const score = memo && memo[mk] !== undefined ? memo[mk] : FR.scoreOf(s, ids).score;
    if (memo) memo[mk] = score;
    const good = score >= FR.floorFor(s);
    const soft = FR.state.settings.avoidTwoWeeks ? 1 : 0.5;
    let adj = wfh ? 0.6 * score : score;
    const notes = [];
    if (!good) adj -= wfh ? 40 : 100;
    PIECES.forEach((k) => {
      const id = ids[k];
      if (!id || caps[id] === undefined || caps[id] > 0) return;
      if (wfh) {
        /* Re-wearing at home barely matters, unless the piece still has an office day
           coming up this week: then the office would get it already worn. */
        const later = picks.concat(near.inWeek).some((p) => p.d > s && !FR.isWfh(p.d) && p.ids && p.ids[k] === id);
        if (later) { adj -= 60; notes.push('The ' + pieceName(id) + ' is still needed for the office later this week'); }
        else { adj -= 2; notes.push('Re-wears the ' + pieceName(id) + ', fine at home'); }
      }
      else if (caps[id] <= -1) { adj -= 80; notes.push('Second extra wear on the ' + pieceName(id)); }
      else { adj -= k === 'polo' ? 40 : 15; notes.push('Extra wear on the ' + pieceName(id) + ' before laundry'); }
    });
    const k = key(ids);
    if (near.inWeek.some((x) => x.k === k) || picks.some((p) => p.k === k)) {
      adj -= wfh ? 5 : FR.state.settings.noRepeatWeek ? 60 : 20;
      notes.push(wfh ? 'Same top as earlier this week' : 'Same outfit as earlier this week');
    }
    const rec = near.nearest[k];
    if (rec) {
      const gap = rec.gap;
      const pen = gap < 14 ? (wfh ? 3 : 20) : gap < 28 ? (wfh ? 1 : 10) : (wfh ? 0 : 4);
      adj -= pen * soft;
      const wk = Math.round(gap / 7);
      notes.push(rec.d < s ? (gap < 14 ? 'Wore this ' + gap + ' days ago' : 'Repeat from ' + wk + ' weeks ago') : (gap < 14 ? 'Planned again ' + gap + ' days later' : 'Repeats ' + wk + ' weeks later'));
    } else if (!counts[k]) notes.push('New this summer');
    if (!wfh) {
      const pp = ids.polo + '|' + ids.pants, qp = ids.qz + '|' + ids.pants;
      const other = (set) => set && (set.size > 1 || !set.has(k));
      if (other(near.pairs['p' + pp]) || picks.some((p) => p.k !== k && p.ids.polo === ids.polo && p.ids.pants === ids.pants)) adj -= 3;
      if (other(near.pairs['q' + qp]) || picks.some((p) => p.k !== k && p.ids.qz === ids.qz && p.ids.pants === ids.pants)) adj -= 3;
    }
    adj -= (wfh ? 0.5 : 3) * (counts[k] || 0);
    const adjDays = [FR.addDays(s, -1), FR.addDays(s, 1)];
    if (picks.some((a) => adjDays.includes(a.d) && a.polo === ids.polo) || near.inWeek.some((a) => adjDays.includes(a.d) && a.polo === ids.polo)) adj -= 3;
    if (FR.state.meetings[s]) adj += 0.5 * (score - FR.floorFor(s)) + 10 * (score >= 90);
    return { ids, score, good, adj, notes };
  }

  /* opts.force re-plans days that already have a plan. opts.shuffle (the Re-plan button)
     also nudges every outfit by a little randomness and steers away from what each day had,
     so every tap gives a different plan that still follows the rules. */
  FR.planWeek = function (weekI, opts) {
    const force = opts && opts.force;
    const shuffle = opts && opts.shuffle;
    const t = FR.today();
    const days = FR.weekDays(weekI).filter((s) => {
      if (!FR.inRange(s) || FR.isOff(s) || FR.state.log[s]) return false;
      if (s < t) return false;
      const p = FR.state.plan[s];
      return !(p && p.locked) && (force || !p || !p.polo);
    });
    if (!days.length) return;
    const prev = {};
    days.forEach((s) => { if (FR.state.plan[s] && FR.state.plan[s].polo) prev[s] = key(FR.state.plan[s]); delete FR.state.plan[s]; });
    const jitter = {};
    /* Without shuffle, a forced re-plan (after a swap, a quarter-zip pick or a log) keeps
       each day's outfit unless changing it is clearly better. */
    /* Outfits each day had in the last few re-plans, so repeated taps keep finding new weeks. */
    const hist = (shuffleHistory[weekI] = shuffleHistory[weekI] || []);
    if (shuffle) { hist.push(prev); if (hist.length > 4) hist.shift(); }
    const nudge = (s, k) => {
      if (!shuffle) return prev[s] === k ? 8 : 0;
      const nk = s + k;
      if (jitter[nk] === undefined) jitter[nk] = Math.random() * (FR.isWfh(s) ? 6 : 10) - (prev[s] === k ? 15 : hist.some((h) => h[s] === k) ? 8 : 0);
      return jitter[nk];
    };
    const counts = useCount();
    const meet = (s) => (FR.state.meetings[s] ? 0 : FR.isWfh(s) ? 2 : 1);
    days.sort((a, b) => meet(a) - meet(b) || (a < b ? -1 : 1));
    const memo = {};
    let beam = [{ adj: 0, caps: capsFor(weekI, new Set(days)), picks: [] }];
    days.forEach((s) => {
      const near = nearby(s, weekI);
      const opts2 = options(s);
      const next = [];
      beam.forEach((st) => opts2.forEach((ids) => {
        const j = judge(s, ids, st.caps, near, counts, st.picks, memo);
        next.push({ st, j, adj: st.adj + j.adj + nudge(s, key(ids)) });
      }));
      next.sort((a, b) => b.adj - a.adj);
      beam = next.slice(0, BEAM).map((n) => {
        const caps = Object.assign({}, n.st.caps);
        PIECES.forEach((k) => { const id = n.j.ids[k]; if (id && caps[id] !== undefined) caps[id] -= 1; });
        return { adj: n.adj, caps, picks: n.st.picks.concat([{ d: s, ids: n.j.ids, k: key(n.j.ids), polo: n.j.ids.polo }]) };
      });
      if (!beam.length) beam = [{ adj: 0, caps: {}, picks: [] }];
    });
    beam[0].picks.forEach((p) => { FR.state.plan[p.d] = Object.assign({}, p.ids, { locked: false }); });
  };

  /* Keep this week and the next two planned. */
  FR.firstWeek = function () {
    const t = FR.today();
    return Math.max(0, Math.min(FR.state.settings.weeks - 1, FR.weekIndex(t < FR.startMonday() ? FR.startMonday() : t)));
  };
  FR.ensurePlanned = function () {
    const first = FR.firstWeek();
    let changed = false;
    for (let w = first; w < first + FR.AHEAD && w < FR.state.settings.weeks; w++) {
      const before = JSON.stringify(FR.weekDays(w).map((s) => FR.state.plan[s] || null));
      FR.planWeek(w);
      if (before !== JSON.stringify(FR.weekDays(w).map((s) => FR.state.plan[s] || null))) changed = true;
    }
    if (changed) FR.save({ quiet: true, derived: true });
  };

  /* Every alternative for one day, used by the swap sheet: 85+ first, then the rest. */
  FR.candidates = function (s, keep) {
    const w = FR.weekIndex(s);
    const caps = capsFor(w, new Set([s]));
    const cur = FR.state.plan[s];
    const near = nearby(s, w);
    const counts = useCount();
    const owners = {};
    FR.weekDays(w).forEach((d) => { const p = FR.state.plan[d]; if (d !== s && p && !FR.state.log[d] && !FR.isOff(d)) owners[p.polo] = d; });
    const list = options(s)
      .filter((ids) => !cur || !keep || PIECES.every((k) => !keep[k] || ids[k] === cur[k]))
      .map((ids) => {
        const j = judge(s, ids, caps, near, counts, []);
        if (cur && key(ids) === key(cur)) j.notes.unshift('Current plan');
        else if (owners[ids.polo] && caps[ids.polo] <= 0) {
          j.notes = j.notes.filter((n) => n.indexOf(pieceName(ids.polo)) < 0);
          j.notes.unshift('Uses ' + FR.DOW_LONG[FR.dow(owners[ids.polo])] + '’s polo, that day re-plans');
          j.adj += FR.isWfh(s) ? 3 : 40;
        }
        return j;
      });
    const by = (a, b) => b.adj - a.adj;
    return list.filter((c) => c.good).sort(by).concat(list.filter((c) => !c.good).sort(by));
  };

  FR.applySwap = function (s, ids) {
    FR.state.plan[s] = Object.assign({}, ids, { locked: true });
    FR.planWeek(FR.weekIndex(s), { force: true });
    FR.save();
  };
})(window.FR);
