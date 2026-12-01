// History list and the suggestions ("guidance") screen.
import { exCount, h, icon, prettyDate, fmtNum, toDisplayWeight, wUnit, fmtWeight } from '../util.js';
import { S, update, isImperial } from '../store.js';
import { exerciseById, TYPES } from '../data.js';
import { allSuggestions, lighterWeek } from '../insights.js';
import { nav, header, chips, confirmSheet, sheetBox } from './kit.js';
import { ui } from './uistate.js';
import { KIND } from './workout.js';

const FILTERS = ['All', 'Weights', 'Bike', 'Body'];

function collect(d, imp) {
  const rows = [];
  for (const w of d.workouts) {
    const type = w.type || 'Weights';
    const isLift = type === 'Weights';
    rows.push({ kind: 'Weights', date: w.date, ts: w.finishedAt || 0, id: w.id, type, title: w.name,
      sub: isLift ? exCount(w.entries.length) + ' · ' + Math.max(1, Math.round(((w.finishedAt || 0) - (w.startedAt || 0)) / 60000)) + ' min' : (w.activity || type) + ' · ' + (w.minutes || 0) + ' min',
      remove: () => update((dd) => { dd.workouts = dd.workouts.filter((x) => x.id !== w.id); }), detail: w });
  }
  for (const l of d.cardio.logs) {
    rows.push({ kind: 'Bike', date: l.date, ts: 0, id: l.id, type: 'Cardio', title: d.cardio.activity || 'Bike', sub: l.minutes + ' min',
      remove: () => update((dd) => { dd.cardio.logs = dd.cardio.logs.filter((x) => x.id !== l.id); }) });
  }
  for (const b of d.body) {
    const bits = [];
    if (b.weightKg != null) bits.push(fmtWeight(b.weightKg, imp));
    if (b.waistCm != null) bits.push('waist');
    rows.push({ kind: 'Body', date: b.date, ts: 0, id: b.id, type: 'Other', title: 'Body log', sub: bits.join(' · ') || 'Measurements',
      remove: () => update((dd) => { dd.body = dd.body.filter((x) => x.id !== b.id); }) });
  }
  rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.ts - a.ts));
  return rows;
}

export function history() {
  const d = S.data;
  const imp = isImperial();
  const el = h('div');
  el.append(header('History'));
  const list = h('div', { class: 'mt8' });
  const draw = () => {
    const rows = collect(d, imp).filter((r) => ui.histFilter === 'All' || r.kind === ui.histFilter);
    list.replaceChildren(...(rows.length ? rows.map((r) => {
      const T = TYPES[r.type] || TYPES.Other;
      return h('button', { class: 'li', onClick: () => detail(r, imp) },
        h('span', { class: 'badge', style: 'background:' + T.color }, icon(r.kind === 'Body' ? 'body' : T.icon, 22)),
        h('span', { class: 'grow' }, h('b', null, r.title), h('br'), h('span', { class: 'sub' }, prettyDate(r.date) + ' · ' + r.sub)),
        icon('chevron', 20, 2, 'var(--muted)'));
    }) : [h('div', { class: 'sub mt12' }, 'Nothing here yet.')]));
  };
  const wrap = h('div');
  const drawChips = () => wrap.replaceChildren(chips(FILTERS, ui.histFilter, (v) => { ui.histFilter = v; drawChips(); draw(); }));
  drawChips();
  el.append(h('div', { class: 'mt8' }, wrap), list);
  draw();
  return el;
}

function detail(r, imp) {
  const kids = [h('div', { class: 'sub mt6' }, prettyDate(r.date) + ' · ' + r.sub)];
  if (r.detail && r.detail.entries) {
    r.detail.entries.forEach((e) => {
      const lib = exerciseById(S.data, e.exId);
      kids.push(h('div', { class: 'mt12' }, h('b', null, lib.name),
        h('div', { class: 'sub' }, e.sets.map((s) => fmtNum(toDisplayWeight(s.w, imp)) + ' ' + wUnit(imp) + ' × ' + s.r).join(' · ') + (e.pain ? ' · pain' : e.effort ? ' · ' + e.effort : ''))));
    });
  }
  kids.push(h('button', { class: 'btn bad', onClick: () => { nav.closeSheet(); confirmSheet({ title: 'Delete this entry?', text: 'This cannot be undone.', confirm: 'Delete', danger: true, onConfirm: () => { r.remove(); nav.toast('Deleted'); } }); } }, 'Delete'));
  kids.push(h('button', { class: 'btn ghost', onClick: () => nav.closeSheet() }, 'Close'));
  nav.sheet(sheetBox(r.title, ...kids));
}

export function guidance() {
  const d = S.data;
  const imp = isImperial();
  const el = h('div');
  el.append(header('Suggestions'));
  if (!d.settings.suggestions) {
    el.append(h('div', { class: 'card' }, h('div', { class: 'sub' }, 'Suggestions are off. Turn them on in Settings.')));
    return el;
  }
  if (lighterWeek(d)) {
    el.append(h('div', { class: 'card warn' }, h('b', null, 'Take it lighter next time'), h('div', { class: 'sub' }, 'Your last workouts felt hard or hurt. Weights are about 10% lower.')));
  }
  const list = allSuggestions(d);
  if (!list.length) {
    el.append(h('div', { class: 'card' }, h('b', null, 'Nothing yet'), h('div', { class: 'sub' }, 'Finish a workout to get suggestions.')));
    return el;
  }
  list.forEach((s) => {
    const [cls, label] = KIND[s.kind] || ['', ''];
    const open = !!ui.whyOpen[s.exId];
    const wTxt = s.w != null ? fmtNum(toDisplayWeight(s.w, imp)) + ' ' + wUnit(imp) + ' × ' + s.reps : '';
    el.append(h('div', { class: 'card' },
      h('div', { class: 'row bt' }, h('div', { class: 'grow' }, h('b', null, s.name), h('div', { class: 'sub' }, s.text + (wTxt ? ' · ' + wTxt : ''))), h('span', { class: 'tag ' + cls }, label)),
      s.rest ? h('div', { class: 'sub mt6' }, s.rest) : null,
      h('button', { class: 'chip mt8', 'aria-expanded': open ? 'true' : 'false', onClick: () => { ui.whyOpen[s.exId] = !open; nav.render(); } }, 'Why?'),
      open ? h('div', { class: 'sub mt8' }, s.why) : null));
  });
  return el;
}
