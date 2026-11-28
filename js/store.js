/* Fit Room: state, local persistence, calendar helpers and GitHub sync. */
(function (FR) {
  'use strict';

  const KEY = 'fitroom:data';
  const SYNC_KEY = 'fitroom:sync';
  const safeGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const safeSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } };

  FR.migrate = function (d) {
    const def = FR.defaultData();
    const out = Object.assign({}, def, d || {});
    out.settings = Object.assign({}, def.settings, (d && d.settings) || {});
    out.laundry = Object.assign({}, def.laundry, (d && d.laundry) || {});
    ['plan', 'meetings', 'log'].forEach((k) => { if (!out[k] || typeof out[k] !== 'object') out[k] = {}; });
    if (!Array.isArray(out.items) || !out.items.length) out.items = def.items;
    out.items.forEach((it) => { if (!it.qty) it.qty = 1; if (!it.wears) it.wears = 1; if (it.owned === undefined) it.owned = true; });
    /* v2: the recommended pieces are bought, and scores moved to the stricter scale,
       so open plans are cleared for the planner to redo and logged scores are rescored. */
    if (d && (d.version || 1) < 2) {
      ['pants-navy', 'qz-navy', 'qz-grey'].forEach((id) => { const it = out.items.find((i) => i.id === id); if (it) it.owned = true; });
      Object.keys(out.plan).forEach((d) => { if (!out.log[d]) delete out.plan[d]; });
      out.rescore = true;
      out.version = 2;
    }
    return out;
  };

  FR.load = function () {
    let d = null;
    try { d = JSON.parse(safeGet(KEY) || 'null'); } catch (e) { d = null; }
    FR.state = FR.migrate(d);
    FR.rescoreLog();
  };
  /* Needs the item lookups below, so it runs after migrate. */
  FR.rescoreLog = function () {
    if (!FR.state.rescore) return;
    delete FR.state.rescore;
    Object.keys(FR.state.log).forEach((s) => { const sc = FR.scoreOf(s, FR.state.log[s]); if (sc) FR.state.log[s].score = sc.score; });
  };

  const listeners = [];
  FR.onChange = (fn) => listeners.push(fn);
  /* derived: planner output that any device can regenerate, so it never bumps the
     timestamp or pushes (a fresh device must not overwrite the repo with its defaults). */
  FR.save = function (opts) {
    const derived = opts && opts.derived;
    if (!derived) FR.state.updatedAt = Date.now();
    safeSet(KEY, JSON.stringify(FR.state));
    if (!(opts && opts.quiet)) listeners.forEach((fn) => fn());
    if (!derived) FR.sync.schedule();
  };

  /* ---------- items ---------- */
  FR.item = (id) => FR.state.items.find((i) => i.id === id) || null;
  FR.owned = (cat) => FR.state.items.filter((i) => i.cat === cat && i.owned && !i.retired);
  FR.capacity = (it) => (FR.CATS[it.cat].washes ? it.qty * it.wears : Infinity);
  FR.used = (it) => FR.state.laundry.used[it.id] || 0;
  FR.left = (it) => FR.capacity(it) - FR.used(it);
  FR.newId = (cat) => cat + '-' + Math.random().toString(36).slice(2, 8);

  /* ---------- calendar of the internship ---------- */
  FR.startMonday = () => FR.mondayOf(FR.state.settings.startDate);
  FR.endDate = () => FR.addDays(FR.startMonday(), FR.state.settings.weeks * 7 - 3);
  FR.weekIndex = (s) => Math.floor(FR.diffDays(FR.startMonday(), s) / 7);
  FR.weekStart = (i) => FR.addDays(FR.startMonday(), i * 7);
  FR.weekDays = (i) => [0, 1, 2, 3, 4].map((n) => FR.addDays(FR.weekStart(i), n));
  FR.inRange = (s) => s >= FR.startMonday() && s <= FR.endDate();
  FR.isWorkday = (s) => { const w = FR.dow(s); return w >= 1 && w <= 5 && FR.inRange(s); };
  FR.isOff = (s) => FR.state.settings.holidays.includes(s) || FR.state.settings.daysOff.includes(s);
  FR.isWfh = (s) => FR.state.settings.wfhDays.includes(FR.dow(s));
  FR.holidayName = (s) => ({ '2027-05-31': 'Memorial Day', '2027-07-05': 'Independence Day, observed' })[s] || (FR.isOff(s) ? 'Day off' : '');

  /* The day Today shows: today if it's a workday, else the next one. */
  FR.focusDay = function () {
    const t = FR.today();
    if (t < FR.startMonday()) return { date: FR.startMonday(), mode: 'upcoming' };
    if (t > FR.endDate()) return { date: FR.endDate(), mode: 'done' };
    let d = t;
    for (let i = 0; i < 10 && !FR.isWorkday(d); i++) d = FR.addDays(d, 1);
    return { date: d, mode: d === t ? 'today' : 'next' };
  };

  /* Resolve ids to items for a day (log wins over plan). */
  FR.outfitIds = (s) => FR.state.log[s] || FR.state.plan[s] || null;
  FR.resolve = function (ids) {
    if (!ids) return null;
    return { polo: FR.item(ids.polo), pants: ids.pants ? FR.item(ids.pants) : null, qz: ids.qz ? FR.item(ids.qz) : null, belt: ids.belt ? FR.item(ids.belt) : null, shoes: ids.shoes ? FR.item(ids.shoes) : null };
  };
  FR.scoreOf = function (s, ids) {
    const o = FR.resolve(ids || FR.outfitIds(s));
    if (!o || !o.polo) return null;
    if (FR.isWfh(s) || !o.pants) return FR.rateTop(o);
    return FR.rate(o);
  };

  /* ---------- logging and laundry ---------- */
  /* Log the plan, or pass what you actually wore (polo, pants, qz). */
  FR.logDay = function (s, worn) {
    if (FR.state.log[s]) { if (!worn) return; FR.unlogDay(s, true); }
    let ids = FR.state.plan[s];
    if (worn) {
      const wfh = FR.isWfh(s);
      const pants = wfh ? null : FR.item(worn.pants);
      const belt = pants ? FR.bestBeltFor(pants, FR.owned('belt')) : null;
      const shoes = wfh ? null : FR.owned('shoes')[0];
      ids = { polo: worn.polo, pants: pants ? pants.id : null, qz: worn.qz || null, belt: belt ? belt.id : null, shoes: shoes ? shoes.id : null };
      const p = FR.state.plan[s];
      ids.changed = !p || ['polo', 'pants', 'qz'].some((k) => (p[k] || null) !== (ids[k] || null));
    }
    if (!ids || !ids.polo) return;
    const entry = Object.assign({}, ids);
    delete entry.locked;
    entry.score = (FR.scoreOf(s, ids) || {}).score || null;
    entry.wfh = FR.isWfh(s);
    FR.state.log[s] = entry;
    ['polo', 'pants', 'qz'].forEach((k) => { if (entry[k]) FR.state.laundry.used[entry[k]] = (FR.state.laundry.used[entry[k]] || 0) + 1; });
    FR.save();
  };
  FR.unlogDay = function (s, noSave) {
    const e = FR.state.log[s];
    if (!e) return;
    ['polo', 'pants', 'qz'].forEach((k) => { if (e[k] && FR.state.laundry.used[e[k]]) FR.state.laundry.used[e[k]] -= 1; });
    delete FR.state.log[s];
    if (!noSave) FR.save();
  };
  FR.adjustUsed = function (id, delta) {
    const it = FR.item(id); if (!it) return;
    const v = Math.max(0, Math.min(FR.capacity(it), FR.used(it) + delta));
    FR.state.laundry.used[id] = v;
    FR.save();
  };
  FR.laundryDone = function () {
    FR.state.laundry.used = {};
    FR.state.laundry.washes.push(FR.today());
    FR.save();
  };

  /* ---------- calendar export ---------- */
  const stamp = (s, hm) => s.replace(/-/g, '') + 'T' + hm.replace(':', '') + '00';
  const plus = (hm, min) => { const [h, m] = hm.split(':').map(Number); const t = h * 60 + m + min; return String(Math.floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
  FR.describe = function (s, ids) {
    const o = FR.resolve(ids || FR.outfitIds(s));
    if (!o || !o.polo) return '';
    const parts = [];
    if (o.qz) parts.push(o.qz.name + ' over ' + o.polo.name.toLowerCase()); else parts.push(o.polo.name);
    if (FR.isWfh(s)) parts.push('shorts at home'); else if (o.pants) parts.push(o.pants.name.toLowerCase());
    if (o.belt && !FR.isWfh(s)) parts.push(o.belt.name.toLowerCase());
    if (o.shoes && !FR.isWfh(s)) parts.push(o.shoes.name);
    return parts.join(', ');
  };
  FR.gcalLink = function (s) {
    const t = FR.state.settings.calTime;
    const q = new URLSearchParams({ action: 'TEMPLATE', text: 'Outfit: ' + FR.describe(s).split(',')[0], dates: stamp(s, t) + '/' + stamp(s, plus(t, 15)), details: FR.describe(s) });
    return 'https://calendar.google.com/calendar/render?' + q.toString();
  };
  FR.weekIcs = function (i) {
    const t = FR.state.settings.calTime;
    const esc = (x) => x.replace(/[\\;,]/g, (c) => '\\' + c);
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fit Room//EN', 'CALSCALE:GREGORIAN'];
    FR.weekDays(i).forEach((s) => {
      if (FR.isOff(s) || !FR.outfitIds(s)) return;
      lines.push('BEGIN:VEVENT', 'UID:fitroom-' + s + '@fitroom', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
        'DTSTART:' + stamp(s, t), 'DTEND:' + stamp(s, plus(t, 15)), 'SUMMARY:' + esc('Outfit: ' + FR.describe(s).split(',')[0]), 'DESCRIPTION:' + esc(FR.describe(s)), 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  };
  FR.download = function (name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
  };

  /* ---------- GitHub sync ---------- */
  const FILE = 'fitroom.json';
  const b64enc = (s) => btoa(unescape(encodeURIComponent(s)));
  const b64dec = (s) => decodeURIComponent(escape(atob(s.replace(/\n/g, ''))));

  FR.sync = {
    status: { state: 'off', at: null, msg: '' },
    sha: null,
    timer: null,
    listeners: [],
    cfg() { try { return JSON.parse(safeGet(SYNC_KEY) || 'null'); } catch (e) { return null; } },
    setCfg(c) { safeSet(SYNC_KEY, JSON.stringify(c)); this.sha = null; },
    clearCfg() { try { localStorage.removeItem(SYNC_KEY); } catch (e) { /* ignore */ } this.sha = null; this.set('off'); },
    on(fn) { this.listeners.push(fn); },
    set(state, msg) { this.status = { state, at: state === 'saved' ? Date.now() : this.status.at, msg: msg || '' }; this.listeners.forEach((fn) => fn()); },
    url(c) { return 'https://api.github.com/repos/' + c.repo.trim() + '/contents/' + FILE; },
    headers(c) { return { Authorization: 'Bearer ' + c.token.trim(), Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }; },
    async pull() {
      const c = this.cfg(); if (!c) return null;
      const r = await fetch(this.url(c) + '?t=' + Date.now(), { headers: this.headers(c), cache: 'no-store' });
      if (r.status === 404) { this.sha = null; return { data: null }; }
      if (!r.ok) throw new Error(r.status === 401 ? 'GitHub rejected the token. Check it in Settings.' : 'GitHub returned ' + r.status + '.');
      const j = await r.json();
      this.sha = j.sha;
      return { data: JSON.parse(b64dec(j.content)) };
    },
    async push() {
      const c = this.cfg(); if (!c) return;
      const body = { message: 'Fit Room update ' + new Date().toISOString(), content: b64enc(JSON.stringify(FR.state, null, 1)) };
      if (this.sha) body.sha = this.sha;
      let r = await fetch(this.url(c), { method: 'PUT', headers: Object.assign({ 'Content-Type': 'application/json' }, this.headers(c)), body: JSON.stringify(body) });
      if (r.status === 409 || r.status === 422) {
        await this.pull();
        if (this.sha) body.sha = this.sha;
        r = await fetch(this.url(c), { method: 'PUT', headers: Object.assign({ 'Content-Type': 'application/json' }, this.headers(c)), body: JSON.stringify(body) });
      }
      if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'GitHub rejected the token. It needs read and write access to contents.' : 'GitHub returned ' + r.status + '.');
      const j = await r.json();
      this.sha = j.content && j.content.sha;
    },
    /* Pull, keep whichever copy is newer, push if ours wins. */
    async now() {
      if (!this.cfg()) { this.set('off'); return; }
      if (!navigator.onLine) { this.set('offline', 'You’re offline. Changes stay on this device until you reconnect.'); return; }
      this.set('syncing');
      try {
        const remote = await this.pull();
        if (remote && remote.data && (remote.data.updatedAt || 0) > (FR.state.updatedAt || 0)) {
          FR.state = FR.migrate(remote.data);
          FR.rescoreLog();
          safeSet(KEY, JSON.stringify(FR.state));
          listeners.forEach((fn) => fn());
        } else if (!remote || !remote.data || (remote.data.updatedAt || 0) < (FR.state.updatedAt || 0)) {
          await this.push();
        }
        this.set('saved');
      } catch (e) {
        this.set('error', e.message || 'Couldn’t reach GitHub. Changes are saved on this device.');
      }
    },
    schedule() {
      if (!this.cfg()) return;
      clearTimeout(this.timer);
      this.set('pending');
      this.timer = setTimeout(async () => {
        if (!navigator.onLine) { this.set('offline', 'You’re offline. Changes stay on this device until you reconnect.'); return; }
        this.set('syncing');
        try { await this.push(); this.set('saved'); } catch (e) { this.set('error', e.message); }
      }, 1500);
    }
  };
})(window.FR);
