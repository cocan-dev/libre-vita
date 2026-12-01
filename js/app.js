// LibreVita: start-up, screen routing, bottom navigation, toast, sheets, rest timer, auto-lock.
import { h, icon, mmss } from './util.js';
import { S, init, onChange, update, lock, persistNow, requestPersistence } from './store.js';
import { applyTheme, loadPrefs } from './theme.js';
import { applyCardioPlan } from './insights.js';
import { initUpdater, onUpdate, U, applyUpdate } from './updater.js';
import { nav } from './ui/kit.js';
import { ui } from './ui/uistate.js';
import { today } from './ui/today.js';
import { workout, summary } from './ui/workout.js';
import { train, sessionEdit } from './ui/train.js';
import { body, measure, profile } from './ui/body.js';
import { library, exercise, addExercise } from './ui/library.js';
import { history as historyScreen, guidance } from './ui/history.js';
import { settings, encSetup, lockScreen } from './ui/settings.js';

const SCREENS = { today, workout, summary, train, sessionEdit, body, measure, profile, library, exercise, addExercise, history: historyScreen, guidance, settings, encSetup };
const TAB_OF = {
  today: 'today', workout: 'today', summary: 'today', guidance: 'today',
  train: 'train', sessionEdit: 'train', history: 'train',
  body: 'body', measure: 'body', profile: 'body',
  library: 'library', exercise: 'library', addExercise: 'library',
  settings: 'settings', encSetup: 'settings'
};
const HIDE_NAV = new Set(['workout', 'summary', 'measure', 'addExercise', 'encSetup']);
const TABS = [['today', 'Today', 'home'], ['train', 'Train', 'weights'], ['body', 'Body', 'body'], ['library', 'Library', 'library'], ['settings', 'Settings', 'settings']];

let route = { screen: 'today', params: {}, depth: 0 };
let sheetEl = null;
let toastEl = null, toastTimer = null;
let lastKey = '', scrollPos = 0;

// ---------- navigation ----------
nav.go = (screen, params = {}) => {
  if (screen === 'library') { ui.libSearch = ''; ui.libFilter = 'All'; }
  route = { screen, params, depth: route.depth + 1 };
  history.pushState(route, '');
  sheetEl = null; render();
};
nav.tab = (screen) => {
  if (screen === 'library') { ui.libSearch = ''; ui.libFilter = 'All'; }
  route = { screen, params: {}, depth: 0 };
  history.replaceState(route, '');
  sheetEl = null; render();
};
nav.back = () => {
  if (route.depth > 0) history.back(); else nav.tab('today');
};
nav.render = () => render();
nav.params = () => route.params || {};
nav.sheet = (el) => { sheetEl = el; render(); const f = el.querySelector('input,button'); if (f && f.tagName === 'INPUT') f.focus(); };
nav.closeSheet = () => { sheetEl = null; render(); };
nav.toast = (msg) => {
  clearTimeout(toastTimer);
  toastEl = h('div', { class: 'toast', role: 'status' }, msg);
  document.getElementById('app').append(toastEl);
  toastTimer = setTimeout(() => { if (toastEl) toastEl.remove(); toastEl = null; }, 2400);
};

window.addEventListener('popstate', (e) => {
  route = e.state && e.state.screen ? e.state : { screen: 'today', params: {}, depth: 0 };
  sheetEl = null; render();
});

// ---------- render ----------
function navBar() {
  const cur = TAB_OF[route.screen];
  return h('nav', { class: 'nav', 'aria-label': 'Main' },
    TABS.map(([id, label, ic]) => h('button', { class: 'tab' + (cur === id ? ' on' : ''), 'aria-current': cur === id ? 'page' : null, onClick: () => nav.tab(id) }, icon(ic, 24), label)));
}

function restLeft() {
  const d = S.data;
  if (!d || !d.draft || !d.draft.restEnd) return 0;
  return Math.max(0, Math.ceil((d.draft.restEnd - Date.now()) / 1000));
}

