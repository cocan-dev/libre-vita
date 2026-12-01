// Built-in exercise library, session types and the default data document.
import { uid } from './util.js';

export const DATA_VERSION = 1;

/** Session types: colour and icon name (see util.js icons). */
export const TYPES = {
  Weights: { color: '#6EE7A8', icon: 'weights' },
  Cardio: { color: '#7CC4FF', icon: 'cardio' },
  Mobility: { color: '#F5B74F', icon: 'mobility' },
  Other: { color: '#D7A8FF', icon: 'other' }
};

// range = [low, high] reps. step = smallest weight change in kg. start = a safe first weight in kg (optional).
// No floor exercises: machine, seated, standing only.
export const LIBRARY = [
  { id: 'leg-press', name: 'Leg press', group: 'Legs', equip: 'Machine', range: [10, 12], step: 2.5,
    prim: ['Quadriceps', 'Glutes'], sec: ['Hamstrings', 'Calves'],
    steps: ['Back flat on the pad, feet shoulder-width apart.', 'Lower until knees bend about 90 degrees.', 'Push up. Do not lock your knees.'],
    safety: 'Check the seat weight limit. Stop on sharp knee pain.' },
  { id: 'seated-cable-row', name: 'Seated cable row', group: 'Back', equip: 'Cable machine', range: [10, 12], step: 2.5,
    prim: ['Middle back', 'Lats'], sec: ['Biceps', 'Rear shoulders'],
    steps: ['Sit tall, hold the handle.', 'Pull to your belly, squeeze your shoulder blades.', 'Return slowly.'],
    safety: 'Keep your back straight. Lower the weight if your lower back aches.' },
  { id: 'incline-chest-press', name: 'Incline chest press', group: 'Chest', equip: 'Machine or dumbbells', range: [10, 12], step: 2.5,
    prim: ['Upper chest', 'Front shoulders'], sec: ['Triceps'],
    steps: ['Handles level with your upper chest.', 'Press until arms are almost straight.', 'Lower slowly.'],
    safety: 'Start light. Stop if the front of your shoulder pinches.' },
  { id: 'db-romanian-deadlift', name: 'Dumbbell Romanian deadlift', group: 'Legs', equip: 'Dumbbells', range: [10, 12], step: 2,
    prim: ['Hamstrings', 'Glutes'], sec: ['Lower back', 'Forearms'],
    steps: ['Stand with light dumbbells at your thighs.', 'Push hips back, slide the weights down your legs.', 'Push hips forward to stand.'],
    safety: 'Start very light. Keep your back straight. Stop if your lower back hurts.' },
  { id: 'standing-calf-raise', name: 'Standing calf raise', group: 'Legs', equip: 'Machine or step', range: [12, 15], step: 2.5,
    prim: ['Calves'], sec: ['Ankle stabilizers'],
    steps: ['Balls of your feet on the edge, hold a support.', 'Rise as high as you can.', 'Lower slowly.'],
    safety: 'Hold something steady. Stop if your Achilles tendon hurts.' },
  { id: 'goblet-squat-bench', name: 'Goblet squat to bench', group: 'Legs', equip: 'Dumbbell and bench', range: [8, 10], step: 2, start: 12,
    prim: ['Quadriceps', 'Glutes'], sec: ['Core', 'Upper back'],
    steps: ['Hold one dumbbell at your chest.', 'Sit back until you touch the bench.', 'Stand up.'],
    safety: 'Use a sturdy bench at a height you can stand up from.' },
  { id: 'lat-pulldown', name: 'Lat pulldown', group: 'Back', equip: 'Cable machine', range: [10, 12], step: 2.5, start: 45,
    prim: ['Lats'], sec: ['Biceps', 'Middle back'],
    steps: ['Thighs under the pad, grip a bit wider than shoulders.', 'Pull the bar to your upper chest.', 'Let it rise slowly.'],
    safety: 'Pull to the chest, never behind your head.' },
  { id: 'shoulder-press-machine', name: 'Shoulder press machine', group: 'Shoulders', equip: 'Machine', range: [10, 12], step: 2.5, start: 25,
    prim: ['Front and side shoulders'], sec: ['Triceps'],
    steps: ['Handles near shoulder height.', 'Press up until arms are almost straight.', 'Lower slowly.'],
    safety: 'Keep your back on the pad. Stop if your shoulder pinches.' },
  { id: 'leg-extension', name: 'Leg extension', group: 'Legs', equip: 'Machine', range: [10, 12], step: 2.5, start: 40,
    prim: ['Quadriceps'], sec: [],
    steps: ['Pad on your lower shins.', 'Straighten your legs, pause.', 'Lower slowly.'],
    safety: 'If your knees hurt, use less weight and a smaller range.' },
  { id: 'cable-face-pull', name: 'Cable face pull', group: 'Shoulders', equip: 'Cable with rope', range: [12, 15], step: 2.5, start: 20,
    prim: ['Rear shoulders', 'Upper back'], sec: ['Rotator cuff'],
    steps: ['Rope at face height, step back.', 'Pull to your face, elbows high.', 'Return slowly.'],
    safety: 'Keep it light. This one protects your shoulders.' },
  // extra choices
  { id: 'chest-press-machine', name: 'Chest press machine', group: 'Chest', equip: 'Machine', range: [10, 12], step: 2.5,
    prim: ['Chest', 'Front shoulders'], sec: ['Triceps'],
    steps: ['Seat so the handles are at mid chest.', 'Press until arms are almost straight.', 'Return slowly.'],
    safety: 'Keep your back on the pad. Start light.' },
  { id: 'seated-row-machine', name: 'Seated row machine', group: 'Back', equip: 'Machine', range: [10, 12], step: 2.5,
    prim: ['Middle back', 'Lats'], sec: ['Biceps'],
    steps: ['Chest on the pad, hold the handles.', 'Pull elbows back, squeeze.', 'Return slowly.'],
    safety: 'Do not shrug your shoulders up.' },
  { id: 'lying-leg-curl', name: 'Lying leg curl', group: 'Legs', equip: 'Machine', range: [10, 12], step: 2.5,
    prim: ['Hamstrings'], sec: ['Calves'],
    steps: ['Lie face down, pad above your heels.', 'Curl your heels toward you.', 'Lower slowly.'],
    safety: 'Keep your hips down. Stop on sharp pain behind the knee.' },
  { id: 'hip-abduction-machine', name: 'Hip abduction machine', group: 'Legs', equip: 'Machine', range: [12, 15], step: 2.5,
    prim: ['Outer glutes'], sec: ['Hip stabilizers'],
    steps: ['Sit tall, pads on the outside of your knees.', 'Push your knees apart.', 'Return slowly.'],
    safety: 'Use a smooth motion. Do not bounce.' },
  { id: 'db-lateral-raise', name: 'Dumbbell lateral raise', group: 'Shoulders', equip: 'Dumbbells', range: [12, 15], step: 1,
    prim: ['Side shoulders'], sec: [],
    steps: ['Stand or sit tall, light dumbbells at your sides.', 'Lift out to the sides to shoulder height.', 'Lower slowly.'],
    safety: 'Go very light. Do not swing.' },
  { id: 'db-biceps-curl', name: 'Dumbbell biceps curl', group: 'Arms', equip: 'Dumbbells', range: [10, 12], step: 1,
    prim: ['Biceps'], sec: ['Forearms'],
    steps: ['Sit or stand tall, elbows at your sides.', 'Curl up, pause.', 'Lower slowly.'],
    safety: 'Keep your elbows still. Do not swing your back.' },
  { id: 'cable-triceps-pushdown', name: 'Cable triceps pushdown', group: 'Arms', equip: 'Cable with rope', range: [10, 12], step: 2.5,
    prim: ['Triceps'], sec: [],
    steps: ['Elbows at your sides, hold the rope.', 'Push down until arms are straight.', 'Return slowly.'],
    safety: 'Keep your elbows pinned to your sides.' }
];

