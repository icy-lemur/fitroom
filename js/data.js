/* Fit Room: defaults, colors and date helpers. Loaded first; everything lives on window.FR. */
window.FR = window.FR || {};

(function (FR) {
  'use strict';

  FR.CATS = {
    polo: { name: 'Polos', one: 'polo', washes: true },
    pants: { name: 'Pants', one: 'pants', washes: true },
    qz: { name: 'Quarter-zips', one: 'quarter-zip', washes: true },
    belt: { name: 'Belts', one: 'belt', washes: false },
    shoes: { name: 'Shoes', one: 'shoes', washes: false }
  };
  FR.CAT_ORDER = ['polo', 'pants', 'qz', 'belt', 'shoes'];

  /* Scoring families: the score tables know these. New items pick the closest one. */
  FR.FAMILIES = {
    polo: { white: 'White', navy: 'Navy', blue: 'Light blue', grey: 'Heather grey', black: 'Black', other: 'Other color' },
    pants: { black: 'Black', tan: 'Tan or khaki', navy: 'Navy', grey: 'Grey', olive: 'Olive', other: 'Other color' },
    qz: { oat: 'Oatmeal or cream', navy: 'Navy', grey: 'Heather grey', black: 'Black', other: 'Other color' },
    belt: { brown: 'Brown', black: 'Black', tan: 'Tan' },
    shoes: { white: 'White', other: 'Other' }
  };

  FR.SHORTS = '#d9d6cf';
  FR.PIPING = '#f4f1ea';

  FR.defaultData = function () {
    const item = (id, cat, name, color, family, extra) => Object.assign(
      { id, cat, name, color, family, qty: 1, wears: cat === 'qz' ? 2 : 1, owned: true, retired: false }, extra || {});
    return {
      version: 1,
      updatedAt: 0,
      settings: {
        startDate: '2027-05-24',
        weeks: 12,
        wfhDays: [1, 5],
        laundryDay: 0,
        qzDaily: true,
        noRepeatWeek: true,
        avoidTwoWeeks: true,
        calTime: '07:00',
        holidays: ['2027-05-31', '2027-07-05'],
        daysOff: []
      },
      items: [
        item('polo-white', 'polo', 'White polo', '#f2f2ef', 'white'),
        item('polo-navy', 'polo', 'Navy polo', '#232f4b', 'navy'),
        item('polo-blue', 'polo', 'Light blue polo', '#9fbfe0', 'blue'),
        item('polo-grey', 'polo', 'Heather grey polo', '#a2a5aa', 'grey'),
        item('polo-black', 'polo', 'Black polo', '#1b1c1f', 'black'),
        item('pants-black', 'pants', 'Black chinos', '#1d1e21', 'black'),
        item('pants-tan', 'pants', 'Light tan chinos', '#cdb48f', 'tan'),
        item('pants-navy', 'pants', 'Navy chinos', '#1e2a44', 'navy', { owned: false }),
        item('qz-oat', 'qz', 'Oatmeal quarter-zip', '#d9ccb4', 'oat'),
        item('qz-navy', 'qz', 'Navy quarter-zip', '#26324e', 'navy', { owned: false }),
        item('qz-grey', 'qz', 'Heather grey quarter-zip', '#8f9399', 'grey', { owned: false }),
        item('belt-brown', 'belt', 'Dark brown belt', '#4a2f1d', 'brown'),
        item('belt-black', 'belt', 'Black belt', '#151515', 'black'),
        item('shoes-white', 'shoes', 'White Club C 85s', '#f4f4f2', 'white')
      ],
      plan: {},
      meetings: {},
      log: {},
      laundry: { used: {}, washes: [] }
    };
  };

  /* ---------- color ---------- */
  FR.lstar = function (hex) {
    const n = parseInt(String(hex).replace('#', ''), 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    const y = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
    return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
  };
  FR.isDark = (hex) => FR.lstar(hex) < 55;
  FR.textOn = (hex) => (FR.isDark(hex) ? '#ffffff' : '#2b2a24');
  FR.shade = function (hex, f) {
    const n = parseInt(String(hex).replace('#', ''), 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f))));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  };

  /* ---------- dates (local, YYYY-MM-DD) ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  FR.iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  FR.parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  FR.addDays = (s, n) => { const d = FR.parse(s); d.setDate(d.getDate() + n); return FR.iso(d); };
  FR.dow = (s) => FR.parse(s).getDay();
  FR.diffDays = (a, b) => Math.round((FR.parse(b) - FR.parse(a)) / 86400000);
  FR.DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  FR.DOW_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  FR.MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  FR.MON_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  FR.short = (s) => { const d = FR.parse(s); return FR.MON[d.getMonth()] + ' ' + d.getDate(); };
  FR.long = (s) => { const d = FR.parse(s); return FR.MON_LONG[d.getMonth()] + ' ' + d.getDate(); };

  FR.today = function () {
    const q = new URLSearchParams(location.search).get('today');
    return q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : FR.iso(new Date());
  };
  FR.mondayOf = (s) => { const w = FR.dow(s); return FR.addDays(s, w === 0 ? -6 : 1 - w); };
})(window.FR);
