// Settings, passphrase setup, and the lock screen.
import { h, icon } from '../util.js';
import { S, update, unlock, lock, enableEncryption, disableEncryption, changePassphrase, wipeAll, APP_VERSION } from '../store.js';
import { ACCENTS, THEME_NAMES, MODES, loadPrefs, savePrefs, applyTheme, seasonText } from '../theme.js';
import { U, checkForUpdate } from '../updater.js';
import { nav, header, chip, chips, toggle, confirmSheet, sheetBox } from './kit.js';
import { ui } from './uistate.js';
import { downloadBackup, chooseRestoreFile, openUpdateSheet } from './actions.js';

const row = (label, control, sub) => h('div', { class: 'row bt', style: 'min-height:52px;padding:6px 0' },
  h('div', { class: 'grow' }, h('div', null, label), sub ? h('div', { class: 'sub' }, sub) : null), control);

function setPref(patch) {
  const p = Object.assign(loadPrefs(), patch);
  savePrefs(p);
  applyTheme(p);
  nav.render();
}

export function settings() {
  const d = S.data;
  const s = d.settings;
  const prefs = loadPrefs();
  const set = (patch) => update((dd) => { Object.assign(dd.settings, patch); });
  const el = h('div');
  el.append(h('h1', { class: 'h1' }, 'Settings'));
  el.append(h('button', { class: 'li', onClick: () => nav.go('profile') }, h('b', { class: 'grow' }, 'Profile and goals'), icon('chevron', 20, 2, 'var(--muted)')));

  // Appearance
  el.append(h('div', { class: 'h2' }, 'Look'));
  el.append(h('div', { class: 'card' },
    h('div', { class: 'sub' }, 'Mode'),
    chips(MODES, prefs.mode, (v) => setPref({ mode: v })),
    h('div', { class: 'sub mt12' }, 'Theme'),
    chips(THEME_NAMES, prefs.theme, (v) => setPref({ theme: v })),
    seasonText(prefs) ? h('div', { class: 'sub mt8' }, 'Seasonal colors are on. Accent color is paused.') : null,
    h('div', { class: 'sub mt12' }, 'Accent'),
    h('div', { class: 'row g10 mt8', style: 'flex-wrap:wrap' }, ACCENTS.map(([name, hex]) => {
      const locked = !!seasonText(prefs);
      const b = h('button', { class: 'sat' + (prefs.accent === name ? ' on' : ''), 'aria-label': name, 'aria-pressed': prefs.accent === name ? 'true' : 'false', disabled: locked, onClick: () => setPref({ accent: name }) });
      b.style.background = hex;
      return b;
    }))));

  // Training
  el.append(h('div', { class: 'h2' }, 'Training'));
  el.append(h('div', { class: 'card' },
    h('div', { class: 'sub' }, 'Units'),
    chips([['metric', 'kg · cm'], ['imperial', 'lb · in']], s.units, (v) => set({ units: v })),
    h('div', { class: 'sub mt12' }, 'Rest between sets'),
    chips([[45, '45 s'], [60, '60 s'], [75, '75 s'], [90, '90 s'], [120, '2 min']], s.rest, (v) => set({ rest: v }), { scroll: true }),
    h('div', { class: 'sub mt12' }, 'Week starts'),
    chips(['Monday', 'Sunday'], s.weekStart, (v) => set({ weekStart: v })),
    row('Suggestions', toggle(!!s.suggestions, 'Suggestions', () => set({ suggestions: !s.suggestions })), 'Tips after each workout')));

  // Backup
  el.append(h('div', { class: 'h2' }, 'Backup'));
  el.append(h('div', { class: 'card' },
    h('div', { class: 'row g8' },
      h('button', { class: 'btn', style: 'margin:0', onClick: downloadBackup }, 'Export'),
      h('button', { class: 'btn ghost', style: 'margin:0', onClick: chooseRestoreFile }, 'Import')),
    h('div', { class: 'sub mt12' }, 'Remind me to back up'),
    chips(['Weekly', 'Monthly', 'Never'], s.backupRemind, (v) => set({ backupRemind: v }))));

  // Updates
  el.append(h('div', { class: 'h2' }, 'Updates'));
  const status = U.state === 'checking' ? 'Checking…' : U.state === 'ready' ? 'Update ready' + (U.newVersion ? ': ' + U.newVersion : '') : U.state === 'uptodate' ? 'Up to date' : U.state === 'error' ? 'Could not check' : '';
  el.append(h('div', { class: 'card' },
    row('Version ' + APP_VERSION, U.state === 'ready'
      ? h('button', { class: 'chip on', onClick: openUpdateSheet }, 'Update')
      : h('button', { class: 'chip', disabled: U.state === 'checking', onClick: checkForUpdate }, 'Check'), status),
    h('div', { class: 'sub mt12' }, 'When a new version is out'),
    chips(['Ask me', 'Automatic'], s.updateMode, (v) => set({ updateMode: v })),
    h('div', { class: 'sub mt8' }, s.updateMode === 'Automatic' ? 'Installs when you leave the app.' : 'Waits until you tap Update.')));

  // Privacy
  el.append(h('div', { class: 'h2' }, 'Privacy'));
  el.append(h('div', { class: 'card' },
    row('Encrypt my data', toggle(S.encrypted, 'Encrypt my data', () => {
      if (S.encrypted) confirmSheet({ title: 'Turn off encryption?', text: 'Your data will be stored without a passphrase on this phone.', confirm: 'Turn off', danger: true, onConfirm: async () => { await disableEncryption(); nav.toast('Encryption off'); } });
      else { ui.encError = ''; ui.encChange = false; nav.go('encSetup'); }
    }), S.encrypted ? 'Locked with your passphrase' : 'Off'),
    S.encrypted ? h('div', null,
      h('div', { class: 'sub mt12' }, 'Lock after'),
      chips(['1 min', '5 min', '15 min'], s.autoLock, (v) => set({ autoLock: v })),
      h('div', { class: 'row g8 mt12' },
        h('button', { class: 'btn ghost', style: 'margin:0', onClick: () => { ui.encChange = true; ui.encError = ''; nav.go('encSetup'); } }, 'Passphrase'),
        h('button', { class: 'btn ghost', style: 'margin:0', onClick: () => lock() }, 'Lock now'))) : null));

  el.append(h('button', { class: 'btn bad', onClick: () => confirmSheet({ title: 'Delete all data?', text: 'Everything on this phone is erased. Export a backup first if you want to keep it.', confirm: 'Delete everything', danger: true, onConfirm: async () => { await wipeAll(); nav.toast('All data deleted'); nav.tab('today'); } }) }, 'Delete all data'));
  return el;
}

