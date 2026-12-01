// Body tab: weight chart and measurements, log screen, profile and goals.
import { h, icon, svgEl, isoDate, prettyDate, uid, ageFrom, toDisplayWeight, fromDisplayWeight, toDisplayLen, fromDisplayLen, fmtNum, fmtWeight, wUnit, lUnit, r1 } from '../util.js';
import { S, update, isImperial } from '../store.js';
import { navyBodyFat, waistToHeight } from '../engine.js';
import { latestBody } from '../insights.js';
import { nav, header, chip, num } from './kit.js';
import { ui } from './uistate.js';

const FIELDS = [
  ['weightKg', 'Weight', 'w'], ['waistCm', 'Waist', 'l'], ['neckCm', 'Neck', 'l'], ['hipsCm', 'Hips', 'l'],
  ['chestCm', 'Chest', 'l'], ['armCm', 'Upper arm', 'l'], ['thighCm', 'Thigh', 'l'], ['restingHr', 'Resting heart rate', 'hr']
];
const RANGE = { w: [20, 500], l: [5, 300], hr: [25, 230] };

/** Latest value of a field and the one before it. */
function lastTwo(entries, key) {
  const vals = entries.filter((e) => e[key] != null);
  return [vals[0] ? vals[0][key] : null, vals[1] ? vals[1][key] : null, vals[0] ? vals[0].date : null];
}

function fmtField(kind, v, imp) {
  if (v == null) return '–';
  if (kind === 'w') return fmtWeight(v, imp);
  if (kind === 'l') return fmtNum(toDisplayLen(v, imp)) + ' ' + lUnit(imp);
  return String(Math.round(v));
}
function deltaTag(kind, cur, prev, imp) {
  if (cur == null || prev == null) return null;
  const diff = kind === 'w' ? toDisplayWeight(cur, imp) - toDisplayWeight(prev, imp) : (kind === 'l' ? toDisplayLen(cur, imp) - toDisplayLen(prev, imp) : cur - prev);
  const r = r1(diff);
  if (r === 0) return h('span', { class: 'tag' }, 'Same');
  const unit = kind === 'w' ? ' ' + wUnit(imp) : (kind === 'l' ? ' ' + lUnit(imp) : '');
  return h('span', { class: 'tag ' + (r < 0 ? 'g' : 'a') }, (r < 0 ? '−' : '+') + fmtNum(Math.abs(r)) + unit);
}

