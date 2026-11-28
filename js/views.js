/* Fit Room: screen templates. Each view returns HTML; app.js wires the data-act buttons. */
(function (FR) {
  'use strict';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  FR.esc = esc;
  const ICONS = {
    today: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4L4 7l2 3 2-1v11h8V9l2 1 2-3-4-3c-.5 1.5-2 2.5-4 2.5S8.5 5.5 8 4z"/></svg>',
    plan: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    laundry: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="13" r="4"/><path d="M7.5 6.5h2"/></svg>',
    report: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20V11M12 20V4M19 20v-7"/></svg>',
    wardrobe: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6a2 2 0 1 1 2 2v2L3 17h18l-9-7"/></svg>',
    settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>'
  };
  FR.ICONS = ICONS;
  FR.NAV = [['today', 'Today'], ['plan', 'Plan'], ['laundry', 'Laundry'], ['report', 'Report'], ['wardrobe', 'Wardrobe']];

  const qzShort = (q) => q.name.replace(/\s*quarter-zip$/i, '');
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const stampHtml = (sc, cls, compact) => sc ? `<span class="stamp ${sc.top ? 'dashed' : ''} ${cls || ''}" aria-hidden="true"><span class="n">${sc.score}</span><small>${sc.top ? (compact ? 'top' : 'top only') : (compact ? '' : 'grade ') + FR.grade(sc.score)}</small></span>` : '';

  /* Small outfit stack used in lists, plan cards and the swap sheet. */
  FR.mini = function (s, ids, cls) {
    cls = cls || '';
    if (!ids && (FR.isOff(s))) return '<span class="mini off ' + cls + '" aria-hidden="true"><span class="t"></span><span class="p"></span></span>';
    const o = FR.resolve(ids || FR.outfitIds(s));
    if (!o || !o.polo) return '<span class="mini off ' + cls + '" aria-hidden="true"><span class="t"></span><span class="p"></span></span>';
    const wfh = FR.isWfh(s) || !o.pants;
    const top = o.qz ? o.qz.color : o.polo.color;
    return `<span class="mini ${cls}" aria-hidden="true" style="--polo:${o.polo.color}"><span class="t zip ${o.qz ? '' : 'nolayer'}" style="background:${top}"></span><span class="b" style="background:${wfh ? 'transparent' : (o.belt ? o.belt.color : 'transparent')}"></span><span class="p ${wfh ? 'short' : ''}" style="background:${wfh ? FR.SHORTS : o.pants.color}"></span></span>`;
  };

  FR.brief = function (s, ids) {
    const o = FR.resolve(ids || FR.outfitIds(s));
    if (!o || !o.polo) return '';
    const parts = [o.qz ? qzShort(o.qz) + ' qz' : 'No layer', lower(o.polo.name)];
    parts.push(FR.isWfh(s) || !o.pants ? 'shorts' : lower(o.pants.name));
    return parts.join(', ');
  };
  const dayLabel = (s) => (FR.isOff(s) ? FR.holidayName(s) : FR.brief(s) || 'Not planned yet');
  const cap1 = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  const shortName = (i) => cap1(i.name.replace(/ (polo|chinos|pants|quarter-zip|belt)$/i, '').replace(/^Light (tan)/i, '$1'));

  /* ---------- Today and any single day ---------- */
  FR.V = {};

  /* Workdays either side of a date, inside the internship. */
  FR.stepDay = function (s, dir) {
    let d = s;
    for (let i = 0; i < 7; i++) {
      d = FR.addDays(d, dir);
      if (!FR.inRange(d)) return null;
      if (FR.isWorkday(d)) return d;
    }
    return null;
  };

  /* Phone: a strip of the week's days with arrows. Laptop shows the week list beside the card instead. */
  function dayStrip(s) {
    const w = FR.weekIndex(s);
    const prev = FR.stepDay(s, -1), next = FR.stepDay(s, 1);
    const t = FR.today();
    const arrow = (d, dir) => d
      ? `<a class="step" href="#day-${d}" aria-label="${dir < 0 ? 'Previous' : 'Next'} day, ${FR.DOW_LONG[FR.dow(d)]}">${dir < 0 ? '‹' : '›'}</a>`
      : `<span class="step" aria-hidden="true"></span>`;
    const cells = FR.weekDays(w).map((d) => {
      const off = FR.isOff(d);
      const sc = off ? null : FR.scoreOf(d);
      const lbl = FR.DOW_LONG[FR.dow(d)] + ', ' + FR.long(d) + (off ? ', ' + FR.holidayName(d) : sc ? ', score ' + sc.score : '');
      return `<a class="ds ${d === t ? 'is-today' : ''}" href="#day-${d}" ${d === s ? 'aria-current="page"' : ''} aria-label="${esc(lbl)}">${FR.mini(d, null, 'xs')}<b>${FR.DOW[FR.dow(d)]}</b><span>${off ? 'Off' : sc ? sc.score : ''}</span></a>`;
    }).join('');
    return `<nav class="daystrip" aria-label="Week ${w + 1}">${arrow(prev, -1)}<div class="ds-days">${cells}</div>${arrow(next, 1)}</nav>`;
  }

  function heroNav(s) {
    const prev = FR.stepDay(s, -1), next = FR.stepDay(s, 1);
    const b = (d, dir) => d ? `<a class="icon-btn" href="#day-${d}" aria-label="${dir < 0 ? 'Previous' : 'Next'} day">${dir < 0 ? '‹' : '›'}</a>` : `<span class="icon-btn" aria-hidden="true" style="opacity:.35">${dir < 0 ? '‹' : '›'}</span>`;
    return `<span class="hero-nav">${b(prev, -1)}${b(next, 1)}</span>`;
  }

  FR.V.today = function (ui, day) {
    const f = FR.focusDay();
    const s = day && FR.inRange(day) && FR.isWorkday(day) ? day : f.date;
    const t = FR.today();
    const w = FR.weekIndex(s);
    const weekTxt = 'Week ' + (w + 1) + ' of ' + FR.state.settings.weeks;
    const gear = `<a class="icon-btn gear" href="#settings" aria-label="Settings">${ICONS.settings}</a>`;
    const dowL = FR.DOW[FR.dow(s)];
    const away = s !== f.date;
    const rel = s === t ? 'Today' : s === FR.addDays(t, 1) ? 'Tomorrow' : s === FR.addDays(t, -1) ? 'Yesterday' : '';
    const lead = away ? rel : f.mode === 'upcoming' ? 'First day' : f.mode === 'next' ? 'Next up' : f.mode === 'done' ? 'Last day' : '';
    const back = away ? `<a class="back" href="#today">Back to ${f.mode === 'today' ? 'today' : FR.DOW_LONG[FR.dow(f.date)]}</a>` : '';
    const right = `<div class="hero-right"><span class="when wk">${weekTxt}</span>${heroNav(s)}${gear}</div>`;
    if (FR.isOff(s)) {
      return `<div class="today-wrap"><section class="today"><div class="hero" style="background:#eceef1;color:#3a404a"><div class="hero-top"><div>${lead ? `<p class="when" style="margin:0 0 4px">${lead}</p>` : ''}<h1>${dowL}</h1><p class="when">${FR.long(s)}</p>${back}</div>${right}</div><p class="label">${esc(FR.holidayName(s))}<span>No outfit needed. Enjoy it.</span></p></div><div class="today-body">${dayStrip(s)}</div></section>${weekSide(w, s)}</div>`;
    }
    const ids = FR.outfitIds(s);
    const o = FR.resolve(ids);
    if (!o || !o.polo) return `<div class="page"><h1 class="title">Nothing to plan</h1><p class="sub">Add polos in Wardrobe and the planner will fill your week.</p></div>`;
    const wfh = FR.isWfh(s);
    const logged = !!FR.state.log[s];
    const sc = FR.scoreOf(s);
    const top = o.qz ? o.qz.color : o.polo.color;
    const txt = FR.textOn(top);
    const when = FR.long(s) + ', ' + (wfh ? 'work from home' : 'office');
    const meet = FR.state.meetings[s] ? '<span class="pill meet" style="margin-top:8px">Big meeting</span>' : '';
    const label = o.qz ? `${esc(qzShort(o.qz))} quarter-zip<span>over ${esc(lower(o.polo.name))}</span>` : `${esc(o.polo.name)}<span>no layer</span>`;
    const beltCol = wfh ? 'transparent' : (o.belt ? o.belt.color : 'transparent');

    const qzOpts = FR.owned('qz').map((q) => ({ id: q.id, name: qzShort(q), color: q.color, sc: FR.scoreOf(s, Object.assign({}, ids, { qz: q.id })).score }));
    if (!FR.state.settings.qzDaily || !qzOpts.length) qzOpts.push({ id: '', name: 'No layer', color: o.polo.color, sc: FR.scoreOf(s, Object.assign({}, ids, { qz: null })).score });
    const bestSc = Math.max(...qzOpts.map((x) => x.sc));
    const cur = ids.qz || '';
    const curItem = o.qz;
    const leftTxt = curItem ? (FR.left(curItem) > 0 ? FR.left(curItem) + ' wear' + (FR.left(curItem) === 1 ? '' : 's') + ' left on ' + lower(qzShort(curItem)) : 'Re-wear, ' + lower(qzShort(curItem)) + ' is due for a wash') : '';
    const picker = `<div class="pick-head"><h2 id="qzHead">Quarter-zip</h2><span>${esc(leftTxt)}</span></div>
      <div class="pick" role="radiogroup" aria-labelledby="qzHead">${qzOpts.map((q) => `<button class="opt" role="radio" aria-checked="${q.id === cur}" data-act="pickQz" data-day="${s}" data-id="${q.id}">${q.sc === bestSc && qzOpts.length > 1 ? '<span class="best">Best</span>' : ''}<span class="sw" style="background:${q.color}"></span><span class="nm">${esc(q.name)}</span><span class="sc">${q.sc}${wfh ? ' top score' : ' with this fit'}</span></button>`).join('')}</div>`;
    const canLog = s <= t;
    const logE = FR.state.log[s];
    const actions = logged
      ? `<div class="row-actions"><span class="btn grow" style="background:var(--good-bg);color:var(--good)">Logged</span><button class="btn" data-act="wore" data-day="${s}">Change</button><button class="btn" data-act="unlog" data-day="${s}">Undo</button></div>${logE.changed ? '<p class="status-line">You wore something other than the plan. The rest of the week re-planned around it.</p>' : ''}`
      : `<div class="row-actions">${canLog ? `<button class="btn primary grow" data-act="log" data-day="${s}">Wore it</button><button class="btn" data-act="wore" data-day="${s}">Wore something else</button>` : ''}<button class="btn ${canLog ? '' : 'grow'}" data-act="swap" data-day="${s}">Swap</button><a class="btn" href="${FR.gcalLink(s)}" target="_blank" rel="noopener">Calendar</a></div>${canLog ? '' : `<p class="status-line">You can log this on ${FR.DOW_LONG[FR.dow(s)]}, ${FR.long(s)}.</p>`}`;
    const lowNote = !logged && sc.score < FR.floorFor(s) ? `<p class="note warn">This scores below ${FR.floorFor(s)}. Nothing clean does better this day, so check Swap for a re-wear.</p>` : '';

    return `<div class="today-wrap"><section class="today" aria-label="${esc(FR.DOW_LONG[FR.dow(s)])}'s outfit">
      <div class="hero zip ${o.qz ? '' : 'nolayer'}" style="background:${top};color:${txt};--polo:${o.polo.color}">
        <div class="hero-top"><div>${lead ? `<p class="when" style="margin:0 0 4px">${lead}</p>` : ''}<h1>${dowL}</h1><p class="when">${esc(when)}</p>${meet}${back}</div>${right}</div>
        <p class="label">${label}</p>
      </div>
      <div class="beltbar" style="background:${beltCol}"><button class="stamp-btn" data-act="why" data-day="${s}" aria-label="${wfh ? 'Top score' : 'Fit score'} ${sc.score}, see why">${stampHtml(sc)}</button></div>
      ${wfh ? `<div class="legs shorts"><p class="label">Shorts at home, so only the polo and quarter-zip are scored.</p></div>`
        : `<div class="legs" style="background:${o.pants.color};color:${FR.textOn(o.pants.color)}"><p class="label">${esc(o.pants.name)}</p><p class="extra">${esc([o.shoes && o.shoes.name, o.belt && lower(o.belt.name)].filter(Boolean).join(', '))}</p></div>`}
      <div class="today-body">${dayStrip(s)}${logged ? '' : picker}${lowNote}${actions}</div>
    </section>${weekSide(w, s)}</div>`;
  };

  function weekSide(w, s) {
    const days = FR.weekDays(w);
    const t = FR.today();
    return `<aside class="week-side" aria-label="Week ${w + 1}"><div class="page-head" style="margin:0"><h2 class="title" style="font-size:28px">Week ${w + 1}</h2><a href="#plan" style="font-weight:500">Open plan</a></div>
      <div class="wk-list">${days.map((d) => { const sc = FR.isOff(d) ? null : FR.scoreOf(d); return `<a class="wk-row ${d === s ? 'is-sel' : ''}" href="#day-${d}" ${d === s ? 'aria-current="page"' : ''}><span class="dl"><b>${FR.DOW[FR.dow(d)]}</b><span>${d === t ? 'Today' : FR.short(d)}</span></span>${FR.mini(d, null, 'sm')}<span class="txt">${esc(dayLabel(d))}</span>${sc ? `<span class="sc num">${sc.score}</span>` : ''}</a>`; }).join('')}</div>
      ${laundryNote()}</aside>`;
  }

  /* ---------- Wore something else ---------- */
  FR.V.woreSheet = function (s, sel) {
    const wfh = FR.isWfh(s);
    const ids = { polo: sel.polo, pants: wfh ? null : sel.pants, qz: sel.qz || null };
    const pants = ids.pants ? FR.item(ids.pants) : null;
    const belt = pants ? FR.bestBeltFor(pants, FR.owned('belt')) : null;
    const full = Object.assign({}, ids, { belt: belt ? belt.id : null, shoes: wfh ? null : ((FR.owned('shoes')[0] || {}).id || null) });
    const sc = FR.scoreOf(s, full);
    const group = (k, title, items, none) => `<div class="wpick"><h3 id="wp-${k}">${title}</h3><div class="wopts" role="radiogroup" aria-labelledby="wp-${k}">${items.map((i) => `<button class="wopt" role="radio" aria-checked="${(ids[k] || '') === i.id}" data-act="wpick" data-k="${k}" data-id="${i.id}"><span class="sw" style="background:${i.color}"></span><span>${esc(shortName(i))}</span></button>`).join('')}${none ? `<button class="wopt" role="radio" aria-checked="${!ids[k]}" data-act="wpick" data-k="${k}" data-id=""><span class="sw none"></span><span>None</span></button>` : ''}</div></div>`;
    return `<div class="sheet-in"><span class="grab"></span>
      <div class="sheet-head"><h2 id="sheetTitle">What did you wear?</h2><button class="link-btn" data-act="close">Cancel</button></div>
      <div class="wore-preview">${FR.mini(s, full, 'lg')}<div style="flex:1;min-width:0"><p style="font-size:15px">${esc(cap1(FR.brief(s, full)))}</p><p class="sub">${FR.DOW_LONG[FR.dow(s)]}, ${FR.long(s)}${wfh ? ', work from home' : ''}</p></div>${stampHtml(sc, '', true)}</div>
      ${group('polo', 'Polo', FR.owned('polo'))}
      ${wfh ? '' : group('pants', 'Pants', FR.owned('pants'))}
      ${group('qz', 'Quarter-zip', FR.owned('qz'), true)}
      <p class="hint" style="margin-top:0">Logging moves these to the hamper, and the rest of the week re-plans around them.</p>
      <button class="btn primary" data-act="woreLog" data-day="${s}" ${ids.polo && (wfh || ids.pants) ? '' : 'disabled'}>Log this outfit</button>
    </div>`;
  };

  /* ---------- Plan ---------- */
  /* Two weeks at a time; the arrows move one week. */
  FR.V.plan = function (w) {
    const n = FR.state.settings.weeks;
    const ws = [w, w + 1].filter((i) => i < n);
    const a = FR.weekDays(ws[0])[0], b = FR.weekDays(ws[ws.length - 1])[4];
    const first = w === 0, last = w >= n - 2;
    return `<div class="page">
      <div class="page-head"><div><h1 class="title">${ws.length > 1 ? 'Weeks ' + (ws[0] + 1) + ' and ' + (ws[1] + 1) : 'Week ' + (ws[0] + 1)}</h1><p class="sub">${FR.long(a)} to ${FR.long(b)}, of ${n}</p></div>
        <div class="week-nav"><button class="icon-btn" data-act="week" data-dir="-1" aria-label="Back one week" ${first ? 'disabled style="opacity:.4"' : ''}>‹</button><button class="icon-btn" data-act="week" data-dir="1" aria-label="Forward one week" ${last ? 'disabled style="opacity:.4"' : ''}>›</button><a class="icon-btn" href="#settings" aria-label="Settings">${ICONS.settings}</a></div></div>
      ${ws.map(planWeekHtml).join('')}
    </div>`;
  };

  function planWeekHtml(w) {
    const days = FR.weekDays(w);
    const t = FR.today();
    const rows = days.map((s) => {
      const off = FR.isOff(s);
      const ids = FR.outfitIds(s);
      const sc = off ? null : FR.scoreOf(s);
      const o = FR.resolve(ids);
      const topCol = o && o.polo ? (o.qz ? o.qz.color : o.polo.color) : '#f1f2f4';
      const tags = [off ? '<span class="pill">Day off</span>' : FR.isWfh(s) ? '<span class="pill">WFH</span>' : '<span class="pill office">Office</span>'];
      if (FR.state.meetings[s]) tags.push('<span class="pill meet">Big meeting</span>');
      if (FR.state.log[s]) tags.push('<span class="pill done">Worn</span>');
      return `<button class="day ${s === t ? 'is-today' : ''}" style="--dl:${off ? '#5d6470' : FR.textOn(topCol)}" data-act="dayMenu" data-day="${s}" aria-label="${esc(FR.DOW_LONG[FR.dow(s)] + ' ' + FR.long(s) + ', ' + dayLabel(s) + (sc ? ', score ' + sc.score : ''))}">
        <span class="dl"><b>${FR.DOW[FR.dow(s)]}</b><span>${FR.short(s)}</span></span>${FR.mini(s)}
        <span class="info"><span class="txt" style="${off ? 'color:var(--faint)' : ''}">${esc(dayLabel(s))}</span><span class="tags">${tags.join('')}</span></span>${stampHtml(sc, '', true)}</button>`;
    }).join('');
    const cur = FR.weekIndex(t) === w;
    return `<section class="plan-week" aria-label="Week ${w + 1}">
      <div class="sec-head"><h2>Week ${w + 1}<span>${FR.short(days[0])} to ${FR.short(days[4])}${cur ? ', this week' : ''}</span></h2>
        <div class="row-actions"><button class="btn line small" data-act="replan" data-week="${w}">Re-plan</button><button class="btn line small" data-act="ics" data-week="${w}">Add to calendar</button></div></div>
      <div class="days">${rows}</div>
      <div style="margin-top:12px">${weekNote(w)}</div>
    </section>`;
  }

  function weekNote(w) {
    const days = FR.weekDays(w).filter((s) => !FR.isOff(s) && FR.outfitIds(s));
    if (!days.length) return '<p class="note">No workdays this week.</p>';
    const t = FR.today();
    const current = FR.weekIndex(t) === w;
    const uses = {};
    days.forEach((s) => { if (FR.state.log[s] || (current && s < t)) return; const p = FR.state.plan[s]; if (p) ['polo', 'pants', 'qz'].forEach((k) => { if (p[k]) uses[p[k]] = (uses[p[k]] || 0) + 1; }); });
    const over = Object.keys(uses).map((id) => { const it = FR.item(id); const avail = current ? FR.left(it) : FR.capacity(it); return { it, extra: uses[id] - avail }; }).filter((x) => x.extra > 0);
    const low = days.filter((s) => !FR.state.log[s] && FR.scoreOf(s).score < FR.floorFor(s));
    const office = days.filter((s) => !FR.isWfh(s));
    const great = office.filter((s) => FR.scoreOf(s).score >= FR.GREAT).length;
    const greatTxt = office.length ? (great === office.length ? 'Every office day scores ' + FR.GREAT + '+.' : great + ' of ' + office.length + ' office days score ' + FR.GREAT + '+, the rest ' + FR.GOOD + '+.') : '';
    const keyOf = (s) => FR.outfitKey(FR.outfitIds(s));
    const earlier = (k) => [w - 1, w - 2].filter((i) => i >= 0).find((i) => FR.weekDays(i).some((d) => !FR.isOff(d) && FR.outfitIds(d) && keyOf(d) === k));
    const lastWk = days.filter((s) => earlier(keyOf(s)) === w - 1).length;
    const twoWk = days.filter((s) => earlier(keyOf(s)) === w - 2).length;
    const msgs = [];
    if (low.length) msgs.push(low.map((s) => FR.DOW_LONG[FR.dow(s)]).join(' and ') + (low.length > 1 ? ' score' : ' scores') + ' below the floor. Nothing in your closet does better there.');
    const overTxt = over.length ? ' The ' + over.map((x) => lower(x.it.name)).join(' and the ') + (over.length > 1 ? ' each get' : /s$/.test(over[0].it.name) ? ' get' : ' gets') + ' an extra wear before laundry.' : '';
    const reps = [];
    if (twoWk) reps.push(twoWk + (twoWk > 1 ? ' outfits repeat' : ' outfit repeats') + ' from two weeks ago');
    if (lastWk) reps.push(lastWk + (lastWk > 1 ? ' outfits repeat' : ' outfit repeats') + ' from last week');
    const repTxt = reps.length ? ' ' + cap1(reps.join(', and ')) + '.' : '';
    if (msgs.length) return `<p class="note warn">${esc(msgs.join(' ') + overTxt + repTxt)}</p>`;
    return `<p class="note good">${esc((greatTxt || 'WFH tops all set.') + overTxt + repTxt)}</p>`;
  }

  FR.V.daySheet = function (s) {
    const off = FR.isOff(s);
    const sc = off ? null : FR.scoreOf(s);
    const logged = !!FR.state.log[s];
    const canLog = s <= FR.today() && !off;
    return `<div class="sheet-in"><span class="grab"></span>
      <div class="sheet-head"><h2 id="sheetTitle">${FR.DOW_LONG[FR.dow(s)]}, ${FR.long(s)}</h2><button class="link-btn" data-act="close">Close</button></div>
      <div style="display:flex;gap:14px;align-items:center">${FR.mini(s, null, 'lg')}<div style="flex:1"><p style="font-size:15px">${esc(dayLabel(s))}</p><p class="sub">${off ? '' : FR.isWfh(s) ? 'Work from home' : 'Office'}</p></div>${stampHtml(sc)}</div>
      <div class="row-actions">
        <a class="btn primary grow" href="#day-${s}">Open day</a>
        ${off ? '' : `<button class="btn" data-act="swap" data-day="${s}">Swap outfit</button>`}
        ${off ? '' : `<button class="btn" data-act="meeting" data-day="${s}" aria-pressed="${!!FR.state.meetings[s]}">${FR.state.meetings[s] ? 'Remove big meeting' : 'Flag big meeting'}</button>`}
      </div>
      <div class="row-actions">
        ${!off && FR.outfitIds(s) ? `<a class="btn line" href="${FR.gcalLink(s)}" target="_blank" rel="noopener">Add to calendar</a>` : ''}
        ${canLog ? (logged ? `<button class="btn line" data-act="unlog" data-day="${s}">Undo log</button>` : `<button class="btn line" data-act="log" data-day="${s}">Log as worn</button>`) : ''}
        ${FR.state.settings.holidays.includes(s) ? '' : `<button class="btn line" data-act="dayOff" data-day="${s}">${off ? 'Back to a workday' : 'Mark as day off'}</button>`}
      </div></div>`;
  };

  /* ---------- Swap sheet ---------- */
  FR.V.swapSheet = function (s, keep, pick, more) {
    const cur = FR.state.plan[s] || {};
    const all = FR.candidates(s, keep);
    const nGood = all.filter((c) => c.good).length;
    const floor = FR.floorFor(s);
    const shown = all.slice(0, Math.min(nGood, 8)).map((c, i) => ({ c, i }));
    if (more) all.slice(nGood, nGood + 8).forEach((c, j) => shown.push({ c, i: nGood + j }));
    const sel = shown.some((x) => x.i === pick) ? pick : (shown[0] ? shown[0].i : 0);
    const name = (id) => { const i = FR.item(id); return i ? i.name : ''; };
    const chips = [['polo', 'Keep ' + lower(name(cur.polo))]];
    if (cur.pants) chips.push(['pants', 'Keep ' + lower(name(cur.pants))]);
    if (cur.qz) chips.push(['qz', 'Keep ' + lower(qzShort(FR.item(cur.qz)))]);
    return `<div class="sheet-in"><span class="grab"></span>
      <div class="sheet-head"><h2 id="sheetTitle">Swap ${FR.DOW_LONG[FR.dow(s)]}</h2><button class="link-btn" data-act="close">Cancel</button></div>
      <p class="sub" style="margin-top:-6px">${FR.isWfh(s) ? 'Tops scoring ' + floor + ' or higher. Re-wears are fine at home.' : 'Outfits scoring ' + FR.GOOD + ' or higher, 90+ and clean clothes first.'}</p>
      <div class="keeps" role="group" aria-label="Keep">${chips.map(([k, l]) => `<button aria-pressed="${!!(keep && keep[k])}" data-act="keep" data-k="${k}">${esc(l)}</button>`).join('')}</div>
      <div class="cands" role="radiogroup" aria-label="Outfits">${shown.length ? shown.map(({ c, i }) => {
        const words = FR.brief(s, c.ids);
        const note = c.notes[0] || 'Fresh combo';
        const divider = more && i === nGood ? `<p class="cands-div">Below ${floor}</p>` : '';
        return `${divider}<button class="cand" role="radio" aria-checked="${i === sel}" data-act="cand" data-i="${i}">${FR.mini(s, c.ids)}<span class="info"><b>${esc(cap1(words))}</b><i class="${/Extra|Same|Wore|Uses|Planned again/.test(note) ? 'warn' : ''}">${esc(note)}</i></span>${stampHtml(FR.scoreOf(s, c.ids), '', true)}</button>`;
      }).join('') : `<p class="note">${nGood ? '' : 'Nothing scores ' + floor + '+ with these keep filters. '}Turn off a filter or show the rest.</p>`}</div>
      ${all.length > nGood ? `<button class="link-btn" style="align-self:flex-start" data-act="swapMore">${more ? 'Hide' : 'Show'} ${Math.min(8, all.length - nGood)} options below ${floor}</button>` : ''}
      ${shown.length ? `<button class="btn primary" data-act="useCand" data-day="${s}" data-i="${sel}">Use this outfit</button>` : ''}
    </div>`;
  };

  FR.V.whySheet = function (s) {
    const sc = FR.scoreOf(s);
    const verdict = sc.top
      ? (sc.score >= FR.WFH_FLOOR ? 'Fine for a WFH day.' : 'Below ' + FR.WFH_FLOOR + ', so the planner avoids it.')
      : sc.score >= FR.GREAT ? 'Hits the 90+ office target.' : sc.score >= FR.GOOD ? 'Above the 85 floor, short of the 90 target.' : 'Below 85, so the planner only uses it when nothing better is clean.';
    return `<div class="sheet-in why"><span class="grab"></span>
      <div class="sheet-head"><h2 id="sheetTitle">${sc.top ? 'Top score' : 'Fit score'} ${sc.score}, grade ${FR.grade(sc.score)}</h2><button class="link-btn" data-act="close">Close</button></div>
      <p class="sub" style="margin-top:-6px">${sc.top ? 'On WFH days only the polo and quarter-zip count.' : 'Scored out of 100 in five parts.'} ${verdict}</p>
      ${sc.rows.map((r) => `<div class="row"><div><b>${esc(r.k)}</b><p>${esc(r.note)}</p><span class="meter" aria-hidden="true"><span style="width:${Math.round((r.pts / r.max) * 100)}%"></span></span></div><span class="pts">${r.pts}<small> / ${r.max}</small></span></div>`).join('')}
      <p class="hint">A is 90 and up, B is 80 to 89, C is 70 to 79, D is 60 to 69.</p>
    </div>`;
  };

  /* ---------- Laundry ---------- */
  FR.nextWash = function () {
    const t = FR.today();
    const ld = FR.state.settings.laundryDay;
    const done = FR.state.laundry.washes.includes(t);
    for (let i = done ? 1 : 0; i < 8; i++) { const d = FR.addDays(t, i); if (FR.dow(d) === ld) return d; }
    return FR.addDays(t, 7);
  };
  FR.runway = function () {
    const t = FR.today();
    const wash = FR.nextWash();
    let need = { polo: 0, qz: 0, pants: 0 };
    for (let d = t; d < wash; d = FR.addDays(d, 1)) {
      if (!FR.isWorkday(d) || FR.isOff(d) || FR.state.log[d]) continue;
      need.polo++; if (FR.state.settings.qzDaily) need.qz++; if (!FR.isWfh(d)) need.pants++;
    }
    const have = {};
    ['polo', 'qz', 'pants'].forEach((c) => { have[c] = FR.owned(c).reduce((a, i) => a + Math.max(0, FR.left(i)), 0); });
    const short = ['polo', 'pants', 'qz'].filter((c) => have[c] < need[c]).map((c) => ({ c, n: need[c] - have[c] }));
    return { wash, need, have, short };
  };
  function laundryNote() {
    const r = FR.runway();
    const day = FR.DOW_LONG[FR.dow(r.wash)];
    if (!r.short.length) return `<p class="note good">Clean clothes cover every day until ${day}'s wash.</p>`;
    return `<p class="note warn">Short ${r.short.map((x) => x.n + ' ' + (x.c === 'qz' ? 'quarter-zip' : x.c === 'pants' ? 'pants' : 'polo') + (x.n > 1 && x.c !== 'pants' ? 's' : '')).join(' and ')} before ${day}.</p>`;
  }
  FR.laundryNote = laundryNote;

  FR.V.laundry = function () {
    const r = FR.runway();
    const t = FR.today();
    const day = FR.DOW_LONG[FR.dow(r.wash)];
    const ok = !r.short.length;
    const head = ok ? 'Covered until ' + day : 'Short before ' + day;
    const sub = ok
      ? `${r.have.polo} clean polo wears for ${r.need.polo} day${r.need.polo === 1 ? '' : 's'}. ${Math.max(0, r.have.polo - r.need.polo)} spare.`
      : r.short.map((x) => 'Need ' + x.n + ' more ' + (x.c === 'qz' ? 'quarter-zip' : x.c) + ' wear' + (x.n > 1 ? 's' : '')).join('. ') + '. Wash earlier or swap a day.';
    const planned = {};
    for (let d = t, i = 0; i < 14; i++, d = FR.addDays(d, 1)) {
      const p = FR.state.plan[d];
      if (!p || FR.state.log[d] || FR.isOff(d) || d >= r.wash) continue;
      ['polo', 'pants', 'qz'].forEach((k) => { if (p[k] && !planned[p[k]]) planned[p[k]] = FR.DOW[FR.dow(d)]; });
    }
    const items = FR.state.items.filter((i) => FR.CATS[i.cat].washes && i.owned && !i.retired);
    const nm = (i) => esc(i.name) + (i.qty > 1 ? ' ×' + i.qty : '');
    const clean = items.filter((i) => FR.left(i) > 0).map((i) => {
      const cap = FR.capacity(i), left = FR.left(i);
      const lt = cap > 1 ? left + ' of ' + cap + ' wears left' : '1 wear left';
      return `<button class="chip" data-act="used" data-id="${i.id}" data-d="1" aria-label="${esc(i.name)}, ${lt}. Move one wear to the hamper"><span class="dot" style="background:${i.color}"></span><span class="w"><b>${nm(i)}</b><i>${lt}</i></span><span class="tag">${planned[i.id] || ''}</span></button>`;
    }).join('');
    const dirty = items.filter((i) => FR.used(i) > 0).map((i) => {
      const u = FR.used(i), left = FR.left(i);
      const lt = left <= 0 ? '0 wears left' : u + ' wear' + (u > 1 ? 's' : '') + ' in the hamper';
      return `<button class="chip dirty" data-act="used" data-id="${i.id}" data-d="-1" aria-label="${esc(i.name)}, ${lt}. Move back to clean"><span class="dot" style="background:${i.color}"></span><span class="w"><b>${nm(i)}</b><i>${lt}</i></span></button>`;
    }).join('');
    const days = [6, 0, 1, 2];
    return `<div class="page">
      <div class="page-head"><div><h1 class="title">Laundry</h1><p class="sub">${FR.DOW_LONG[FR.dow(t)]}, ${FR.long(t)}</p></div></div>
      <div class="laundry-grid">
        <section class="runway ${ok ? 'note good' : 'note warn'}" aria-label="How long your clean clothes last"><b>${head}</b><p>${esc(sub)}</p>
          <div class="wash" role="radiogroup" aria-label="Laundry day">${days.map((d) => `<button role="radio" aria-checked="${FR.state.settings.laundryDay === d}" data-act="washDay" data-d="${d}">${FR.DOW[d]}</button>`).join('')}</div>
          <button class="btn primary" style="width:100%;margin-top:12px" data-act="washDone">Mark laundry done</button>
        </section>
        <div class="cols">
          <section aria-label="Clean"><h2>Clean <span>${items.filter((i) => FR.left(i) > 0).length}</span></h2><div class="stack-list">${clean || '<p class="note">Everything is in the hamper.</p>'}</div></section>
          <section aria-label="Hamper"><h2>Hamper <span>${items.filter((i) => FR.used(i) > 0).length}</span></h2><div class="stack-list">${dirty || '<p class="note">Empty.</p>'}</div><p class="hint">Tap any item to move one wear. Belts and shoes never go in the hamper.</p></section>
        </div>
      </div></div>`;
  };

  /* ---------- Report ---------- */
  FR.V.report = function (ui) {
    const tab = ui.reportTab || 'Overview';
    const logs = Object.keys(FR.state.log).sort();
    const office = logs.filter((d) => !FR.state.log[d].wfh && FR.state.log[d].pants);
    const avg = office.length ? Math.round(office.reduce((a, d) => a + (FR.state.log[d].score || 0), 0) / office.length) : null;
    let repeats = 0;
    logs.forEach((d, i) => { const k = FR.state.log[d]; if (logs.slice(0, i).some((p) => FR.diffDays(p, d) <= 14 && FR.state.log[p].polo === k.polo && FR.state.log[p].pants === k.pants && FR.state.log[p].qz === k.qz)) repeats++; });
    const seg = `<div class="seg" role="tablist" aria-label="Report view" style="margin-bottom:16px">${['Overview', 'Calendar'].map((n) => `<button role="tab" aria-selected="${tab === n}" data-act="rtab" data-v="${n}">${n}</button>`).join('')}</div>`;
    const head = `<div class="page-head"><div><h1 class="title">Report</h1><p class="sub">${logs.length ? 'Through week ' + (FR.weekIndex(logs[logs.length - 1]) + 1) + ' of ' + FR.state.settings.weeks : 'Starts filling in on ' + FR.long(FR.startMonday())}</p></div>${avg ? `<span class="stamp" style="width:58px;height:58px" role="img" aria-label="Average fit score ${avg}"><span class="n" style="font-size:22px">${avg}</span><small>avg</small></span>` : ''}</div>`;
    if (tab === 'Calendar') return `<div class="page">${head}${seg}${quilt(ui)}</div>`;

    const counts = {};
    logs.forEach((d) => ['polo', 'pants', 'qz'].forEach((k) => { const id = FR.state.log[d][k]; if (id) counts[id] = (counts[id] || 0) + 1; }));
    const cat = ui.reportCat || 'polo';
    const its = FR.state.items.filter((i) => i.cat === cat && (i.owned || counts[i.id]));
    const max = Math.max(1, ...its.map((i) => counts[i.id] || 0));
    const bars = its.map((i) => `<div class="bar"><span>${esc(shortName(i))}</span><span class="track"><span class="fill" style="width:${Math.round(((counts[i.id] || 0) / max) * 100)}%;background:${i.color}"></span></span><span class="v">${counts[i.id] || 0}</span></div>`).join('');
    const polos = FR.state.items.filter((i) => i.cat === 'polo' && (i.owned || counts[i.id]));
    const pants = FR.state.items.filter((i) => i.cat === 'pants' && (i.owned || counts[i.id]));
    const cell = (p, pa) => {
      if (p.family === 'navy' && pa.family === 'navy') return '<span class="c" style="background:repeating-linear-gradient(135deg,#f1f2f4 0 5px,#fff 5px 10px)" aria-label="Blocked">–</span>';
      const n = office.filter((d) => FR.state.log[d].polo === p.id && FR.state.log[d].pants === pa.id).length;
      return `<span class="c" style="background:${n === 0 ? '#fdf1d2' : n === 1 ? '#dbe3f1' : '#4f6aa0'};color:${n >= 2 ? '#fff' : n === 0 ? '#6e4c05' : '#3a404a'}">${n}</span>`;
    };
    return `<div class="page">${head}${seg}
      <div class="stats"><div class="stat"><p>Days logged</p><span class="num">${logs.length}</span></div><div class="stat"><p>Repeats</p><span class="num">${repeats}</span></div><div class="stat"><p>Washes</p><span class="num">${FR.state.laundry.washes.length}</span></div></div>
      ${logs.length ? '' : '<p class="note" style="margin-top:12px">This fills in as you tap Wore it each day.</p>'}
      <div class="report-grid">
        <section><div class="sec-head"><h2>Wears per item</h2><div class="seg" role="tablist" aria-label="Category" style="padding:3px">${[['polo', 'Polos'], ['pants', 'Pants'], ['qz', 'Layers']].map(([k, n]) => `<button role="tab" aria-selected="${cat === k}" data-act="rcat" data-v="${k}" style="min-height:32px;padding:0 10px;font-size:12px">${n}</button>`).join('')}</div></div><div class="bars">${bars}</div></section>
        <section><div class="sec-head"><h2>Polo and pants combos, office days</h2></div>
          <div class="combos" style="--n:${pants.length}"><span></span>${pants.map((p) => `<span class="h">${esc(shortName(p))}</span>`).join('')}
          ${polos.map((p) => `<span class="dot" style="background:${p.color}" aria-label="${esc(p.name)}"></span>${pants.map((pa) => cell(p, pa)).join('')}`).join('')}</div>
          <p class="hint">Yellow means you haven't worn that pairing yet.</p></section>
      </div></div>`;
  };

  function quilt(ui) {
    const sel = ui.reportSel;
    let selTxt = 'Tap a day to see what you wore.';
    const rows = Array.from({ length: FR.state.settings.weeks }, (_, w) => {
      const cells = FR.weekDays(w).map((s) => {
        const off = FR.isOff(s);
        const logged = FR.state.log[s];
        const ids = logged || FR.state.plan[s];
        const o = FR.resolve(ids);
        const label = FR.DOW_LONG[FR.dow(s)] + ', ' + FR.long(s) + ': ' + (off ? FR.holidayName(s) : ids ? FR.brief(s) + (logged ? '' : ' (planned)') : 'not planned yet');
        if (s === sel) selTxt = label + (logged && logged.score ? '. Score ' + logged.score : '');
        if (off || !o || !o.polo) return `<button class="qcell ${off ? 'off' : ''}" aria-pressed="${s === sel}" data-act="rsel" data-v="${s}" aria-label="${esc(label)}"></button>`;
        const wfh = FR.isWfh(s);
        return `<button class="qcell ${logged ? '' : 'planned'}" aria-pressed="${s === sel}" data-act="rsel" data-v="${s}" aria-label="${esc(label)}" style="--polo:${o.polo.color}"><span class="t zip ${o.qz ? '' : 'nolayer'}" style="background:${o.qz ? o.qz.color : o.polo.color}"></span><span class="p ${wfh ? 'short' : ''}" style="background:${wfh || !o.pants ? FR.SHORTS : o.pants.color}"></span></button>`;
      }).join('');
      return `<div class="quilt-row"><span>W${w + 1}</span>${cells}</div>`;
    }).join('');
    return `<div class="quilt-head"><span></span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span></div><div class="quilt">${rows}</div><p class="note" aria-live="polite" style="margin-top:12px">${esc(selTxt)}</p><p class="hint">Solid days are logged. Faded days are planned.</p>`;
  }

  /* ---------- Wardrobe ---------- */
  FR.V.wardrobe = function (ui) {
    const counts = {}, last = {};
    Object.keys(FR.state.log).sort().forEach((d) => ['polo', 'pants', 'qz', 'belt', 'shoes'].forEach((k) => { const id = FR.state.log[d][k]; if (id) { counts[id] = (counts[id] || 0) + 1; last[id] = d; } }));
    const sel = FR.item(ui.wardSel) || FR.state.items[0];
    const sections = FR.CAT_ORDER.map((c) => {
      const its = FR.state.items.filter((i) => i.cat === c).sort((a, b) => (a.retired - b.retired) || (b.owned - a.owned));
      if (!its.length) return '';
      return `<section aria-label="${FR.CATS[c].name}"><h2>${FR.CATS[c].name}</h2><div class="tiles">${its.map((i) => `<button class="tile ${i.owned ? '' : 'buy'} ${i.retired ? 'retired' : ''}" aria-pressed="${sel && sel.id === i.id}" data-act="wsel" data-id="${i.id}" aria-label="${esc(i.name)}${i.qty > 1 ? ', ' + i.qty + ' owned' : ''}${i.owned ? '' : ', to buy'}${i.retired ? ', retired' : ''}"><span class="sw" style="background:${i.color}"></span><span class="nm">${esc(shortName(i))}</span>${i.qty > 1 ? `<span class="badge">×${i.qty}</span>` : ''}</button>`).join('')}</div></section>`;
    }).join('');
    let detail = '';
    if (sel) {
      const washes = FR.CATS[sel.cat].washes;
      const stat = !sel.owned ? 'Not bought yet. The planner skips it until you mark it bought.'
        : (counts[sel.id] ? counts[sel.id] + ' wear' + (counts[sel.id] > 1 ? 's' : '') + ', last ' + FR.short(last[sel.id]) : 'Not worn yet') + (sel.retired ? '. Retired.' : '');
      detail = `<section class="detail" aria-label="Selected item" aria-live="polite">
        <div class="detail-head"><span class="sw" style="background:${sel.color}"></span><div><b>${esc(sel.name)}${sel.qty > 1 ? ' ×' + sel.qty : ''}</b><span>${esc(stat)}</span></div></div>
        ${sel.owned ? `<div class="steppers"><div class="stepper"><span>How many</span><span class="ctl"><button data-act="qty" data-id="${sel.id}" data-d="-1" aria-label="One fewer">−</button><b>${sel.qty}</b><button data-act="qty" data-id="${sel.id}" data-d="1" aria-label="One more">+</button></span></div>
          ${washes ? `<div class="stepper"><span>Wears per wash</span><span class="ctl"><button data-act="wears" data-id="${sel.id}" data-d="-1" aria-label="Fewer wears per wash">−</button><b>${sel.wears}</b><button data-act="wears" data-id="${sel.id}" data-d="1" aria-label="More wears per wash">+</button></span></div>` : ''}</div>` : ''}
        <div class="row-actions">${sel.owned ? '' : `<button class="btn primary small" data-act="bought" data-id="${sel.id}">Mark as bought</button>`}<button class="btn line small" data-act="editItem" data-id="${sel.id}">Edit</button>${sel.owned ? `<button class="btn line small" data-act="retire" data-id="${sel.id}">${sel.retired ? 'Bring back' : 'Retire'}</button>` : `<button class="btn line small" data-act="remove" data-id="${sel.id}">Remove</button>`}</div>
      </section>`;
    }
    return `<div class="page"><div class="page-head"><div><h1 class="title">Closet</h1><p class="sub">Tap a piece to edit it. ×2 means you own two.</p></div><button class="btn primary small" data-act="addItem">Add item</button></div>
      <div class="closet-grid"><div class="closet">${sections}</div>${detail}</div></div>`;
  };

  FR.V.itemSheet = function (it) {
    const isNew = !it.id;
    const cat = it.cat || 'polo';
    const fam = FR.FAMILIES[cat];
    return `<form class="sheet-in" data-form="item" novalidate><span class="grab"></span>
      <div class="sheet-head"><h2 id="sheetTitle">${isNew ? 'Add item' : 'Edit item'}</h2><button type="button" class="link-btn" data-act="close">Cancel</button></div>
      ${isNew ? `<div class="field"><label for="fCat">Type</label><select id="fCat" name="cat" data-act="catChange">${FR.CAT_ORDER.map((c) => `<option value="${c}" ${c === cat ? 'selected' : ''}>${FR.CATS[c].name.replace(/s$/, '')}</option>`).join('')}</select></div>` : `<input type="hidden" name="cat" value="${cat}">`}
      <div class="field"><label for="fName">Name</label><input id="fName" name="name" value="${esc(it.name || '')}" placeholder="Sage polo" autocomplete="off"><span class="err" id="fNameErr" hidden>Enter a name.</span></div>
      <div class="field"><label for="fColor">Color</label><input id="fColor" type="color" name="color" value="${it.color || '#8f9399'}"></div>
      <div class="field"><label for="fFam">Closest match for scoring</label><select id="fFam" name="family">${Object.keys(fam).map((k) => `<option value="${k}" ${k === (it.family || Object.keys(fam)[0]) ? 'selected' : ''}>${fam[k]}</option>`).join('')}</select><small>The score tables know these colors. Other color scores by contrast.</small></div>
      ${isNew ? `<div class="field"><label for="fOwned">Status</label><select id="fOwned" name="owned"><option value="yes">I own it</option><option value="no">To buy</option></select></div>` : ''}
      <button class="btn primary" type="submit">${isNew ? 'Add item' : 'Save'}</button>
    </form>`;
  };

  /* ---------- Settings ---------- */
  FR.V.settings = function (ui) {
    const tab = ui.setTab || 'Week';
    const st = FR.state.settings;
    const seg = `<div class="seg" role="tablist" aria-label="Settings sections" style="margin-bottom:16px">${['Week', 'Rules', 'Sync'].map((n) => `<button role="tab" aria-selected="${tab === n}" data-act="stab" data-v="${n}">${n}</button>`).join('')}</div>`;
    let body = '';
    if (tab === 'Week') {
      const offs = st.holidays.concat(st.daysOff).sort();
      body = `<div class="set-row"><label for="sStart">Start date</label><input id="sStart" type="date" value="${st.startDate}" data-set="startDate"></div>
        <div class="set-row"><label for="sWeeks">Weeks</label><input id="sWeeks" type="number" min="1" max="20" value="${st.weeks}" data-set="weeks" style="width:80px"></div>
        <div style="padding-top:12px"><p class="lbl" style="font-size:15px;margin-bottom:8px">Work from home</p><div class="daychips" role="group" aria-label="Work from home days">${[1, 2, 3, 4, 5].map((d) => `<button aria-pressed="${st.wfhDays.includes(d)}" data-act="wfh" data-d="${d}">${FR.DOW[d]}</button>`).join('')}</div></div>
        <div class="set-row"><label for="sLaundry">Usual laundry day</label><select id="sLaundry" data-set="laundryDay">${[0, 1, 2, 3, 4, 5, 6].map((d) => `<option value="${d}" ${st.laundryDay === d ? 'selected' : ''}>${FR.DOW_LONG[d]}</option>`).join('')}</select></div>
        <div class="set-row"><label for="sTime">Calendar event time</label><input id="sTime" type="time" value="${st.calTime}" data-set="calTime"></div>
        <div style="padding:12px 0"><p class="lbl" style="font-size:15px;margin-bottom:8px">Days off</p>${offs.map((d) => `<div class="set-row" style="min-height:44px"><span class="lbl">${FR.DOW[FR.dow(d)]}, ${FR.long(d)}<small>${esc(FR.holidayName(d))}</small></span>${st.daysOff.includes(d) ? `<button class="link-btn" data-act="rmOff" data-d="${d}">Remove</button>` : ''}</div>`).join('') || '<p class="sub">None</p>'}
          <div class="set-row"><label for="sOff">Add a day off</label><input id="sOff" type="date" min="${FR.startMonday()}" max="${FR.endDate()}" data-act="addOff"></div></div>`;
    } else if (tab === 'Rules') {
      const sw = (k, n, sub) => `<div class="set-row"><span class="lbl">${n}<small>${sub}</small></span><button class="switch" role="switch" aria-checked="${!!st[k]}" aria-label="${n}" data-act="toggle" data-k="${k}"></button></div>`;
      body = sw('qzDaily', 'Quarter-zip every day', 'Always plan a layer over the polo') + sw('noRepeatWeek', 'No repeats in a week', 'Never the same full outfit twice') + sw('avoidTwoWeeks', 'Avoid repeats for 2 weeks', 'Soft rule, used when there are options')
        + '<div class="row-actions" style="margin-top:16px"><button class="btn line" data-act="replanAll">Re-plan every open day</button></div>';
    } else {
      const c = FR.sync.cfg();
      const s = FR.sync.status;
      const msg = { off: 'Saved on this device only.', pending: 'Saving to your repo…', syncing: 'Saving to your repo…', saved: 'Saved to your repo' + (s.at ? ' at ' + new Date(s.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '') + '.', error: s.msg, offline: s.msg }[s.state] || '';
      const cls = s.state === 'saved' ? 'good' : s.state === 'error' ? 'warn' : '';
      body = `<p class="note ${cls}" style="margin-bottom:16px" aria-live="polite">${esc(msg)}</p>
        <form data-form="sync" novalidate>
          <div class="field"><label for="sRepo">Data repo</label><input id="sRepo" name="repo" value="${esc(c ? c.repo : '')}" placeholder="yourname/fit-room-data" autocomplete="off" autocapitalize="off" spellcheck="false"><small>A private repo you own. The app saves one file in it, fitroom.json.</small></div>
          <div class="field"><label for="sToken">Access token</label><input id="sToken" name="token" type="password" value="${esc(c ? c.token : '')}" placeholder="github_pat_…" autocomplete="off"><small>A fine-grained token for that repo only, with Contents set to read and write. It stays on this device.</small></div>
          <span class="err" id="syncErr" hidden></span>
          <div class="row-actions"><button class="btn primary grow" type="submit">Test and save</button>${c ? '<button class="btn" type="button" data-act="syncNow">Sync now</button><button class="btn line" type="button" data-act="disconnect">Disconnect</button>' : ''}</div>
        </form>
        <h2 style="font-size:15px;font-weight:700;margin:24px 0 8px">Backup</h2>
        <div class="row-actions"><button class="btn line" data-act="export">Export backup</button><label class="btn line" for="importFile">Import backup</label><input id="importFile" type="file" accept="application/json" hidden data-act="import"></div>
        <div style="margin-top:24px">${ui.confirmReset ? '<p class="note warn" style="margin-bottom:8px">This clears your plan, history and wardrobe on this device. Your repo copy stays until the next save.</p><div class="row-actions"><button class="btn" data-act="reset" style="background:#a3302b;color:#fff">Reset everything</button><button class="btn line" data-act="cancelReset">Keep my data</button></div>' : '<button class="link-btn" data-act="askReset" style="color:#a3302b">Reset everything</button>'}</div>`;
    }
    return `<div class="page settings-body"><div class="page-head"><h1 class="title">Settings</h1><a href="#today" style="font-weight:500;min-height:44px;display:flex;align-items:center">Done</a></div>${seg}${body}</div>`;
  };
})(window.FR);
