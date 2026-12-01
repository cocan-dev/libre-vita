// Small helpers: DOM builder, icons, dates, unit formatting. No dependencies.

const SVGNS = 'http://www.w3.org/2000/svg';

/** Build a DOM element. props: class, style (string|object), on* handlers, value, disabled... */
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') { if (typeof v === 'string') el.style.cssText = v; else Object.assign(el.style, v); }
      else if (k.length > 2 && k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked' || k === 'disabled' || k === 'selected') el[k] = !!v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  append(el, kids);
  return el;
}

export function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k.nodeType ? k : document.createTextNode(String(k)));
  }
  return el;
}

const PATHS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  weights: 'M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11',
  cardio: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  mobility: 'M12 2.5a1.8 1.8 0 1 0 0 3.6a1.8 1.8 0 0 0 0-3.6zM12 8v6M6 11l6-3 6 3M9 21l3-7 3 7',
  other: 'M12 3l2.5 6 6.5.5-5 4.3 1.6 6.4L12 16.8 6.4 20.2 8 13.8 3 9.5l6.5-.5z',
  body: 'M3 12h4l3-8 4 16 3-8h4',
  library: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4zM5 17a3 3 0 0 1 3-3h11',
  settings: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4',
  back: 'M15 5l-7 7 7 7',
  chevron: 'M9 5l7 7-7 7',
  check: 'M5 12l5 5 9-10',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  x: 'M6 6l12 12M18 6L6 18',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z',
  search: 'M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM21 21l-5-5'
};

export function icon(name, size = 22, stroke = 2, color) {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('width', size); s.setAttribute('height', size);
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none');
  s.setAttribute('stroke', color || 'currentColor'); s.setAttribute('stroke-width', stroke);
  s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(SVGNS, 'path');
  p.setAttribute('d', PATHS[name] || '');
  s.append(p);
  return s;
}

export function svgEl(tag, attrs) {
  const e = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
  return e;
}

// ---------- ids and dates ----------
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const p2 = (n) => String(n).padStart(2, '0');
export const isoDate = (d = new Date()) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
export const parseIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
/** Monday = 0 ... Sunday = 6 */
export const dayIdx = (d = new Date()) => (d.getDay() + 6) % 7;
export const addDays = (iso, n) => { const d = parseIso(iso); d.setDate(d.getDate() + n); return isoDate(d); };
export const daysBetween = (a, b) => Math.round((parseIso(b) - parseIso(a)) / 86400000);
export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function prettyDate(iso) {
  const d = parseIso(iso);
  return DAY_SHORT[dayIdx(d)] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
}
export function ageFrom(birthIso, now = new Date()) {
  if (!birthIso) return null;
  const b = parseIso(birthIso);
  let a = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) a--;
  return a;
}

// ---------- units (data is always stored in kg and cm) ----------
export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;
export const toDisplayWeight = (kg, imperial) => (imperial ? kg / KG_PER_LB : kg);
export const fromDisplayWeight = (v, imperial) => (imperial ? v * KG_PER_LB : v);
export const toDisplayLen = (cm, imperial) => (imperial ? cm / CM_PER_IN : cm);
export const fromDisplayLen = (v, imperial) => (imperial ? v * CM_PER_IN : v);
export const r1 = (n) => Math.round(n * 10) / 10;
export function fmtNum(n) { const v = r1(n); return Number.isInteger(v) ? String(v) : v.toFixed(1); }
export const wUnit = (imperial) => (imperial ? 'lb' : 'kg');
export const lUnit = (imperial) => (imperial ? 'in' : 'cm');
export function fmtWeight(kg, imperial) { return fmtNum(toDisplayWeight(kg, imperial)) + ' ' + wUnit(imperial); }
export function fmtLen(cm, imperial) { return fmtNum(toDisplayLen(cm, imperial)) + ' ' + lUnit(imperial); }
export const mmss = (n) => Math.floor(n / 60) + ':' + p2(Math.max(0, n) % 60);
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const exCount = (n) => n + (n === 1 ? ' exercise' : ' exercises');
