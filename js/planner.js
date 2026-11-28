/* Fit Room: weekly planner and swap suggestions.
   Each week is planned as a whole (a small beam search), office days first.
   Office days: aim for 90+, never below 85 unless nothing else works. A polo is never
   worn twice at the office before laundry just to reach 90; chinos and quarter-zips
   can take an extra wear for it. Repeats from two weeks ago are fine.
   WFH days: only the top is on camera, so they can repeat, re-wear pieces and score
   lower (75+), and they get whatever is left after the office days. */
(function (FR) {
  'use strict';

  const PIECES = ['polo', 'pants', 'qz'];
  const BEAM = 120;
  FR.AHEAD = 3; /* weeks kept planned: this one and the next two */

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
      if (FR.weekIndex(d) === weekI) inWeek.push({ d, k: key(ids), polo: ids.polo });
      else if (Math.abs(FR.diffDays(d, s)) <= 20) recent.push({ d, k: key(ids) });
    };
    Object.keys(FR.state.log).forEach((d) => add(d, FR.state.log[d]));
    Object.keys(FR.state.plan).forEach((d) => { if (!FR.state.log[d] && !FR.isOff(d)) add(d, FR.state.plan[d]); });
    return { inWeek, recent };
  }

  const wearCount = () => {
    const c = {};
    Object.values(FR.state.log).forEach((e) => PIECES.forEach((k) => { if (e[k]) c[e[k]] = (c[e[k]] || 0) + 1; }));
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
    let adj = wfh ? 0.5 * score : score;
    const notes = [];
    if (!good) adj -= wfh ? 40 : 100;
    if (!wfh && score >= FR.GREAT) adj += 15;
    PIECES.forEach((k) => {
      const id = ids[k];
      if (!id || caps[id] === undefined || caps[id] > 0) return;
      if (wfh) { adj -= 8; notes.push('Re-wears the ' + pieceName(id) + ', fine at home'); }
      else if (caps[id] <= -1) { adj -= 80; notes.push('Second extra wear on the ' + pieceName(id)); }
      else { adj -= k === 'polo' ? 40 : 10; notes.push('Extra wear on the ' + pieceName(id) + ' before laundry'); }
    });
    const k = key(ids);
    if (near.inWeek.some((x) => x.k === k) || picks.some((p) => p.k === k)) {
      adj -= wfh ? 4 : FR.state.settings.noRepeatWeek ? 60 : 10;
      notes.push(wfh ? 'Same top as earlier this week' : 'Same outfit as earlier this week');
    }
    const rec = near.recent.filter((x) => x.k === k).sort((a, b) => Math.abs(FR.diffDays(a.d, s)) - Math.abs(FR.diffDays(b.d, s)))[0];
    if (rec) {
      const gap = Math.abs(FR.diffDays(rec.d, s));
      if (gap < 14) { if (FR.state.settings.avoidTwoWeeks && !wfh) adj -= 6; notes.push(rec.d < s ? 'Wore this ' + gap + ' days ago' : 'Planned again ' + gap + ' days later'); }
      else notes.push(rec.d < s ? 'Repeat from ' + gap + ' days ago' : 'Repeats ' + gap + ' days later');
    }
    const adjDays = [FR.addDays(s, -1), FR.addDays(s, 1)];
    if (picks.some((a) => adjDays.includes(a.d) && a.polo === ids.polo) || near.inWeek.some((a) => adjDays.includes(a.d) && a.polo === ids.polo)) adj -= 3;
    adj -= 0.3 * (counts[ids.polo] || 0) + 0.15 * (counts[ids.qz] || 0);
    if (FR.state.meetings[s]) adj += 0.5 * (score - FR.floorFor(s));
    return { ids, score, good, adj, notes };
  }

  FR.planWeek = function (weekI, opts) {
    const force = opts && opts.force;
    const t = FR.today();
    const days = FR.weekDays(weekI).filter((s) => {
      if (!FR.inRange(s) || FR.isOff(s) || FR.state.log[s]) return false;
      if (s < t) return false;
      const p = FR.state.plan[s];
      return !(p && p.locked) && (force || !p || !p.polo);
    });
    if (!days.length) return;
    days.forEach((s) => { delete FR.state.plan[s]; });
    const counts = wearCount();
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
        next.push({ st, j, adj: st.adj + j.adj });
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
    const counts = wearCount();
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
