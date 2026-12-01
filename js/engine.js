// LibreVita suggestion engine. Pure functions, no DOM, no storage: easy to test.
//
// The rules follow established guidance for beginners:
//  - Double progression: add reps inside a range first, add weight when you reach the top of the range.
//  - ACSM progression models (2009): raise the load a small amount (2-10%) once the current load is easy
//    for the top of the rep range; use effort ("reps in reserve") to judge it.
//  - Estimated one-rep max (Epley): 1RM = w * (1 + reps / 30). Used only when reps are far above plan,
//    so the next weight is corrected at once instead of one small step at a time.
//  - Pain always wins: lighter weight, and swap the exercise if it repeats.
//  - Lighter weeks are reactive (triggered by hard efforts or pain), not scheduled: a planned deload
//    week gave no extra benefit in a controlled trial (Coleman et al., PeerJ 2024).
//  - Cardio for a very heavy beginner: low impact, frequent, add a few minutes at a time (EASO 2021, ACSM).

export const MAX_JUMP = 0.15;   // largest single weight increase (15%)
export const PAIN_DROP = 0.2;   // pain: 20% lighter
export const LIGHT_DROP = 0.1;  // lighter week: 10% lighter
export const CARDIO_STEP = 5;   // minutes added per full week
export const CARDIO_MAX = 45;

export const epley = (w, reps) => w * (1 + reps / 30);
export const roundTo = (x, step) => Math.round(x / step) * step;
const floorTo = (x, step) => Math.floor(x / step + 1e-9) * step;
const clean = (x) => Math.round(x * 100) / 100;
/** Nearest step to w*(1-drop), always at least one step lighter, never below one step. */
const lowered = (w, drop, step) => clean(Math.max(step, Math.min(w - step, roundTo(w * (1 - drop), step))));

/**
 * Next-time target for one exercise.
 * hist: finished entries for this exercise, newest first: { sets:[{w,r,done}], effort:'easy'|'okay'|'hard'|null, pain:boolean }
 * ex:   { range:[lo,hi], step, start?, sets }  (sets = sets currently planned)
 * opts: { lighter:boolean, count:number } count = number of times done (for the set progression)
 * Returns { kind, w, reps, sets, text, why }.
 *   kind: start | up | soon | reps | same | down | lighter | swap
 */
export function exerciseSuggestion(hist, ex, opts = {}) {
  const [lo, hi] = ex.range;
  const step = ex.step || 2.5;
  const last = hist && hist[0];
  if (!last) {
    return { kind: 'start', w: ex.start != null ? ex.start : null, reps: hi, sets: ex.sets, text: ex.start != null ? 'Start light' : 'Pick a light weight',
      why: 'First time. Choose a weight you could lift about ' + (hi + 3) + ' times, then stop at ' + hi + '. It is better to start too light.' };
  }
  const done = (last.sets || []).filter((s) => s.done && s.r > 0);
  const plannedW = (last.sets && last.sets[0] && last.sets[0].w) || 0;
  if (!done.length) {
    return { kind: 'same', w: plannedW, reps: hi, sets: ex.sets, text: 'Same as last time', why: 'No sets were finished last time, so the plan stays the same.' };
  }
  const w = Math.max.apply(null, done.map((s) => s.w));
  const atW = done.filter((s) => s.w === w);
  const minR = Math.min.apply(null, atW.map((s) => s.r));
  const bestR = Math.max.apply(null, atW.map((s) => s.r));
  const prev = hist[1];
  let sets = ex.sets;

  // Pain wins over everything.
  if (last.pain) {
    if (prev && prev.pain) {
      return { kind: 'swap', w: lowered(w, PAIN_DROP, step), reps: hi, sets,
        text: 'Swap this exercise', why: 'You flagged pain twice in a row on this one. Try a different exercise for the same muscles, or ask a physio.' };
    }
    return { kind: 'down', w: lowered(w, PAIN_DROP, step), reps: hi, sets,
      text: 'Lighter, 20% less', why: 'You flagged pain. Going 20% lighter is the safe move. Stop again if it hurts.' };
  }

  // Lighter week requested by the workout-level check.
  if (opts.lighter) {
    return { kind: 'lighter', w: lowered(w, LIGHT_DROP, step), reps: Math.min(hi, Math.max(lo, minR)), sets,
      text: 'Lighter this time', why: 'Several exercises felt hard or hurt lately. One lighter session lets your body catch up. Then we go back up.' };
  }

  // A third set after enough easy sessions (volume progression).
  if ((opts.count || 0) >= 6 && sets < 3 && last.effort !== 'hard') sets = 3;

  // Far above plan and not hard: correct at once with the estimated one-rep max.
  if (bestR >= hi + 3 && last.effort !== 'hard') {
    let nw = roundTo(epley(w, bestR) / (1 + hi / 30), step);
    nw = Math.min(nw, floorTo(w * (1 + MAX_JUMP), step));
    nw = Math.max(nw, w + step);
    const reps = Math.max(lo, hi - 2);
    return { kind: 'up', w: clean(nw), reps, sets, text: 'Heavier, +' + clean(nw - w),
      why: 'You did ' + bestR + ' reps and the plan was ' + hi + '. That means the weight was too light. From ' + bestR + ' reps at ' + clean(w) + ', about ' + clean(nw) + ' should give you around ' + hi + '. We cap one jump at 15%.' };
  }

  // Top of the range on every set and it did not feel hard: add one step.
  if (minR >= hi && last.effort !== 'hard') {
    return { kind: 'up', w: clean(w + step), reps: lo, sets, text: 'Heavier, +' + clean(step),
      why: 'You hit ' + hi + ' reps on every set and it did not feel hard. Add one small step and start again at ' + lo + ' reps.' };
  }
  if (minR >= hi) {
    return { kind: 'same', w: clean(w), reps: hi, sets, text: 'Same weight',
      why: 'You hit the top of the range, but it felt hard. Repeat it once more. When it feels easier, we go up.' };
  }

  // Easy and close to the top: heavier is coming.
  if (last.effort === 'easy' && minR >= hi - 1) {
    return { kind: 'soon', w: clean(w), reps: hi, sets, text: 'Add weight soon',
      why: 'It felt easy and you were one rep from the top. Get ' + hi + ' reps on every set and the weight goes up.' };
  }

  // Not enough reps.
  if (minR < lo) {
    if (prev) {
      const pDone = (prev.sets || []).filter((s) => s.done && s.r > 0);
      if (pDone.length) {
        const pw = Math.max.apply(null, pDone.map((s) => s.w));
        const pMin = Math.min.apply(null, pDone.filter((s) => s.w === pw).map((s) => s.r));
        if (pMin < lo && !prev.pain) {
          return { kind: 'down', w: clean(Math.max(step, w - step)), reps: hi, sets, text: 'Lighter, -' + clean(step),
            why: 'Two sessions in a row below ' + lo + ' reps. One small step lighter will let you build up again.' };
        }
      }
    }
    return { kind: 'same', w: clean(w), reps: lo, sets, text: 'Same weight',
      why: 'You got ' + minR + ' reps on a set. Stay at this weight and aim for at least ' + lo + '.' };
  }

  // Inside the range: add a rep.
  return { kind: 'reps', w: clean(w), reps: Math.min(hi, minR + 1), sets, text: 'Same weight, +1 rep',
    why: 'You are inside the ' + lo + '-' + hi + ' range. Keep the weight and try for ' + Math.min(hi, minR + 1) + ' reps on every set.' };
}