function restBanner(hideNav) {
  const left = restLeft();
  if (!left) return null;
  const el = h('div', { class: 'rest', id: 'rest', role: 'timer' },
    h('div', { class: 'grow' }, h('div', { class: 'sub' }, 'Rest'), h('div', { class: 'num', id: 'restTxt', style: 'font-size:24px' }, mmss(left))),
    h('button', { class: 'chip', onClick: () => { update((d) => { if (d.draft) d.draft.restEnd = 0; }); render(); } }, 'Skip'));
  el.style.bottom = route.screen === 'workout' ? 'calc(92px + env(safe-area-inset-bottom))' : (hideNav ? '12px' : 'calc(var(--navh) + 12px + env(safe-area-inset-bottom))');
  return el;
}

function errorScreen(e) {
  return h('div', null, h('h1', { class: 'h1' }, 'Something went wrong'), h('div', { class: 'sub mt8' }, String(e && e.message || e)),
    h('button', { class: 'btn', onClick: () => nav.tab('today') }, 'Back to Today'));
}

function render() {
  const root = document.getElementById('app');
  const prev = root.querySelector('.scr');
  const key = route.screen + JSON.stringify(route.params || {}) + (S.locked ? 'L' : '');
  if (key === lastKey && prev) scrollPos = prev.scrollTop; else scrollPos = 0;
  lastKey = key;
  root.replaceChildren();
  let screen;
  try { screen = S.locked ? lockScreen() : SCREENS[route.screen](route.params || {}); } catch (e) { console.error(e); screen = errorScreen(e); }
  const hideNav = S.locked || HIDE_NAV.has(route.screen);
  screen.classList.add('scr');
  if (hideNav) screen.classList.add('full');
  root.append(screen);
  if (!hideNav) root.append(navBar());
  const rb = S.locked ? null : restBanner(hideNav);
  if (rb) root.append(rb);
  if (sheetEl && !S.locked) root.append(sheetEl);
  if (toastEl) root.append(toastEl);
  screen.scrollTop = scrollPos;
}

// rest timer text updates without re-rendering the screen
setInterval(() => {
  const el = document.getElementById('restTxt');
  if (!el) return;
  const left = restLeft();
  if (left > 0) { el.textContent = mmss(left); return; }
  try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { /* ignore */ }
  render();
}, 500);

// ---------- auto-lock ----------
const LOCK_MS = { '1 min': 60000, '5 min': 300000, '15 min': 900000 };
let idleTimer = null, hiddenAt = 0;
function lockDelay() { return S.encrypted && S.data ? LOCK_MS[S.data.settings.autoLock] || 0 : 0; }
function armIdle() {
  clearTimeout(idleTimer);
  const ms = lockDelay();
  if (ms) idleTimer = setTimeout(() => { doLock(); }, ms);
}
function doLock() {
  if (!S.encrypted || S.locked) return;
  persistNow().then(() => { ui.sessionDraft = null; lock(); });
}
document.addEventListener('pointerdown', armIdle, { passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    hiddenAt = Date.now();
    persistNow();
    if (U.state === 'ready' && S.data && S.data.settings.updateMode === 'Automatic') applyUpdate();
  } else {
    const ms = lockDelay();
    if (ms && hiddenAt && Date.now() - hiddenAt >= ms) doLock();
    armIdle();
    if (S.data && applyCardioPlan(S.data)) update(() => {});
    render();
  }
});
window.addEventListener('pagehide', () => { persistNow(); });

// ---------- start ----------
async function start() {
  applyTheme(loadPrefs());
  if (window.matchMedia) window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { applyTheme(loadPrefs()); });
  const state = await init();
  const hs = history.state;
  if (hs && hs.screen && SCREENS[hs.screen]) route = hs; else history.replaceState(route, '');
  if (state === 'ready') update((d) => { applyCardioPlan(d); });
  onChange(() => render());
  onUpdate(() => render());
  render();
  armIdle();
  initUpdater().then(() => {
    if (U.state === 'ready' && S.data && S.data.settings.updateMode === 'Automatic') applyUpdate();
  });
  requestPersistence();
}

start().catch((e) => {
  console.error(e);
  document.getElementById('app').replaceChildren(errorScreen(e));
});
