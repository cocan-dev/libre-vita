// Today screen.
import { exCount, h, icon, isoDate, prettyDate, DAY_SHORT, DAY_LONG, dayIdx, daysBetween } from '../util.js';
import { S, update } from '../store.js';
import { TYPES } from '../data.js';
import { plannedFor, cardioLogOn, weekDates, weekNumber, activeDates, allSuggestions, cardioInfo } from '../insights.js';
import { seasonText, loadPrefs } from '../theme.js';
import { U } from '../updater.js';
import { nav, sheetBox } from './kit.js';
import { ui } from './uistate.js';
import { startWorkout } from './workout.js';
import { downloadBackup, openUpdateSheet } from './actions.js';

function backupDue(d) {
  if (d.settings.backupRemind === 'Never') return false;
  const hasData = d.workouts.length || d.cardio.logs.length || d.body.length;
  if (!hasData) return false;
  const days = d.settings.backupRemind === 'Monthly' ? 30 : 7;
  const last = d.lastExport || d.createdAt || Date.now();
  return (Date.now() - last) / 86400000 >= days;
}

export function today() {
  const d = S.data;
  const now = new Date();
  const todayIso = isoDate(now);
  const el = h('div');

  if (U.state === 'ready' && d.settings.updateMode === 'Ask me' && !ui.updDismissed) {
    el.append(h('div', { class: 'card accent row bt', style: 'margin-top:0;margin-bottom:12px' },
      h('div', null, h('b', null, 'Update ready'), h('div', { class: 'sub' }, U.newVersion ? 'Version ' + U.newVersion : 'New version')),
      h('div', { class: 'row g6' },
        h('button', { class: 'chip', onClick: () => { ui.updDismissed = true; nav.render(); } }, 'Later'),
        h('button', { class: 'chip on', onClick: openUpdateSheet }, 'Update'))));
  }
  if (backupDue(d)) {
    el.append(h('div', { class: 'card warn row bt', style: 'margin-top:0;margin-bottom:12px' },
      h('div', null, h('b', null, 'Back up your data'), h('div', { class: 'sub' }, 'Saved only on this phone')),
      h('button', { class: 'chip on', onClick: downloadBackup }, 'Export')));
  }

  el.append(h('div', { class: 'row bt' }, h('span', { class: 'sub' }, DAY_LONG[dayIdx(now)] + ' · Week ' + weekNumber(d, todayIso))));
  el.append(h('h1', { class: 'h1 mt6' }, 'Today'));
  const season = seasonText(loadPrefs());
  if (season) el.append(h('div', { class: 'tag a mt8', style: 'display:inline-block' }, season));

  // sessions planned for today
  const planned = plannedFor(d, todayIso);
  if (!planned.length) {
    el.append(h('div', { class: 'card' }, h('b', { style: 'font-size:20px' }, 'Rest day')));
  }
  for (const it of planned) {
    const s = d.sessions.find((x) => x.id === it.sid);
    const T = TYPES[s.type] || TYPES.Other;
    const doneToday = d.workouts.some((w) => w.date === todayIso && w.sid === s.id);
    const inDraft = d.draft && d.draft.sid === s.id;
    const isLift = s.type === 'Weights';
    const meta = isLift ? exCount(s.exercises.length) + ' · about ' + Math.max(20, s.exercises.length * 8) + ' min' : (s.activity || s.type) + ' · ' + (s.minutes || 30) + ' min';
    el.append(h('div', { class: 'card' },
      h('div', { class: 'row bt' },
        h('div', { class: 'row g6', style: 'color:' + T.color }, icon(T.icon, 16), h('span', { class: 'sub' }, s.type)),
        h('span', { class: 'tag a' }, it.time)),
      h('div', { class: 'mt6', style: 'font-size:24px;font-weight:800' }, s.name),
      h('div', { class: 'sub' }, meta),
      doneToday ? h('span', { class: 'tag g mt8', style: 'display:inline-block' }, 'Done today') : null,
      h('button', { class: 'btn', onClick: () => (isLift ? startWorkout(s.id) : logOther(s)) },
        isLift ? (inDraft ? 'Continue' : 'Start') : 'Done')));
  }

  // daily bike
  const cp = cardioInfo(d, todayIso);
  const loggedMin = cardioLogOn(d, todayIso);
  el.append(h('div', { class: 'card' },
    h('div', { class: 'row bt' },
      h('button', { class: 'row', style: 'background:none;border:0;text-align:left;min-height:44px;padding:0', 'aria-label': 'Change minutes', onClick: () => bikeSheet(cp.target, loggedMin) },
        h('div', null,
          h('div', { class: 'row g6', style: 'color:' + TYPES.Cardio.color }, icon('cardio', 16), h('span', { class: 'sub' }, d.cardio.activity || 'Bike')),
          h('div', { class: 'num', style: 'font-size:28px' }, (loggedMin || cp.target) + ' min'))),
      loggedMin
        ? h('span', { class: 'tag g' }, 'Done')
        : h('button', { class: 'chip on', onClick: () => logBike(cp.target) }, 'Done'))));

  // week strip
  const active = activeDates(d);
  el.append(h('div', { class: 'card' },
    h('div', { class: 'sub' }, 'This week'),
    h('div', { class: 'week mt8' }, weekDates(d, todayIso).map((date) => {
      const lab = DAY_SHORT[dayIdx(new Date(date + 'T12:00:00'))];
      const cls = 'day' + (active.has(date) ? ' done' : '') + (date === todayIso ? ' today' : '');
      return h('div', { class: cls, style: 'flex:1;width:auto' }, lab);
    }))));

  // suggestions
  if (d.settings.suggestions) {
    const sg = allSuggestions(d).filter((s) => ['up', 'down', 'lighter', 'swap', 'soon'].includes(s.kind));
    if (sg.length || d.workouts.length) {
      el.append(h('button', { class: 'cardbtn', onClick: () => nav.go('guidance') },
        h('b', null, 'Suggestions'),
        h('span', { class: 'row' }, sg.length ? h('span', { class: 'tag g' }, sg.length + ' new') : null, icon('chevron', 20, 2, 'var(--muted)'))));
    }
  }
  return el;
}