/**
 * Should the next session be lighter? Looks at the last two workouts.
 * workouts: finished workouts, newest first, each with entries[{effort,pain}]
 */
export function needsLighterWeek(workouts) {
  const recent = (workouts || []).slice(0, 2);
  if (recent.length < 2) return false;
  const entries = recent.flatMap((w) => w.entries || []);
  if (entries.length < 4) return false;
  const bad = entries.filter((e) => e.effort === 'hard' || e.pain).length;
  const pains = entries.filter((e) => e.pain).length;
  return (bad >= 3 && bad / entries.length >= 0.5) || pains >= 2;
}

/** Longer rest advice when reps fall off a lot inside one exercise. */
export function restAdvice(entry) {
  const done = ((entry && entry.sets) || []).filter((s) => s.done && s.r > 0);
  if (done.length < 2) return null;
  const drop = done[0].r - done[done.length - 1].r;
  return drop >= 3 ? { text: 'Rest 15 s longer', why: 'Your reps dropped by ' + drop + ' from the first set to the last. More rest between sets keeps the later sets strong.' } : null;
}

/**
 * Daily bike plan. cardio: { target, since, logs:[{date,minutes}] }, today: 'YYYY-MM-DD'
 * Checks once every 7 days: 6 or more days logged at the target means +5 minutes (max 45).
 * Returns { target, since, kind, text, why, changed }.
 */
export function cardioPlan(cardio, today, daysBetween, addDays) {
  const target = cardio.target || 20;
  const since = cardio.since || today;
  if (daysBetween(since, today) < 7) {
    return { target, since, kind: 'same', changed: !cardio.since, text: target + ' min a day', why: 'Same target for the week. A full week at the target adds ' + CARDIO_STEP + ' minutes.' };
  }
  const from = addDays(since, 0);
  const to = addDays(since, 6);
  const days = new Set((cardio.logs || []).filter((l) => l.date >= from && l.date <= to && l.minutes >= target * 0.9).map((l) => l.date));
  if (days.size >= 6) {
    if (target >= CARDIO_MAX) {
      return { target, since: today, kind: 'hold', changed: true, text: 'Hold at ' + target + ' min', why: 'A full week at ' + target + ' minutes. That is plenty for a daily low-impact ride. Keep it steady.' };
    }
    const nt = Math.min(CARDIO_MAX, target + CARDIO_STEP);
    return { target: nt, since: today, kind: 'up', changed: true, text: '+' + CARDIO_STEP + ' min, ' + nt + ' min a day', why: 'You did ' + days.size + ' of 7 days at ' + target + ' minutes. Adding ' + CARDIO_STEP + ' minutes is a gentle step.' };
  }
  return { target, since: today, kind: 'same', changed: true, text: 'Keep ' + target + ' min a day', why: 'Only ' + days.size + ' of 7 days reached ' + target + ' minutes. Stay here until you do 6 days.' };
}

/** Body fat estimate by the US Navy tape formula (cm). Returns percent or null. */
export function navyBodyFat(sex, heightCm, waistCm, neckCm, hipsCm) {
  if (!heightCm || !waistCm || !neckCm) return null;
  const l = Math.log10;
  let bf = null;
  if (sex === 'male') {
    if (waistCm <= neckCm) return null;
    bf = 495 / (1.0324 - 0.19077 * l(waistCm - neckCm) + 0.15456 * l(heightCm)) - 450;
  } else if (sex === 'female') {
    if (!hipsCm || waistCm + hipsCm <= neckCm) return null;
    bf = 495 / (1.29579 - 0.35004 * l(waistCm + hipsCm - neckCm) + 0.22100 * l(heightCm)) - 450;
  } else return null;
  return bf > 2 && bf < 70 ? Math.round(bf * 10) / 10 : null;
}

export const waistToHeight = (waistCm, heightCm) => (waistCm && heightCm ? Math.round((waistCm / heightCm) * 100) / 100 : null);