function chart(points) {
  const W = 322, H = 120;
  const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, width: '100%', height: 110, role: 'img', 'aria-label': 'Weight over time' });
  svg.append(svgEl('line', { x1: 0, y1: 110, x2: W, y2: 110, stroke: 'var(--line)' }));
  svg.append(svgEl('line', { x1: 0, y1: 10, x2: W, y2: 10, stroke: 'var(--line2)' }));
  if (points.length < 1) return svg;
  const vals = points.map((p) => p.v);
  let lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
  if (hi - lo < 1) { hi += 0.5; lo -= 0.5; }
  const xs = (i) => (points.length === 1 ? W / 2 : 8 + (i * (W - 16)) / (points.length - 1));
  const ys = (v) => 100 - ((v - lo) / (hi - lo)) * 80;
  if (points.length > 1) svg.append(svgEl('polyline', { points: points.map((p, i) => xs(i).toFixed(1) + ',' + ys(p.v).toFixed(1)).join(' '), fill: 'none', stroke: 'var(--accent-ink)', 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
  points.forEach((p, i) => svg.append(svgEl('circle', { cx: xs(i).toFixed(1), cy: ys(p.v).toFixed(1), r: 5, fill: 'var(--accent-ink)' })));
  return svg;
}

export function body() {
  const d = S.data;
  const imp = isImperial();
  const entries = latestBody(d);
  const el = h('div');
  el.append(h('h1', { class: 'h1' }, 'Body'));
  const [w, wPrev] = lastTwo(entries, 'weightKg');
  if (w == null) {
    el.append(h('div', { class: 'card' }, h('b', null, 'No weigh-ins yet'), h('div', { class: 'sub' }, 'Log your weight to see your line.')));
  } else {
    const pts = entries.filter((e) => e.weightKg != null).slice(0, 14).reverse().map((e) => ({ v: toDisplayWeight(e.weightKg, imp) }));
    el.append(h('div', { class: 'card' },
      h('div', { class: 'row bt' }, h('span', { class: 'big' }, fmtWeight(w, imp)), deltaTag('w', w, wPrev, imp)),
      h('div', { class: 'mt8' }, chart(pts))));
  }
  const [waist] = lastTwo(entries, 'waistCm');
  const [neck] = lastTwo(entries, 'neckCm');
  const [hips] = lastTwo(entries, 'hipsCm');
  const bf = navyBodyFat(d.profile.sex, d.profile.heightCm, waist, neck, hips);
  const whtr = waistToHeight(waist, d.profile.heightCm);
  el.append(h('div', { class: 'grid2' },
    h('div', { class: 'card' }, h('div', { class: 'sub' }, 'Body fat (estimate)'), h('div', { class: 'num', style: 'font-size:22px' }, bf != null ? '≈ ' + bf + ' %' : '–'),
      bf == null ? h('div', { class: 'sub' }, d.profile.sex ? 'Needs waist and neck' : 'Set sex in Profile') : null),
    h('div', { class: 'card' }, h('div', { class: 'sub' }, 'Waist ÷ height'), h('div', { class: 'num', style: 'font-size:22px' }, whtr != null ? String(whtr) : '–'),
      h('div', { class: 'sub' }, 'Aim: under 0.5'))));
  const rows = FIELDS.filter((f) => f[0] !== 'weightKg');
  const any = rows.some((f) => lastTwo(entries, f[0])[0] != null);
  if (any) {
    el.append(h('div', { class: 'card', style: 'padding:6px 14px' }, rows.filter((f) => lastTwo(entries, f[0])[0] != null).map((f, i, arr) => {
      const [cur, prev] = lastTwo(entries, f[0]);
      return h('div', { class: 'row bt', style: 'min-height:48px;' + (i < arr.length - 1 ? 'border-bottom:1px solid var(--line2)' : '') },
        h('span', null, f[1]), h('span', { class: 'row g10' }, h('b', { class: 'num' }, fmtField(f[2], cur, imp)), deltaTag(f[2], cur, prev, imp)));
    })));
  }
  el.append(h('button', { class: 'btn', onClick: () => { ui.measureDate = isoDate(); nav.go('measure'); } }, 'Log'));
  el.append(h('button', { class: 'li mt8', onClick: () => nav.go('profile') }, h('b', { class: 'grow' }, 'Profile and goals'), icon('chevron', 20, 2, 'var(--muted)')));
  return el;
}

export function measure() {
  const d = S.data;
  const imp = isImperial();
  const entries = latestBody(d);
  const el = h('div');
  el.append(header('Log'));
  el.append(h('label', { class: 'lbl', for: 'md' }, 'Date'));
  el.append(h('input', { id: 'md', class: 'inp', type: 'date', value: ui.measureDate || isoDate(), max: isoDate(), onChange: (e) => { ui.measureDate = e.target.value; } }));
  const inputs = {};
  const grid = h('div', { class: 'grid2' });
  FIELDS.forEach(([key, label, kind]) => {
    const last = lastTwo(entries, key)[0];
    const unit = kind === 'w' ? wUnit(imp) : (kind === 'l' ? lUnit(imp) : 'beats per minute');
    const ph = last != null ? (kind === 'w' ? fmtNum(toDisplayWeight(last, imp)) : (kind === 'l' ? fmtNum(toDisplayLen(last, imp)) : String(Math.round(last)))) : unit;
    const inp = h('input', { id: 'f-' + key, class: 'inp', inputmode: 'decimal', placeholder: ph, autocomplete: 'off' });
    inputs[key] = [inp, kind];
    grid.append(h('div', null, h('label', { class: 'lbl', for: 'f-' + key }, label + (kind === 'hr' ? '' : ' (' + unit + ')')), inp));
  });
  el.append(grid);
  el.append(h('button', { class: 'btn', onClick: () => {
    const vals = {};
    for (const [key, [inp, kind]] of Object.entries(inputs)) {
      const raw = num(inp.value);
      if (!Number.isFinite(raw)) continue;
      const v = kind === 'w' ? fromDisplayWeight(raw, imp) : (kind === 'l' ? fromDisplayLen(raw, imp) : raw);
      const [lo, hi] = RANGE[kind];
      if (v < lo || v > hi) { nav.toast(key === 'weightKg' ? 'Check the weight' : 'Check the numbers'); return; }
      vals[key] = Math.round(v * 100) / 100;
    }
    if (!Object.keys(vals).length) { nav.toast('Enter at least one number'); return; }
    const date = (document.getElementById('md').value) || isoDate();
    update((dd) => {
      const ex = dd.body.find((b) => b.date === date);
      if (ex) Object.assign(ex, vals); else dd.body.push(Object.assign({ id: uid(), date }, vals));
    });
    nav.toast('Saved');
    nav.back();
  } }, 'Save'));
  return el;
}

export function profile() {
  const d = S.data;
  const p = d.profile;
  const imp = isImperial();
  const entries = latestBody(d);
  const [w] = lastTwo(entries, 'weightKg');
  const age = ageFrom(p.birthday);
  const el = h('div');
  el.append(header('Profile and goals'));
  el.append(h('div', { class: 'card row bt' },
    h('div', null, h('div', { class: 'sub' }, 'Height'), h('b', null, p.heightCm ? fmtField('l', p.heightCm, imp) : '–')),
    age != null ? h('div', { class: 'r' }, h('div', { class: 'sub' }, 'Age'), h('b', null, String(age))) : null,
    h('div', { class: 'r' }, h('div', { class: 'sub' }, 'Weight'), h('b', null, w != null ? fmtWeight(w, imp) : '–'))));
  el.append(h('label', { class: 'lbl', for: 'ph' }, 'Height (' + lUnit(imp) + ')'));
  el.append(h('input', { id: 'ph', class: 'inp', inputmode: 'decimal', value: p.heightCm ? String(r1(toDisplayLen(p.heightCm, imp))) : '', autocomplete: 'off' }));
  el.append(h('label', { class: 'lbl', for: 'bd' }, 'Birthday'));
  el.append(h('input', { id: 'bd', class: 'inp', type: 'date', value: p.birthday || '', autocomplete: 'bday' }));
  el.append(h('div', { class: 'sub mt14' }, 'Sex'));
  const sexWrap = h('div', { class: 'chips tight' });
  const drawSex = () => {
    sexWrap.replaceChildren(...[['male', 'Male'], ['female', 'Female'], ['', 'Skip']].map(([v, l]) => chip(l, (p.sex || '') === v, () => { update((dd) => { dd.profile.sex = v; }); })));
  };
  drawSex();
  el.append(sexWrap);
  el.append(h('div', { class: 'grid2' },
    h('div', null, h('label', { class: 'lbl', for: 'gw' }, 'Goal weight (' + wUnit(imp) + ')'), h('input', { id: 'gw', class: 'inp', inputmode: 'decimal', value: p.goalWeightKg ? String(r1(toDisplayWeight(p.goalWeightKg, imp))) : '', placeholder: wUnit(imp), autocomplete: 'off' })),
    h('div', null, h('label', { class: 'lbl', for: 'gd' }, 'Goal date'), h('input', { id: 'gd', class: 'inp', type: 'date', value: p.goalDate || '' }))));
  el.append(h('label', { class: 'lbl', for: 'pn' }, 'Pain notes'));
  el.append(h('input', { id: 'pn', class: 'inp', value: p.painNotes || '', placeholder: 'Optional', autocomplete: 'off' }));
  el.append(h('button', { class: 'btn', onClick: () => {
    const get = (id) => document.getElementById(id).value;
    const hv = num(get('ph')), gv = num(get('gw'));
    const heightCm = Number.isFinite(hv) ? fromDisplayLen(hv, imp) : null;
    if (heightCm != null && (heightCm < 80 || heightCm > 250)) { nav.toast('Check the height'); return; }
    const goalKg = Number.isFinite(gv) ? fromDisplayWeight(gv, imp) : null;
    if (goalKg != null && (goalKg < 20 || goalKg > 500)) { nav.toast('Check the goal weight'); return; }
    update((dd) => {
      dd.profile.heightCm = heightCm != null ? Math.round(heightCm * 10) / 10 : dd.profile.heightCm;
      dd.profile.birthday = get('bd');
      dd.profile.goalWeightKg = goalKg != null ? Math.round(goalKg * 10) / 10 : null;
      dd.profile.goalDate = get('gd');
      dd.profile.painNotes = get('pn');
    });
    nav.toast('Saved');
    nav.back();
  } }, 'Save'));
  return el;
}
