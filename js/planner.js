/* Fit Room: weekly planner and swap suggestions. */
(function (FR) {
  'use strict';

  const key = (ids) => [ids.polo, ids.pants || '-', ids.qz || '-'].join('|');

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
      ['polo', 'pants', 'qz'].forEach((k) => { if (p[k] && caps[p[k]] !== undefined) caps[p[k]] -= 1; });
    });
    return caps;
  }

  /* Outfits worn or planned near a date, for the repeat rules. */
  function nearby(s, weekI) {
    const inWeek = [], recent = [];
    const add = (d, ids) => {
      if (!ids || d === s) return;
      if (FR.weekIndex(d) === weekI) inWeek.push({ d, k: key(ids), polo: ids.polo });
      else if (Math.abs(FR.diffDays(d, s)) <= 14) recent.push({ d, k: key(ids) });
    };
    Object.keys(FR.state.log).forEach((d) => add(d, FR.state.log[d]));
    Object.keys(FR.state.plan).forEach((d) => { if (!FR.state.log[d]) add(d, FR.state.plan[d]); });
    return { inWeek, recent };
  }

  const wearCount = () => {
    const c = {};
    Object.values(FR.state.log).forEach((e) => ['polo', 'pants', 'qz'].forEach((k) => { if (e[k]) c[e[k]] = (c[e[k]] || 0) + 1; }));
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

  /* Score one candidate for a day, with planning penalties and notes. */
  function judge(s, ids, caps, near, counts, assigned) {
    const base = FR.scoreOf(s, ids);
    let adj = base.score;
    const notes = [];
    ['polo', 'pants', 'qz'].forEach((k) => {
      if (ids[k] && caps[ids[k]] !== undefined && caps[ids[k]] <= 0) { adj -= 30; notes.push('Re-wear: no clean ' + FR.CATS[k].one + ' left'); }
    });
    const k = key(ids);
    if (FR.state.settings.noRepeatWeek && near.inWeek.some((x) => x.k === k)) { adj -= 60; notes.push('Same outfit as earlier this week'); }
    const rec = near.recent.filter((x) => x.k === k).sort((a, b) => Math.abs(FR.diffDays(a.d, s)) - Math.abs(FR.diffDays(b.d, s)))[0];
    if (rec) { if (FR.state.settings.avoidTwoWeeks) adj -= 6; notes.push((rec.d < s ? 'Wore this ' : 'Planned again ') + Math.abs(FR.diffDays(rec.d, s)) + ' days ' + (rec.d < s ? 'ago' : 'later')); }
    const adjDays = [FR.addDays(s, -1), FR.addDays(s, 1)];
    if (assigned.some((a) => adjDays.includes(a.d) && a.polo === ids.polo)) adj -= 3;
    adj -= 0.3 * (counts[ids.polo] || 0) + 0.15 * (counts[ids.qz] || 0);
    return { ids, score: base.score, adj, notes };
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
    const caps = capsFor(weekI, new Set(days));
    const counts = wearCount();
    const meet = (s) => (FR.state.meetings[s] ? 0 : FR.isWfh(s) ? 2 : 1);
    days.sort((a, b) => meet(a) - meet(b) || (a < b ? -1 : 1));
    const assigned = [];
    days.forEach((s) => {
      const near = nearby(s, weekI);
      let best = null;
      options(s).forEach((ids) => {
        const j = judge(s, ids, caps, near, counts, assigned);
        if (!best || j.adj > best.adj) best = j;
      });
      if (!best) return;
      FR.state.plan[s] = Object.assign({}, best.ids, { locked: false });
      assigned.push({ d: s, polo: best.ids.polo });
      ['polo', 'pants', 'qz'].forEach((k) => { if (best.ids[k] && caps[best.ids[k]] !== undefined) caps[best.ids[k]] -= 1; });
    });
  };

  /* Plan the current and next week if they have open days. */
  FR.ensurePlanned = function () {
    const t = FR.today();
    const first = Math.max(0, Math.min(FR.state.settings.weeks - 1, FR.weekIndex(t < FR.startMonday() ? FR.startMonday() : t)));
    let changed = false;
    [first, first + 1].forEach((w) => {
      if (w >= FR.state.settings.weeks) return;
      const before = JSON.stringify(FR.weekDays(w).map((s) => FR.state.plan[s] || null));
      FR.planWeek(w);
      if (before !== JSON.stringify(FR.weekDays(w).map((s) => FR.state.plan[s] || null))) changed = true;
    });
    if (changed) FR.save({ quiet: true, derived: true });
  };

  /* Ranked alternatives for one day, used by the swap sheet. */
  FR.candidates = function (s, keep) {
    const w = FR.weekIndex(s);
    const caps = capsFor(w, new Set([s]));
    const cur = FR.state.plan[s];
    const near = nearby(s, w);
    const counts = wearCount();
    const owners = {};
    FR.weekDays(w).forEach((d) => { const p = FR.state.plan[d]; if (d !== s && p && !FR.state.log[d]) owners[p.polo] = d; });
    const list = options(s)
      .filter((ids) => !cur || !keep || ['polo', 'pants', 'qz'].every((k) => !keep[k] || ids[k] === cur[k]))
      .map((ids) => {
        const j = judge(s, ids, caps, near, counts, []);
        if (cur && key(ids) === key(cur)) j.notes.unshift('Current plan');
        else if (owners[ids.polo] && caps[ids.polo] <= 0) {
          j.notes = j.notes.filter((n) => !n.startsWith('Re-wear: no clean polo'));
          j.notes.unshift('Uses ' + FR.DOW_LONG[FR.dow(owners[ids.polo])] + '’s polo, that day re-plans');
          j.adj += 22;
        }
        return j;
      })
      .sort((a, b) => b.adj - a.adj);
    return list.slice(0, 8);
  };

  FR.applySwap = function (s, ids) {
    FR.state.plan[s] = Object.assign({}, ids, { locked: true });
    FR.planWeek(FR.weekIndex(s), { force: true });
    FR.save();
  };
})(window.FR);
