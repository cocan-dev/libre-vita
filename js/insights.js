// Connects the stored data to the engine: targets, suggestions, week status.
import { exerciseSuggestion, needsLighterWeek, cardioPlan, restAdvice } from './engine.js';
import { exerciseById } from './data.js';
import { isoDate, addDays, daysBetween, parseIso, dayIdx } from './util.js';

/** Finished weight workouts, newest first. */
export function finishedWorkouts(d) {
  return (d.workouts || []).filter((w) => w.entries && w.entries.length).slice().sort((a, b) => (b.finishedAt || 0) - (a.finishedAt || 0));
}

/** Entries for one exercise (that had at least one finished set), newest first. */
export function historyFor(d, exId) {
  const out = [];
  for (const w of finishedWorkouts(d)) {
    for (const e of w.entries) {
      if (e.exId === exId && (e.sets || []).some((s) => s.done)) out.push(Object.assign({ date: w.date }, e));
    }
  }
  return out;
}

export function lighterWeek(d) {
  return d.settings.suggestions && needsLighterWeek(finishedWorkouts(d));
}

/** Target for one session exercise: { kind, w, reps, sets, text, why }. */
export function targetFor(d, sx) {
  const lib = exerciseById(d, sx.exId);
  const ex = { range: lib.range, step: lib.step, start: lib.start, sets: sx.sets || 2 };
  const hist = historyFor(d, sx.exId);
  if (!d.settings.suggestions) {
    if (!hist.length) return exerciseSuggestion([], ex);
    const done = hist[0].sets.filter((s) => s.done);
    const w = done.length ? Math.max.apply(null, done.map((s) => s.w)) : hist[0].sets[0].w;
    return { kind: 'same', w, reps: lib.range[1], sets: ex.sets, text: 'Same as last time', why: 'Suggestions are off.' };
  }
  return exerciseSuggestion(hist, ex, { lighter: lighterWeek(d), count: hist.length });
}

/** Suggestions for every exercise that has history, across all sessions. */
export function allSuggestions(d) {
  const seen = new Set();
  const out = [];
  for (const s of d.sessions) {
    if (s.type !== 'Weights') continue;
    for (const sx of s.exercises) {
      if (seen.has(sx.exId)) continue;
      seen.add(sx.exId);
      if (!historyFor(d, sx.exId).length) continue;
      const t = targetFor(d, sx);
      const lib = exerciseById(d, sx.exId);
      const rest = restAdvice(historyFor(d, sx.exId)[0]);
      out.push(Object.assign({ exId: sx.exId, name: lib.name, rest }, t));
    }
  }
  return out;
}

export function cardioInfo(d, today = isoDate()) {
  return cardioPlan(d.cardio, today, daysBetween, addDays);
}

/** Save a new cardio target when the weekly check says so. Returns true if data changed. */
export function applyCardioPlan(d, today = isoDate()) {
  const p = cardioInfo(d, today);
  if (p.changed || p.target !== d.cardio.target || !d.cardio.since) {
    d.cardio.target = p.target; d.cardio.since = p.since;
    return true;
  }
  return false;
}

export function cardioLogOn(d, date) {
  return (d.cardio.logs || []).filter((l) => l.date === date).reduce((a, l) => a + l.minutes, 0);
}

/** Dates with any activity logged. */
export function activeDates(d) {
  const set = new Set();
  for (const w of d.workouts) set.add(w.date);
  for (const l of d.cardio.logs) set.add(l.date);
  return set;
}

/** The 7 dates of the week containing `today`, starting on the chosen day. */
export function weekDates(d, today = isoDate()) {
  const startSun = d.settings.weekStart === 'Sunday';
  const idx = dayIdx(parseIso(today)); // Mon=0
  const back = startSun ? (idx + 1) % 7 : idx;
  const start = addDays(today, -back);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function weekNumber(d, today = isoDate()) {
  const first = isoDate(new Date(d.createdAt || Date.now()));
  return Math.max(1, Math.floor(daysBetween(first, today) / 7) + 1);
}

/** Scheduled items for a date: [{ sid, time }] sorted by time. */
export function plannedFor(d, date) {
  const i = dayIdx(parseIso(date));
  return ((d.schedule && d.schedule[i]) || []).filter((it) => d.sessions.some((s) => s.id === it.sid)).slice().sort((a, b) => a.time.localeCompare(b.time));
}

export function latestBody(d) {
  return (d.body || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
}