export const GROUPS = ['Legs', 'Back', 'Chest', 'Shoulders', 'Arms', 'Core'];
export const EQUIP = ['Machine', 'Cable', 'Dumbbell', 'Bodyweight'];

/** All exercises: built-in plus the user's own. */
export function allExercises(data) {
  return LIBRARY.concat((data && data.customExercises) || []);
}
export function exerciseById(data, id) {
  return allExercises(data).find((e) => e.id === id) || { id, name: 'Exercise', group: '', equip: '', range: [10, 12], step: 2.5, prim: [], sec: [], steps: [], safety: '' };
}

export function defaultData() {
  const A = uid() + 'a', B = uid() + 'b';
  const ex = (id) => ({ exId: id, sets: 2 });
  return {
    v: DATA_VERSION,
    createdAt: Date.now(),
    settings: { units: 'metric', rest: 75, weekStart: 'Monday', suggestions: true, backupRemind: 'Weekly', autoLock: '5 min', updateMode: 'Ask me' },
    profile: { heightCm: 170, birthday: '', sex: '', goalWeightKg: null, goalDate: '', painNotes: '' },
    sessions: [
      { id: A, name: 'Full body A', type: 'Weights', exercises: ['leg-press', 'seated-cable-row', 'incline-chest-press', 'db-romanian-deadlift', 'standing-calf-raise'].map(ex) },
      { id: B, name: 'Full body B', type: 'Weights', exercises: ['goblet-squat-bench', 'lat-pulldown', 'shoulder-press-machine', 'leg-extension', 'cable-face-pull'].map(ex) }
    ],
    // schedule[0..6] = Monday..Sunday: [{ sid, time:'18:00' }]
    schedule: [[{ sid: A, time: '18:00' }], [], [{ sid: B, time: '18:00' }], [], [{ sid: A, time: '18:00' }], [], []],
    customExercises: [],
    workouts: [],     // { id, date, sid, name, startedAt, finishedAt, entries:[{ exId, sets:[{w,r,done}], effort, pain }] }
    cardio: { activity: 'Bike', target: 20, since: null, logs: [] }, // logs: { id, date, minutes }
    body: [],         // { id, date, weightKg, waistCm, neckCm, hipsCm, chestCm, armCm, thighCm, restingHr }
    draft: null,      // workout in progress
    lastExport: null
  };
}

/** Upgrade older saved documents. Add steps here when DATA_VERSION grows. */
export function migrate(d) {
  if (!d || typeof d !== 'object') return defaultData();
  if (!d.v) d.v = 1;
  // future: if (d.v < 2) { ...; d.v = 2; }
  const def = defaultData();
  for (const k of Object.keys(def)) if (d[k] === undefined) d[k] = def[k];
  d.settings = Object.assign({}, def.settings, d.settings);
  d.profile = Object.assign({}, def.profile, d.profile);
  d.cardio = Object.assign({}, def.cardio, d.cardio);
  return d;
}