export function encSetup() {
  const changing = !!ui.encChange;
  const el = h('div');
  el.append(header(changing ? 'New passphrase' : 'Encrypt my data', { right: null }));
  el.append(h('div', { class: 'card warn' }, h('b', null, 'No way back'), h('div', { class: 'sub mt6' }, 'If you forget the passphrase, your data cannot be opened. Not by you, not by anyone.')));
  const p1 = h('input', { id: 'p1', class: 'inp', type: 'password', autocomplete: 'new-password', placeholder: 'Passphrase (8 or more)' });
  const p2 = h('input', { id: 'p2', class: 'inp', type: 'password', autocomplete: 'new-password', placeholder: 'Repeat passphrase' });
  const err = h('div', { class: 'err', role: 'alert' }, ui.encError || '');
  let ack = false;
  const ackBtn = h('button', { class: 'row g10 bt', style: 'background:none;border:0;text-align:left;min-height:48px;margin-top:8px;width:100%', role: 'checkbox', 'aria-checked': 'false', onClick: () => {
    ack = !ack; ackBtn.setAttribute('aria-checked', ack ? 'true' : 'false'); box.className = 'ib' + (ack ? ' on' : ''); box.replaceChildren(...(ack ? [icon('check', 18, 3)] : []));
  } });
  const box = h('span', { class: 'ib', style: 'width:32px;height:32px;border-radius:8px;flex:none' });
  ackBtn.append(box, h('span', { class: 'grow' }, 'I understand I cannot recover it'));
  el.append(h('label', { class: 'lbl', for: 'p1' }, 'Passphrase'), p1, h('label', { class: 'lbl', for: 'p2' }, 'Repeat'), p2, err, ackBtn);
  const go = h('button', { class: 'btn', onClick: async () => {
    err.textContent = '';
    if (p1.value.length < 8) { err.textContent = 'Use at least 8 characters'; return; }
    if (p1.value !== p2.value) { err.textContent = 'The two do not match'; return; }
    if (!ack) { err.textContent = 'Tick the box to continue'; return; }
    go.disabled = true; go.textContent = 'Working…';
    try {
      if (changing) await changePassphrase(p1.value); else await enableEncryption(p1.value);
      ui.encChange = false;
      nav.toast(changing ? 'Passphrase changed' : 'Encryption on');
      nav.back();
    } catch (e) { console.error(e); err.textContent = 'Something went wrong'; go.disabled = false; go.textContent = changing ? 'Change' : 'Encrypt'; }
  } }, changing ? 'Change' : 'Encrypt');
  el.append(go);
  return el;
}

export function lockScreen() {
  const el = h('div', { class: 'lockwrap' });
  const pass = h('input', { id: 'lp', class: 'inp', type: 'password', autocomplete: 'current-password', placeholder: 'Passphrase', 'aria-label': 'Passphrase' });
  const err = h('div', { class: 'err', role: 'alert' }, ui.lockError || '');
  const btn = h('button', { class: 'btn', onClick: async () => {
    err.textContent = '';
    btn.disabled = true; btn.textContent = 'Opening…';
    try { await unlock(pass.value); ui.lockError = ''; }
    catch (e) { err.textContent = 'Wrong passphrase'; ui.lockError = 'Wrong passphrase'; btn.disabled = false; btn.textContent = 'Unlock'; pass.select(); }
  } }, 'Unlock');
  pass.addEventListener('keydown', (e) => { if (e.key === 'Enter') btn.click(); });
  el.append(h('div', { class: 'lockicon' }, icon('lock', 40, 2)), h('h1', { class: 'h1' }, 'LibreVita'), h('div', { class: 'sub' }, 'Locked'), pass, err, btn);
  return el;
}
