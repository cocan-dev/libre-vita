// Exercise library, exercise detail and "new exercise".
import { h, icon, uid, fmtNum, toDisplayWeight, wUnit } from '../util.js';
import { S, update, isImperial } from '../store.js';
import { allExercises, exerciseById, GROUPS, EQUIP } from '../data.js';
import { historyFor } from '../insights.js';
import { nav, header, chips, chip, confirmSheet } from './kit.js';
import { ui } from './uistate.js';

export function library(params) {
  const d = S.data;
  const pick = !!params.pick;
  const el = h('div');
  el.append(h('div', { class: 'row bt' }, h('h1', { class: 'h1' }, pick ? 'Pick one' : 'Library'),
    pick ? h('button', { class: 'chip', onClick: () => nav.back() }, 'Cancel') : null));
  const list = h('div', { class: 'mt8' });
  const draw = () => {
    const q = ui.libSearch.trim().toLowerCase();
    const items = allExercises(d).filter((e) => (ui.libFilter === 'All' || e.group === ui.libFilter) && (!q || e.name.toLowerCase().includes(q)));
    list.replaceChildren(...(items.length ? items.map((e) => h('button', { class: 'li', onClick: () => nav.go('exercise', { id: e.id, pick }) },
      h('span', { class: 'grow' }, h('b', null, e.name), h('div', { class: 'sub' }, e.group + ' · ' + e.equip)),
      e.custom ? h('span', { class: 'tag' }, 'Mine') : null,
      icon('chevron', 20, 2, 'var(--muted)'))) : [h('div', { class: 'sub mt12' }, 'Nothing found.')]));
  };
  const search = h('input', { class: 'inp', type: 'search', 'aria-label': 'Search exercises', placeholder: 'Search', value: ui.libSearch, autocomplete: 'off', style: 'margin-top:12px' });
  search.addEventListener('input', () => { ui.libSearch = search.value; draw(); });
  el.append(search);
  const chipsWrap = h('div');
  const drawChips = () => chipsWrap.replaceChildren(chips(['All'].concat(GROUPS), ui.libFilter, (v) => { ui.libFilter = v; drawChips(); draw(); }, { scroll: true }));
  drawChips();
  el.append(chipsWrap);
  draw();
  el.append(list);
  el.append(h('button', { class: 'btn ghost', onClick: () => nav.go('addExercise') }, 'New exercise'));
  return el;
}

export function exercise(params) {
  const d = S.data;
  const e = exerciseById(d, params.id);
  const imp = isImperial();
  const el = h('div');
  el.append(header(e.name, { sub: e.group + ' · ' + e.equip }));
  el.append(h('div', { class: 'dash' }, 'Animation soon'));
  const muscles = h('div', { class: 'chips' }, e.prim.map((m) => h('span', { class: 'tag g' }, m)), e.sec.map((m) => h('span', { class: 'tag' }, m)));
  el.append(muscles);
  if (e.steps && e.steps.length) {
    el.append(h('div', { class: 'h2' }, 'How'));
    e.steps.forEach((s, i) => el.append(h('div', { class: 'row top mt8' }, h('span', { class: 'tag g n' }, String(i + 1)), h('span', { class: 'grow' }, s))));
  }
  if (e.safety) el.append(h('div', { class: 'card warn' }, h('span', { class: 'tag a' }, 'Watch out'), h('div', { class: 'mt8' }, e.safety)));
  const last = historyFor(d, e.id)[0];
  let lastTxt = 'No logs yet';
  if (last) {
    const done = last.sets.filter((s) => s.done);
    const w = Math.max.apply(null, done.map((s) => s.w));
    lastTxt = fmtNum(toDisplayWeight(w, imp)) + ' ' + wUnit(imp) + ' × ' + Math.min.apply(null, done.filter((s) => s.w === w).map((s) => s.r));
  }
  el.append(h('div', { class: 'card row bt' }, h('span', { class: 'sub' }, 'Last time'), h('b', null, lastTxt)));
  if (params.pick) {
    const s = ui.sessionDraft;
    el.append(h('button', { class: 'btn', onClick: () => {
      if (s && !s.exercises.some((x) => x.exId === e.id)) s.exercises.push({ exId: e.id, sets: 2 });
      nav.toast('Added');
      history.go(-2);
    } }, 'Add to session'));
  }
  if (e.custom) {
    el.append(h('button', { class: 'btn bad', onClick: () => confirmSheet({ title: 'Delete "' + e.name + '"?', text: 'It is removed from sessions too.', confirm: 'Delete', danger: true, onConfirm: () => {
      update((dd) => {
        dd.customExercises = dd.customExercises.filter((x) => x.id !== e.id);
        dd.sessions.forEach((s) => { s.exercises = s.exercises.filter((x) => x.exId !== e.id); });
      });
      if (ui.sessionDraft) ui.sessionDraft.exercises = ui.sessionDraft.exercises.filter((x) => x.exId !== e.id);
      nav.back();
    } }) }, 'Delete exercise'));
  }
  return el;
}

export function addExercise() {
  const form = { name: '', group: 'Legs', equip: 'Machine', range: '10-12' };
  const el = h('div');
  el.append(header('New exercise'));
  el.append(h('label', { class: 'lbl', for: 'xn' }, 'Name'));
  const name = h('input', { id: 'xn', class: 'inp', placeholder: 'Seated row, wide grip', autocomplete: 'off' });
  el.append(name);
  const g = h('div'), q = h('div'), r = h('div');
  const dg = () => g.replaceChildren(chips(GROUPS, form.group, (v) => { form.group = v; dg(); }));
  const dq = () => q.replaceChildren(chips(EQUIP, form.equip, (v) => { form.equip = v; dq(); }));
  const dr = () => r.replaceChildren(chips(['8-10', '10-12', '12-15'], form.range, (v) => { form.range = v; dr(); }));
  dg(); dq(); dr();
  el.append(h('div', { class: 'h2' }, 'Muscle group'), g, h('div', { class: 'h2' }, 'Equipment'), q, h('div', { class: 'h2' }, 'Reps'), r);
  el.append(h('button', { class: 'btn', onClick: () => {
    const nm = name.value.trim();
    if (!nm) { nav.toast('Give it a name'); name.focus(); return; }
    const [lo, hi] = form.range.split('-').map(Number);
    update((dd) => {
      dd.customExercises.push({ id: 'c-' + uid(), name: nm, group: form.group, equip: form.equip, range: [lo, hi], step: form.equip === 'Dumbbell' ? 2 : 2.5, prim: [form.group], sec: [], steps: [], safety: '', custom: true });
    });
    nav.toast('Saved');
    nav.back();
  } }, 'Save'));
  return el;
}