function logBike(minutes) {
  const date = isoDate();
  update((d) => {
    d.cardio.logs = d.cardio.logs.filter((l) => l.date !== date);
    d.cardio.logs.push({ id: Date.now().toString(36), date, minutes });
  });
  nav.toast('Logged ' + minutes + ' min');
}

function bikeSheet(target, logged) {
  let mins = logged || target;
  const val = h('b', { class: 'num', style: 'font-size:28px;min-width:96px;text-align:center' }, mins + ' min');
  const set = (n) => { mins = Math.max(5, Math.min(180, n)); val.textContent = mins + ' min'; };
  nav.sheet(sheetBox('Bike today',
    h('div', { class: 'row', style: 'justify-content:center;margin-top:16px' },
      h('button', { class: 'ib', 'aria-label': '5 minutes less', onClick: () => set(mins - 5) }, icon('minus')), val,
      h('button', { class: 'ib', 'aria-label': '5 minutes more', onClick: () => set(mins + 5) }, icon('plus'))),
    h('button', { class: 'btn', onClick: () => { nav.closeSheet(); logBike(mins); } }, 'Log'),
    logged ? h('button', { class: 'btn ghost', onClick: () => { update((d) => { d.cardio.logs = d.cardio.logs.filter((l) => l.date !== isoDate()); }); nav.closeSheet(); } }, 'Remove today') : null,
    h('button', { class: 'btn ghost', onClick: () => nav.closeSheet() }, 'Cancel')));
}

function logOther(s) {
  const date = isoDate();
  update((d) => {
    d.workouts.push({ id: Date.now().toString(36), date, sid: s.id, name: s.name, type: s.type, minutes: s.minutes || 30, activity: s.activity || '', entries: [], startedAt: Date.now(), finishedAt: Date.now() });
  });
  nav.toast('Logged ' + s.name);
}
