/* Fit Room: routing, events and startup. */
(function (FR) {
  'use strict';

  const view = document.getElementById('view');
  const sheet = document.getElementById('sheet');
  const toastEl = document.getElementById('toast');
  const ui = { planWeek: null, reportTab: 'Overview', reportCat: 'polo', reportSel: null, wardSel: 'polo-white', setTab: 'Week', swap: null, wore: null, confirmReset: false };

  const ROUTES = ['today', 'day', 'plan', 'laundry', 'report', 'wardrobe', 'settings'];
  const route = () => { const r = (location.hash || '#today').slice(1).split('-')[0]; return ROUTES.includes(r) ? r : 'today'; };
  /* #day-2027-06-01 opens that day in the Today layout. */
  const dayArg = () => { const m = /^#day-(\d{4}-\d{2}-\d{2})$/.exec(location.hash); return m ? m[1] : null; };

  function nav() {
    const r = route() === 'day' ? 'today' : route();
    const links = (cls) => FR.NAV.map(([k, n]) => `<a href="#${k}" ${r === k ? 'aria-current="page"' : ''}>${FR.ICONS[k]}<span>${n}</span></a>`).join('');
    document.getElementById('tabNav').innerHTML = links();
    document.getElementById('sideNav').innerHTML = links() + `<a href="#settings" ${r === 'settings' ? 'aria-current="page"' : ''}>${FR.ICONS.settings}<span>Settings</span></a>`;
    const w = FR.firstWeek();
    const weeks = Array.from({ length: FR.state.settings.weeks }, (_, i) => `<span style="height:6px;border-radius:2px;background:${i < w ? '#1c2230' : i === w ? '#6b727d' : '#e3e5e8'}"></span>`).join('');
    const sync = FR.sync.cfg() ? (FR.sync.status.state === 'saved' ? 'Saved to your repo' : FR.sync.status.state === 'error' ? 'Sync needs attention' : 'Syncing with your repo') : 'Saved on this device';
    document.getElementById('sideFoot').innerHTML = `Internship<b>Week ${w + 1} of ${FR.state.settings.weeks}</b><span style="display:grid;grid-template-columns:repeat(${FR.state.settings.weeks},minmax(0,1fr));gap:2px;margin-bottom:10px">${weeks}</span>${sync}`;
  }

  function render(opts) {
    const r = route();
    if (r === 'plan' && ui.planWeek === null) ui.planWeek = Math.max(0, Math.min(FR.state.settings.weeks - 2, FR.firstWeek()));
    /* Fill any unplanned week the screen is about to show. */
    const need = r === 'plan' ? [ui.planWeek, ui.planWeek + 1] : r === 'day' && dayArg() && FR.inRange(dayArg()) ? [FR.weekIndex(dayArg())] : [];
    let filled = false;
    need.filter((w) => w >= 0 && w < FR.state.settings.weeks).forEach((w) => {
      const before = JSON.stringify(FR.weekDays(w).map((d) => FR.state.plan[d] || null));
      FR.planWeek(w);
      if (before !== JSON.stringify(FR.weekDays(w).map((d) => FR.state.plan[d] || null))) filled = true;
    });
    if (filled) FR.save({ quiet: true, derived: true });
    const html = r === 'plan' ? FR.V.plan(ui.planWeek) : r === 'day' ? FR.V.today(ui, dayArg()) : FR.V[r](ui);
    const y = window.scrollY;
    view.innerHTML = html;
    nav();
    const dname = r === 'day' && dayArg() ? FR.DOW_LONG[FR.dow(dayArg())] + ' ' + FR.short(dayArg()) : '';
    document.title = (dname || (r === 'today' ? 'Today' : r.charAt(0).toUpperCase() + r.slice(1))) + ', Fit Room';
    if (opts && opts.keepScroll) window.scrollTo(0, y); else if (!(opts && opts.noScroll)) window.scrollTo(0, 0);
  }

  function openSheet(html) {
    sheet.innerHTML = html;
    if (!sheet.open) { try { sheet.showModal(); } catch (e) { sheet.setAttribute('open', ''); } }
  }
  function closeSheet() { if (sheet.open) sheet.close(); ui.swap = null; ui.wore = null; }
  sheet.addEventListener('click', (e) => { if (e.target === sheet) closeSheet(); });
  sheet.addEventListener('close', () => { ui.swap = null; ui.wore = null; });

  let toastTimer = null;
  function toast(msg, undo) {
    toastEl.innerHTML = FR.esc(msg) + (undo ? ' <button type="button" id="toastUndo">Undo</button>' : '');
    toastEl.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('on'), undo ? 6000 : 2600);
    if (undo) document.getElementById('toastUndo').onclick = () => { undo(); toastEl.classList.remove('on'); };
  }

  const swapHtml = () => FR.V.swapSheet(ui.swap.day, ui.swap.keep, ui.swap.pick, ui.swap.more);
  const woreHtml = () => FR.V.woreSheet(ui.wore.day, ui.wore);
  const changed = () => { FR.save(); };

  /* ---------- clicks ---------- */
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type !== 'button')) return;
    const a = el.dataset.act, day = el.dataset.day, id = el.dataset.id;
    const st = FR.state.settings;
    switch (a) {
      case 'close': closeSheet(); break;
      case 'pickQz': {
        const p = FR.state.plan[day]; if (!p) break;
        p.qz = id || null; p.locked = true;
        FR.planWeek(FR.weekIndex(day), { force: true });
        changed(); render({ keepScroll: true }); break;
      }
      case 'log': {
        FR.logDay(day); closeSheet(); render({ keepScroll: true });
        toast('Logged ' + FR.DOW_LONG[FR.dow(day)], () => { FR.unlogDay(day); render({ keepScroll: true }); });
        break;
      }
      case 'unlog': FR.unlogDay(day); closeSheet(); render({ keepScroll: true }); toast('Log removed'); break;
      case 'swap': ui.swap = { day, keep: {}, pick: 0, more: false }; openSheet(swapHtml()); break;
      case 'keep': ui.swap.keep[el.dataset.k] = !ui.swap.keep[el.dataset.k]; ui.swap.pick = 0; sheet.innerHTML = swapHtml(); break;
      case 'swapMore': ui.swap.more = !ui.swap.more; sheet.innerHTML = swapHtml(); break;
      case 'wore': {
        const cur = FR.outfitIds(day) || {};
        ui.wore = { day, polo: cur.polo || null, pants: cur.pants || null, qz: cur.qz || null };
        openSheet(woreHtml()); break;
      }
      case 'wpick': ui.wore[el.dataset.k] = id || null; sheet.innerHTML = woreHtml(); { const b = sheet.querySelector(`[data-act="wpick"][data-k="${el.dataset.k}"][data-id="${id || ''}"]`); if (b) b.focus(); } break;
      case 'woreLog': {
        const snap = JSON.stringify({ log: FR.state.log, laundry: FR.state.laundry, plan: FR.state.plan });
        FR.logDay(day, ui.wore);
        FR.planWeek(FR.weekIndex(day), { force: true });
        FR.save();
        closeSheet(); render({ keepScroll: true });
        toast('Logged what you wore ' + FR.DOW_LONG[FR.dow(day)], () => { Object.assign(FR.state, JSON.parse(snap)); FR.save(); render({ keepScroll: true }); });
        break;
      }
      case 'cand': ui.swap.pick = +el.dataset.i; sheet.innerHTML = swapHtml(); sheet.querySelector(`[data-i="${el.dataset.i}"].cand`).focus(); break;
      case 'useCand': {
        const c = FR.candidates(ui.swap.day, ui.swap.keep)[+el.dataset.i];
        if (c) { FR.applySwap(ui.swap.day, c.ids); toast('Swapped ' + FR.DOW_LONG[FR.dow(ui.swap.day)]); }
        closeSheet(); render({ keepScroll: true }); break;
      }
      case 'why': openSheet(FR.V.whySheet(day)); break;
      case 'dayMenu': openSheet(FR.V.daySheet(day)); break;
      case 'meeting': {
        if (FR.state.meetings[day]) delete FR.state.meetings[day]; else FR.state.meetings[day] = true;
        const p = FR.state.plan[day]; if (p && !p.locked) FR.planWeek(FR.weekIndex(day), { force: true });
        changed(); openSheet(FR.V.daySheet(day)); render({ keepScroll: true, noScroll: true }); break;
      }
      case 'dayOff': {
        const i = st.daysOff.indexOf(day);
        if (i >= 0) st.daysOff.splice(i, 1); else { st.daysOff.push(day); delete FR.state.plan[day]; }
        FR.planWeek(FR.weekIndex(day), { force: true });
        changed(); closeSheet(); render({ keepScroll: true }); break;
      }
      case 'week': ui.planWeek = Math.max(0, Math.min(st.weeks - 2, ui.planWeek + Number(el.dataset.dir))); render(); break;
      case 'replan': {
        const w = +el.dataset.week;
        const snap = JSON.stringify(FR.weekDays(w).map((d) => [d, FR.state.plan[d] || null]));
        FR.planWeek(w, { force: true, shuffle: true });
        changed(); render({ keepScroll: true });
        toast('Week ' + (w + 1) + ' re-planned', () => { JSON.parse(snap).forEach(([d, p]) => { if (p) FR.state.plan[d] = p; else delete FR.state.plan[d]; }); FR.save(); render({ keepScroll: true }); });
        break;
      }
      case 'replanAll': replanOpen(); changed(); toast('Open days re-planned'); break;
      case 'ics': FR.download('fit-room-week-' + (+el.dataset.week + 1) + '.ics', FR.weekIcs(+el.dataset.week), 'text/calendar'); break;
      case 'used': FR.adjustUsed(id, Number(el.dataset.d)); render({ keepScroll: true }); break;
      case 'washDay': st.laundryDay = Number(el.dataset.d); changed(); render({ keepScroll: true }); break;
      case 'washDone': {
        const snap = JSON.parse(JSON.stringify(FR.state.laundry));
        FR.laundryDone(); render({ keepScroll: true });
        toast('Laundry done. Everything is clean.', () => { FR.state.laundry = snap; FR.save(); render({ keepScroll: true }); });
        break;
      }
      case 'rtab': ui.reportTab = el.dataset.v; render({ noScroll: true }); break;
      case 'rcat': ui.reportCat = el.dataset.v; render({ keepScroll: true }); break;
      case 'rsel': ui.reportSel = el.dataset.v; render({ keepScroll: true }); break;
      case 'wsel': {
        ui.wardSel = id; render({ keepScroll: true });
        const d = document.querySelector('.detail');
        if (d && window.innerWidth < 900) d.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
        break;
      }
      case 'qty': { const it = FR.item(id); it.qty = Math.max(1, Math.min(9, it.qty + Number(el.dataset.d))); changed(); render({ keepScroll: true }); break; }
      case 'wears': { const it = FR.item(id); it.wears = Math.max(1, Math.min(9, it.wears + Number(el.dataset.d))); changed(); render({ keepScroll: true }); break; }
      case 'bought': { const it = FR.item(id); it.owned = true; replanOpen(); changed(); render({ keepScroll: true }); toast(it.name + ' added to your rotation'); break; }
      case 'retire': { const it = FR.item(id); it.retired = !it.retired; replanOpen(); changed(); render({ keepScroll: true }); break; }
      case 'remove': { FR.state.items = FR.state.items.filter((i) => i.id !== id); ui.wardSel = FR.state.items[0] && FR.state.items[0].id; changed(); render({ keepScroll: true }); break; }
      case 'addItem': openSheet(FR.V.itemSheet({ cat: 'polo' })); break;
      case 'editItem': openSheet(FR.V.itemSheet(FR.item(id))); sheet.querySelector('form').dataset.id = id; break;
      case 'stab': ui.setTab = el.dataset.v; ui.confirmReset = false; render({ noScroll: true }); break;
      case 'wfh': { const d = Number(el.dataset.d); const i = st.wfhDays.indexOf(d); if (i >= 0) st.wfhDays.splice(i, 1); else st.wfhDays.push(d); replanOpen(); changed(); render({ keepScroll: true }); break; }
      case 'toggle': st[el.dataset.k] = !st[el.dataset.k]; replanOpen(); changed(); render({ keepScroll: true }); break;
      case 'rmOff': { const i = st.daysOff.indexOf(el.dataset.d); if (i >= 0) st.daysOff.splice(i, 1); replanOpen(); changed(); render({ keepScroll: true }); break; }
      case 'syncNow': FR.sync.now(); break;
      case 'disconnect': FR.sync.clearCfg(); render({ keepScroll: true }); toast('Disconnected. Data stays on this device.'); break;
      case 'export': FR.download('fit-room-backup-' + FR.today() + '.json', JSON.stringify(FR.state, null, 1), 'application/json'); break;
      case 'askReset': ui.confirmReset = true; render({ keepScroll: true }); break;
      case 'cancelReset': ui.confirmReset = false; render({ keepScroll: true }); break;
      case 'reset': FR.state = FR.defaultData(); ui.confirmReset = false; FR.ensurePlanned(); changed(); location.hash = '#today'; render(); toast('Everything reset'); break;
      default: break;
    }
  });

  /* Re-plan unlocked future days after the wardrobe or rules change. */
  function replanOpen() {
    const w = FR.firstWeek();
    for (let i = w; i < w + FR.AHEAD && i < FR.state.settings.weeks; i++) FR.planWeek(i, { force: true });
  }

  /* ---------- inputs ---------- */
  document.addEventListener('change', (e) => {
    const el = e.target;
    const st = FR.state.settings;
    if (el.dataset.set) {
      const k = el.dataset.set;
      if (k === 'weeks') st.weeks = Math.max(1, Math.min(20, Number(el.value) || 12));
      else if (k === 'laundryDay') st.laundryDay = Number(el.value);
      else if (k === 'startDate') { if (!el.value) return; st.startDate = el.value; FR.state.plan = Object.fromEntries(Object.entries(FR.state.plan).filter(([d]) => FR.state.log[d])); FR.ensurePlanned(); }
      else st[k] = el.value;
      changed(); render({ keepScroll: true });
    } else if (el.dataset.act === 'addOff' && el.value) {
      if (!st.daysOff.includes(el.value) && !st.holidays.includes(el.value)) st.daysOff.push(el.value);
      delete FR.state.plan[el.value];
      replanOpen(); changed(); render({ keepScroll: true });
    } else if (el.dataset.act === 'catChange') {
      const form = el.closest('form');
      const name = form.querySelector('[name="name"]').value;
      openSheet(FR.V.itemSheet({ cat: el.value, name }));
    } else if (el.dataset.act === 'import' && el.files && el.files[0]) {
      const r = new FileReader();
      r.onload = () => {
        try { FR.state = FR.migrate(JSON.parse(r.result)); FR.rescoreLog(); FR.ensurePlanned(); changed(); render(); toast('Backup imported'); }
        catch (err) { toast('That file isn’t a Fit Room backup'); }
      };
      r.readAsText(el.files[0]);
    }
  });

  document.addEventListener('submit', async (e) => {
    const form = e.target;
    e.preventDefault();
    if (form.dataset.form === 'item') {
      const f = new FormData(form);
      const name = String(f.get('name') || '').trim();
      const err = form.querySelector('#fNameErr');
      if (!name) { err.hidden = false; form.querySelector('#fName').focus(); return; }
      const id = form.dataset.id;
      if (id) {
        const it = FR.item(id);
        Object.assign(it, { name, color: f.get('color'), family: f.get('family') });
      } else {
        const cat = f.get('cat');
        const it = { id: FR.newId(cat), cat, name, color: f.get('color'), family: f.get('family'), qty: 1, wears: cat === 'qz' ? 2 : 1, owned: f.get('owned') !== 'no', retired: false };
        FR.state.items.push(it);
        ui.wardSel = it.id;
      }
      replanOpen(); changed(); closeSheet(); render({ keepScroll: true });
      toast(id ? 'Saved' : name + ' added');
    } else if (form.dataset.form === 'sync') {
      const f = new FormData(form);
      const repo = String(f.get('repo') || '').trim(), token = String(f.get('token') || '').trim();
      const err = form.querySelector('#syncErr');
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { err.textContent = 'Enter the repo as owner/name, like yourname/fit-room-data.'; err.hidden = false; return; }
      if (!token) { err.textContent = 'Paste an access token.'; err.hidden = false; return; }
      err.hidden = true;
      FR.sync.setCfg({ repo, token });
      await FR.sync.now();
      FR.ensurePlanned();
      render({ keepScroll: true });
      toast(FR.sync.status.state === 'saved' ? 'Connected to ' + repo : 'Couldn’t connect. See the message above.');
    }
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'fName') { const er = document.getElementById('fNameErr'); if (er) er.hidden = true; } });

  /* ---------- startup ---------- */
  FR.load();
  FR.ensurePlanned();
  FR.sync.on(() => { nav(); if (route() === 'settings' && ui.setTab === 'Sync' && !view.contains(document.activeElement && document.activeElement.closest('form'))) render({ keepScroll: true }); });
  window.addEventListener('hashchange', () => { closeSheet(); if (route() !== 'plan') ui.planWeek = null; render(); view.focus({ preventScroll: true }); });
  window.addEventListener('online', () => FR.sync.now());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && FR.sync.cfg()) FR.sync.now().then(() => { FR.ensurePlanned(); if (!sheet.open) render({ keepScroll: true }); }); });
  render();
  if (FR.sync.cfg()) FR.sync.now().then(() => { FR.ensurePlanned(); render({ keepScroll: true }); });
})(window.FR);
