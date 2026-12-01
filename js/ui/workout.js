// Workout logging screen, start/finish, and the summary with "next time" targets.
import { h, icon, isoDate, uid, fmtNum, toDisplayWeight, fromDisplayWeight, wUnit, r1 } from '../util.js';
import { S, update, isImperial } from '../store.js';
import { exerciseById } from '../data.js';
import { targetFor, historyFor, allSuggestions, cardioInfo, lighterWeek } from '../insights.js';
import { nav, header, chip, confirmSheet, num } from './kit.js';
import { ui } from './uistate.js';

export const KIND = {
  up: ['g', 'Heavier'], soon: ['a', 'Soon'], reps: ['a', '+1 rep'], same: ['', 'Same'],
  down: ['r', 'Lighter'], lighter: ['a', 'Lighter'], swap: ['r', 'Swap'], start: ['', 'Start']
};

let wake = null;
async function acquireWake() {
  try { if (!wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) { /* not available */ }
}
function releaseWake() { try { if (wake) wake.release(); } catch (e) { /* ignore */ } wake = null; }

export function startWorkout(sid) {
  const d = S.data;
  if (d.draft && d.draft.sid === sid) { nav.go('workout'); return; }
  const begin = () => {
    update((dd) => {
      const s = dd.sessions.find((x) => x.id === sid);
      if (!s) return;
      const entries = s.exercises.map((sx) => {
        const t = targetFor(dd, sx);
        const n = t.sets || sx.sets || 2;
        const w = t.w != null ? t.w : 0;
        return { exId: sx.exId, sets: Array.from({ length: n }, () => ({ w, r: t.reps, done: false })), effort: null, pain: false, tip: t.text };
      });
      dd.draft = { id: uid(), sid, name: s.name, date: isoDate(), startedAt: Date.now(), entries, restEnd: 0 };
    });
    nav.go('workout');
  };
  if (d.draft) {
    confirmSheet({ title: 'Workout in progress', text: 'Discard it and start this one?', confirm: 'Discard and start', danger: true, onConfirm: begin });
  } else begin();
}

function discardDraft() {
  update((d) => { d.draft = null; });
  releaseWake();
  nav.tab('today');
}

function lastLine(d, exId, imp) {
  const hs = historyFor(d, exId)[0];
  if (!hs) return null;
  const done = hs.sets.filter((s) => s.done);
  const w = Math.max.apply(null, done.map((s) => s.w));
  const reps = done.filter((s) => s.w === w).map((s) => s.r);
  return 'Last: ' + fmtNum(toDisplayWeight(w, imp)) + ' ' + wUnit(imp) + ' × ' + Math.min.apply(null, reps);
}

function stepper({ value, label, step, min = 0, decimals, onSet, aria }) {
  const input = h('input', { type: 'text', inputmode: decimals ? 'decimal' : 'numeric', value: String(value), 'aria-label': aria, autocomplete: 'off' });
  const commit = (v) => { if (!Number.isFinite(v)) { input.value = String(value); return; } onSet(Math.max(min, decimals ? r1(v) : Math.round(v))); };
  input.addEventListener('change', () => commit(num(input.value)));
  input.addEventListener('focus', () => input.select());
  return h('div', { class: 'stp' },
    h('button', { class: 'ib', 'aria-label': 'Less ' + aria, onClick: () => commit(value - step) }, icon('minus', 18, 2.5)),
    h('div', { class: 'v' }, input, h('small', null, label)),
    h('button', { class: 'ib', 'aria-label': 'More ' + aria, onClick: () => commit(value + step) }, icon('plus', 18, 2.5)));
}

export function workout() {
  const d = S.data;
  const dr = d.draft;
  if (!dr) {
    return h('div', null, header('Workout'), h('div', { class: 'card' }, h('div', { class: 'sub' }, 'No workout in progress.')),
      h('button', { class: 'btn', onClick: () => nav.tab('today') }, 'Back to Today'));
  }
  acquireWake();
  const imp = isImperial();
  const el = h('div');
  el.append(header(dr.name, { right: h('button', { class: 'chip', onClick: () => confirmSheet({ title: 'Discard this workout?', text: 'Everything you logged now is lost.', confirm: 'Discard', danger: true, onConfirm: discardDraft }) }, 'Discard') }));

  dr.entries.forEach((en, ei) => {
    const lib = exerciseById(d, en.exId);
    const wStepKg = lib.step || 2.5;
    const wStep = imp ? (wStepKg >= 2.5 ? 5 : Math.max(1, Math.round(wStepKg * 2.2046))) : wStepKg;
    const last = lastLine(d, en.exId, imp);
    const card = h('div', { class: 'card' },
      h('button', { class: 'row bt', style: 'width:100%;background:none;border:0;text-align:left;padding:0;min-height:44px', onClick: () => nav.go('exercise', { id: en.exId }) },
        h('div', null, h('b', null, lib.name), h('div', { class: 'sub' }, last || (en.sets[0].w ? 'Start light' : 'Pick a light weight'))),
        icon('chevron', 20, 2, 'var(--muted)')));
    en.sets.forEach((st, si) => {
      const wDisp = r1(toDisplayWeight(st.w, imp));
      card.append(h('div', { class: 'set' },
        h('div', { class: 'row bt' }, h('b', null, 'Set ' + (si + 1)),
          h('button', { class: 'ib' + (st.done ? ' on' : ''), 'aria-label': 'Set ' + (si + 1) + (st.done ? ' done, undo' : ' done'), 'aria-pressed': st.done ? 'true' : 'false',
            onClick: () => update((dd) => {
              const s2 = dd.draft.entries[ei].sets[si];
              s2.done = !s2.done;
              dd.draft.restEnd = s2.done ? Date.now() + dd.settings.rest * 1000 : 0;
            }) }, icon('check', 22, 3))),
        h('div', { class: 'row mt8 g8' },
          stepper({ value: wDisp, label: wUnit(imp), step: wStep, decimals: true, aria: 'weight', onSet: (v) => update((dd) => {
            const kg = fromDisplayWeight(v, imp);
            const sets = dd.draft.entries[ei].sets;
            sets[si].w = kg;
            for (let j = si + 1; j < sets.length; j++) if (!sets[j].done) sets[j].w = kg;
          }) }),
          stepper({ value: st.r, label: 'reps', step: 1, aria: 'reps', onSet: (v) => update((dd) => { dd.draft.entries[ei].sets[si].r = v; }) }))));
    });
    card.append(h('div', { class: 'sub mt12' }, 'How did it feel?'));
    const setEffort = (v) => update((dd) => { const e = dd.draft.entries[ei]; e.effort = e.effort === v ? null : v; });
    card.append(h('div', { class: 'chips tight' },
      chip('Easy', en.effort === 'easy', () => setEffort('easy')),
      chip('Okay', en.effort === 'okay', () => setEffort('okay')),
      chip('Hard', en.effort === 'hard', () => setEffort('hard')),
      chip('Pain', !!en.pain, () => update((dd) => { const e = dd.draft.entries[ei]; e.pain = !e.pain; }))));
    el.append(card);
  });

  el.append(h('div', { class: 'sticky' }, h('button', { class: 'btn', onClick: finish }, 'Finish')));
  return el;
}

function finish() {
  const d = S.data;
  const dr = d.draft;
  if (!dr) return;
  if (!dr.entries.some((e) => e.sets.some((s) => s.done))) {
    confirmSheet({ title: 'No sets finished', text: 'Nothing to save. Discard this workout?', confirm: 'Discard', danger: true, onConfirm: discardDraft });
    return;
  }
  const id = uid();
  update((dd) => {
    const x = dd.draft;
    const entries = x.entries.filter((e) => e.sets.some((s) => s.done)).map((e) => ({
      exId: e.exId, sets: e.sets.filter((s) => s.done).map((s) => ({ w: s.w, r: s.r, done: true })), effort: e.effort, pain: !!e.pain
    }));
    dd.workouts.push({ id, date: x.date, sid: x.sid, name: x.name, type: 'Weights', startedAt: x.startedAt, finishedAt: Date.now(), entries });
    dd.draft = null;
  });
  releaseWake();
  ui.summaryId = id;
  nav.go('summary', { id });
}

export function summary(params) {
  const d = S.data;
  const w = d.workouts.find((x) => x.id === (params.id || ui.summaryId));
  const imp = isImperial();
  const el = h('div');
  el.append(h('h1', { class: 'h1' }, 'Done'));
  if (!w) { el.append(h('button', { class: 'btn', onClick: () => nav.tab('today') }, 'Done')); return el; }
  if (d.settings.suggestions) {
    el.append(h('div', { class: 'h2' }, 'Next time'));
    const ids = new Set(w.entries.map((e) => e.exId));
    const list = allSuggestions(d).filter((s) => ids.has(s.exId));
    if (lighterWeek(d)) el.append(h('div', { class: 'card warn' }, h('b', null, 'Lighter next session'), h('div', { class: 'sub' }, 'A few exercises felt hard or hurt. Take it easier.')));
    list.forEach((s) => {
      const [cls, label] = KIND[s.kind] || ['', ''];
      const wTxt = s.w != null ? fmtNum(toDisplayWeight(s.w, imp)) + ' ' + wUnit(imp) + ' × ' + s.reps : '';
      el.append(h('div', { class: 'li', style: 'min-height:64px' },
        h('div', { class: 'grow' }, h('b', null, s.name), h('div', { class: 'sub' }, wTxt + (s.sets > 2 ? ' · ' + s.sets + ' sets' : ''))),
        h('span', { class: 'tag ' + cls }, label)));
    });
    const cp = cardioInfo(d);
    el.append(h('div', { class: 'li', style: 'min-height:64px' },
      h('div', { class: 'grow' }, h('b', null, d.cardio.activity || 'Bike'), h('div', { class: 'sub' }, cp.target + ' min a day')),
      h('span', { class: 'tag ' + (cp.kind === 'up' ? 'g' : '') }, cp.kind === 'up' ? '+5 min' : 'Same')));
  } else {
    el.append(h('div', { class: 'card' }, h('div', { class: 'sub' }, 'Saved. Suggestions are off.')));
  }
  el.append(h('button', { class: 'btn', onClick: () => nav.tab('today') }, 'Done'));
  return el;
}
