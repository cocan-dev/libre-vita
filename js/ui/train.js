// Train tab (sessions + week plan) and the session editor.
import { exCount, h, icon, uid, DAY_SHORT, DAY_LONG, fmtNum } from '../util.js';
import { S, update } from '../store.js';
import { TYPES, exerciseById } from '../data.js';
import { nav, header, chip, chips, confirmSheet, sheetBox } from './kit.js';
import { ui } from './uistate.js';

const TYPE_LIST = ['Weights', 'Cardio', 'Mobility', 'Other'];

function sessionMeta(s) {
  return s.type === 'Weights' ? exCount(s.exercises.length) : (s.activity || s.type) + ' · ' + (s.minutes || 30) + ' min';
}

function badge(type) {
  const T = TYPES[type] || TYPES.Other;
  return h('span', { class: 'badge', style: 'background:' + T.color }, icon(T.icon, 22));
}

export function train() {
  const d = S.data;
  const el = h('div');
  el.append(h('h1', { class: 'h1' }, 'Train'));
  el.append(h('div', { class: 'h2' }, 'Sessions'));
  d.sessions.forEach((s) => {
    el.append(h('button', { class: 'li', onClick: () => { ui.sessionDraft = JSON.parse(JSON.stringify(s)); ui.sessionIsNew = false; nav.go('sessionEdit', { id: s.id }); } },
      badge(s.type), h('span', { class: 'grow' }, h('b', null, s.name), h('br'), h('span', { class: 'sub' }, sessionMeta(s))), icon('chevron', 20, 2, 'var(--muted)')));
  });
  el.append(h('button', { class: 'btn ghost', onClick: () => {
    ui.sessionDraft = { id: uid(), name: '', type: 'Weights', exercises: [], activity: '', minutes: 30 };
    ui.sessionIsNew = true;
    nav.go('sessionEdit', { id: 'new' });
  } }, 'New session'));

  el.append(h('div', { class: 'h2' }, 'Week · tap a day'));
  const order = d.settings.weekStart === 'Sunday' ? [6, 0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
  el.append(h('div', { class: 'card', style: 'margin-top:6px;padding:8px' },
    h('div', { class: 'week' }, order.map((i) => {
      const items = (d.schedule[i] || []).filter((it) => d.sessions.some((s) => s.id === it.sid)).slice().sort((a, b) => a.time.localeCompare(b.time));
      const aria = DAY_LONG[i] + ': ' + (items.length ? items.map((it) => d.sessions.find((s) => s.id === it.sid).name + ' at ' + it.time).join(', ') : 'rest') + '. Change';
      return h('button', { class: 'day plan', 'aria-label': aria, onClick: () => daySheet(i) },
        h('span', null, DAY_SHORT[i]),
        items.length ? items.map((it) => {
          const s = d.sessions.find((x) => x.id === it.sid);
          const T = TYPES[s.type] || TYPES.Other;
          return h('span', { style: 'display:flex;flex-direction:column;align-items:center;gap:1px' },
            h('span', { class: 'mini', style: 'background:' + T.color }, icon(T.icon, 11, 2.6), s.name.slice(-1).toUpperCase()),
            h('span', { style: 'font-size:12px;color:var(--muted)' }, it.time));
        }) : h('span', null, '–'));
    }))));

  el.append(h('button', { class: 'li mt8', onClick: () => nav.go('history') }, h('b', { class: 'grow' }, 'History'), icon('chevron', 20, 2, 'var(--muted)')));
  return el;
}

function daySheet(i) {
  const body = () => {
    const d = S.data;
    const box = h('div', { class: 'sheet', onClick: (e) => { if (e.target.classList.contains('sheet')) nav.closeSheet(); } });
    const inner = h('div', { role: 'dialog', 'aria-label': DAY_LONG[i] }, h('b', { style: 'font-size:18px' }, DAY_LONG[i]));
    if (!d.sessions.length) inner.append(h('div', { class: 'sub mt8' }, 'Create a session first.'));
    d.sessions.forEach((s) => {
      const item = (d.schedule[i] || []).find((it) => it.sid === s.id);
      inner.append(h('div', null,
        h('button', { class: 'li', onClick: () => {
          update((dd) => {
            const cur = dd.schedule[i] || [];
            dd.schedule[i] = item ? cur.filter((it) => it.sid !== s.id) : cur.concat([{ sid: s.id, time: '18:00' }]);
          });
          nav.sheet(body());
        } }, badge(s.type), h('span', { class: 'grow' }, h('b', null, s.name), h('br'), h('span', { class: 'sub' }, sessionMeta(s))),
          h('span', { class: 'ib' + (item ? ' on' : ''), style: 'width:32px;height:32px;border-radius:8px' }, item ? icon('check', 18, 3) : null)),
        item ? h('div', { class: 'row', style: 'padding:2px 0 10px 56px;gap:10px' }, h('span', { class: 'sub' }, 'Starts'),
          h('input', { class: 'inp', type: 'time', style: 'margin:0;width:140px', value: item.time, 'aria-label': 'Start time for ' + s.name,
            onChange: (e) => { const v = e.target.value; if (v) update((dd) => { const it = dd.schedule[i].find((x) => x.sid === s.id); if (it) it.time = v; }); } })) : null));
    });
    inner.append(h('button', { class: 'btn', onClick: () => nav.closeSheet() }, 'Done'));
    box.append(inner);
    return box;
  };
  nav.sheet(body());
}

export function sessionEdit() {
  const d = S.data;
  const s = ui.sessionDraft;
  if (!s) { nav.tab('train'); return h('div'); }
  const el = h('div');
  el.append(header('Session'));
  el.append(h('label', { class: 'lbl', for: 'sn' }, 'Name'));
  el.append(h('input', { id: 'sn', class: 'inp', value: s.name, placeholder: 'Upper body', autocomplete: 'off', onChange: (e) => { s.name = e.target.value; } }));
  el.append(h('div', { class: 'h2' }, 'Type'));
  el.append(h('div', { class: 'chips tight' }, TYPE_LIST.map((t) => {
    const T = TYPES[t];
    const on = s.type === t;
    const b = h('button', { class: 'chip', 'aria-pressed': on ? 'true' : 'false', onClick: () => { s.type = t; nav.render(); } }, icon(T.icon, 18), t);
    if (on) { b.style.background = T.color; b.style.color = '#06130C'; b.style.borderColor = T.color; }
    return b;
  })));

  if (s.type === 'Weights') {
    el.append(h('div', { class: 'h2' }, 'Exercises'));
    s.exercises.forEach((sx, idx) => {
      const lib = exerciseById(d, sx.exId);
      const swap = (a, b) => { const t = s.exercises[a]; s.exercises[a] = s.exercises[b]; s.exercises[b] = t; nav.render(); };
      el.append(h('div', { class: 'card', style: 'padding:10px 12px' },
        h('div', { class: 'row' }, h('span', { class: 'tag n' }, String(idx + 1)),
          h('div', { class: 'grow' }, h('b', null, lib.name), h('div', { class: 'sub' }, lib.range[0] + '-' + lib.range[1] + ' reps')),
          h('button', { class: 'ib bad', 'aria-label': 'Remove ' + lib.name, onClick: () => { s.exercises.splice(idx, 1); nav.render(); } }, icon('x', 18, 2.5))),
        h('div', { class: 'row bt mt8' },
          h('div', { class: 'row g6' },
            h('button', { class: 'ib', 'aria-label': 'Fewer sets', onClick: () => { sx.sets = Math.max(1, sx.sets - 1); nav.render(); } }, icon('minus', 18, 2.5)),
            h('b', { style: 'min-width:62px;text-align:center' }, sx.sets + ' sets'),
            h('button', { class: 'ib', 'aria-label': 'More sets', onClick: () => { sx.sets = Math.min(6, sx.sets + 1); nav.render(); } }, icon('plus', 18, 2.5))),
          h('div', { class: 'row g6' },
            h('button', { class: 'ib', 'aria-label': 'Move up', disabled: idx === 0, onClick: () => swap(idx, idx - 1) }, icon('up', 18, 2.5)),
            h('button', { class: 'ib', 'aria-label': 'Move down', disabled: idx === s.exercises.length - 1, onClick: () => swap(idx, idx + 1) }, icon('down', 18, 2.5))))));
    });
    el.append(h('button', { class: 'btn ghost', onClick: () => nav.go('library', { pick: true }) }, 'Add exercise'));
  } else {
    el.append(h('label', { class: 'lbl', for: 'act' }, 'Activity'));
    el.append(h('input', { id: 'act', class: 'inp', value: s.activity || '', placeholder: s.type === 'Cardio' ? 'Bike' : (s.type === 'Mobility' ? 'Stretching' : 'Activity'), autocomplete: 'off', onChange: (e) => { s.activity = e.target.value; } }));
    el.append(h('label', { class: 'lbl', for: 'mn' }, 'Minutes'));
    el.append(h('input', { id: 'mn', class: 'inp', inputmode: 'numeric', value: String(s.minutes || 30), autocomplete: 'off', onChange: (e) => { const n = parseInt(e.target.value, 10); s.minutes = Number.isFinite(n) && n > 0 ? Math.min(600, n) : 30; } }));
  }
  if (!ui.sessionIsNew) {
    el.append(h('button', { class: 'btn bad', onClick: () => confirmSheet({ title: 'Delete "' + (s.name || 'session') + '"?', text: 'Past workouts stay in History.', confirm: 'Delete', danger: true, onConfirm: () => {
      update((dd) => { dd.sessions = dd.sessions.filter((x) => x.id !== s.id); dd.schedule = dd.schedule.map((day) => day.filter((it) => it.sid !== s.id)); if (dd.draft && dd.draft.sid === s.id) dd.draft = null; });
      ui.sessionDraft = null; nav.toast('Deleted'); nav.back();
    } }) }, 'Delete session'));
  }
  el.append(h('div', { class: 'sticky' }, h('button', { class: 'btn', onClick: () => {
    const name = (s.name || '').trim();
    if (!name) { nav.toast('Give the session a name'); document.getElementById('sn') && document.getElementById('sn').focus(); return; }
    s.name = name;
    update((dd) => {
      const i = dd.sessions.findIndex((x) => x.id === s.id);
      const copy = JSON.parse(JSON.stringify(s));
      if (i >= 0) dd.sessions[i] = copy; else dd.sessions.push(copy);
    });
    ui.sessionDraft = null;
    nav.toast('Saved');
    nav.back();
  } }, 'Save')));
  return el;
}
