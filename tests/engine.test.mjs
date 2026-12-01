// Run: node tests/engine.test.mjs
import assert from 'node:assert/strict';
import { exerciseSuggestion, needsLighterWeek, restAdvice, cardioPlan, navyBodyFat, waistToHeight, epley } from '../js/engine.js';

const iso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const daysBetween = (a, b) => Math.round((iso(b) - iso(a)) / 86400000);
const addDays = (s, n) => { const d = iso(s); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

const ex = { range: [10, 12], step: 2.5, sets: 2 };
const sets = (w, ...reps) => reps.map((r) => ({ w, r, done: true }));
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok  ' + name); };

t('first time with a known start weight', () => {
  const s = exerciseSuggestion([], { ...ex, start: 40 });
  assert.equal(s.kind, 'start'); assert.equal(s.w, 40);
});
t('first time without a start weight asks for a light weight', () => {
  const s = exerciseSuggestion([], ex);
  assert.equal(s.kind, 'start'); assert.equal(s.w, null);
});
t('top of range and okay -> one step heavier, reps reset to low end', () => {
  const s = exerciseSuggestion([{ sets: sets(40, 12, 12), effort: 'okay' }], ex);
  assert.equal(s.kind, 'up'); assert.equal(s.w, 42.5); assert.equal(s.reps, 10);
});
t('top of range but hard -> same weight', () => {
  const s = exerciseSuggestion([{ sets: sets(40, 12, 12), effort: 'hard' }], ex);
  assert.equal(s.kind, 'same'); assert.equal(s.w, 40);
});
t('far above plan (+3 reps) -> immediate bigger correction using Epley, capped at 15%', () => {
  const s = exerciseSuggestion([{ sets: sets(40, 16, 15), effort: 'easy' }], ex);
  assert.equal(s.kind, 'up');
  assert.ok(s.w > 42.5, 'bigger than a normal step: ' + s.w);
  assert.ok(s.w <= 40 * 1.15, 'cap 15%: ' + s.w);
  // un-capped estimate for 15 reps at 40 kg to 12 reps is about 43 kg
  assert.equal(Math.round(epley(40, 15) / (1 + 12 / 30)), 43);
});
t('very far above plan is still capped', () => {
  const s = exerciseSuggestion([{ sets: sets(20, 30, 28), effort: 'okay' }], { ...ex, step: 2 });
  assert.ok(s.w <= 23, 'cap: ' + s.w);
});
t('inside the range -> keep weight, +1 rep', () => {
  const s = exerciseSuggestion([{ sets: sets(40, 11, 10), effort: 'okay' }], ex);
  assert.equal(s.kind, 'reps'); assert.equal(s.w, 40); assert.equal(s.reps, 11);
});
t('easy and one rep from the top -> add weight soon', () => {
  const s = exerciseSuggestion([{ sets: sets(40, 11, 11), effort: 'easy' }], ex);
  assert.equal(s.kind, 'soon');
});
t('below the range once -> same weight; twice -> lighter step', () => {
  const a = exerciseSuggestion([{ sets: sets(40, 8, 7), effort: 'hard' }], ex);
  assert.equal(a.kind, 'same'); assert.equal(a.w, 40);
  const b = exerciseSuggestion([{ sets: sets(40, 8, 7), effort: 'hard' }, { sets: sets(40, 9, 8), effort: 'hard' }], ex);
  assert.equal(b.kind, 'down'); assert.equal(b.w, 37.5);
});
t('pain -> 20% lighter; pain twice -> swap', () => {
  const a = exerciseSuggestion([{ sets: sets(40, 12, 12), effort: 'easy', pain: true }], ex);
  assert.equal(a.kind, 'down'); assert.equal(a.w, 32.5);
  const b = exerciseSuggestion([{ sets: sets(40, 12, 12), pain: true }, { sets: sets(40, 12, 12), pain: true }], ex);
  assert.equal(b.kind, 'swap');
});
t('pain beats a far-above-plan result', () => {
  const s = exerciseSuggestion([{ sets: sets(40, 20, 20), effort: 'easy', pain: true }], ex);
  assert.equal(s.kind, 'down');
});
t('lighter week -> 10% lighter', () => {
  const s = exerciseSuggestion([{ sets: sets(40, 12, 12), effort: 'okay' }], ex, { lighter: true });
  assert.equal(s.kind, 'lighter'); assert.equal(s.w, 35);
});
t('third set after six easy sessions', () => {
  const s = exerciseSuggestion([{ sets: sets(40, 11, 10), effort: 'okay' }], ex, { count: 6 });
  assert.equal(s.sets, 3);
  const h = exerciseSuggestion([{ sets: sets(40, 11, 10), effort: 'hard' }], ex, { count: 6 });
  assert.equal(h.sets, 2);
});
t('no finished sets -> same as planned', () => {
  const s = exerciseSuggestion([{ sets: [{ w: 40, r: 0, done: false }, { w: 40, r: 0, done: false }], effort: null }], ex);
  assert.equal(s.kind, 'same'); assert.equal(s.w, 40);
});
t('lighter week trigger needs hard/pain across two workouts', () => {
  const hard = { entries: [{ effort: 'hard' }, { effort: 'hard' }, { effort: 'okay' }, { effort: 'easy' }] };
  assert.equal(needsLighterWeek([hard, hard]), true);
  const ok = { entries: [{ effort: 'okay' }, { effort: 'easy' }, { effort: 'okay' }, { effort: 'hard' }] };
  assert.equal(needsLighterWeek([ok, ok]), false);
  assert.equal(needsLighterWeek([hard]), false);
  const pain = { entries: [{ pain: true }, { effort: 'okay' }, { effort: 'okay' }, { effort: 'okay' }] };
  assert.equal(needsLighterWeek([pain, pain]), true);
});
t('rest advice when reps fall off', () => {
  assert.ok(restAdvice({ sets: sets(40, 12, 8) }));
  assert.equal(restAdvice({ sets: sets(40, 12, 11) }), null);
});
t('cardio: before 7 days nothing changes', () => {
  const p = cardioPlan({ target: 20, since: '2026-12-01', logs: [] }, '2026-12-05', daysBetween, addDays);
  assert.equal(p.target, 20); assert.equal(p.changed, false);
});
t('cardio: 6 of 7 days at target -> +5 min', () => {
  const logs = [1, 2, 3, 4, 5, 6].map((d) => ({ date: '2026-12-0' + d, minutes: 20 }));
  const p = cardioPlan({ target: 20, since: '2026-12-01', logs }, '2026-12-08', daysBetween, addDays);
  assert.equal(p.target, 25); assert.equal(p.kind, 'up'); assert.equal(p.since, '2026-12-08');
});
t('cardio: 4 of 7 days -> stay', () => {
  const logs = [1, 2, 3, 4].map((d) => ({ date: '2026-12-0' + d, minutes: 20 }));
  const p = cardioPlan({ target: 20, since: '2026-12-01', logs }, '2026-12-08', daysBetween, addDays);
  assert.equal(p.target, 20); assert.equal(p.kind, 'same');
});
t('cardio: stops at 45', () => {
  const logs = [1, 2, 3, 4, 5, 6, 7].map((d) => ({ date: '2026-12-0' + d, minutes: 45 }));
  const p = cardioPlan({ target: 45, since: '2026-12-01', logs }, '2026-12-08', daysBetween, addDays);
  assert.equal(p.target, 45); assert.equal(p.kind, 'hold');
});
t('navy body fat: known male example', () => {
  // 180 cm, waist 90, neck 40 -> about 17.5 %
  const bf = navyBodyFat('male', 180, 90, 40);
  assert.ok(bf > 16 && bf < 19, String(bf));
  assert.equal(navyBodyFat('', 180, 90, 40), null);
  assert.equal(waistToHeight(85, 170), 0.5);
});

console.log('\n' + n + ' tests passed');
