// Actions used by more than one screen: backup file, restore file, update sheet.
import { h } from '../util.js';
import { S, buildBackup, markExported, parseBackup, restoreBackup, update } from '../store.js';
import { U, applyUpdate, checkForUpdate } from '../updater.js';
import { nav, sheetBox } from './kit.js';

export async function downloadBackup() {
  try {
    const { blob, filename } = await buildBackup();
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    markExported();
    nav.toast('Backup saved: ' + filename);
    return true;
  } catch (e) {
    console.error(e);
    nav.toast('Could not make the backup');
    return false;
  }
}

/** Open the file picker, read a backup, ask for the passphrase when needed, confirm, restore. */
export function chooseRestoreFile() {
  const input = h('input', { type: 'file', accept: 'application/json,.json', style: 'display:none' });
  input.addEventListener('change', async () => {
    const f = input.files && input.files[0];
    input.remove();
    if (!f) return;
    let parsed;
    try { parsed = parseBackup(await f.text()); } catch (e) { nav.toast('That is not a LibreVita backup'); return; }
    if (parsed.encrypted) askBackupPassphrase(parsed); else confirmRestore(parsed, '');
  });
  document.body.append(input);
  input.click();
}

function askBackupPassphrase(parsed) {
  const pass = h('input', { class: 'inp', type: 'password', placeholder: 'Backup passphrase', autocomplete: 'off' });
  const err = h('div', { class: 'err' });
  nav.sheet(sheetBox('Encrypted backup',
    h('div', { class: 'sub mt6' }, 'Type the passphrase this backup was made with.'),
    pass, err,
    h('button', { class: 'btn', onClick: async () => {
      err.textContent = '';
      try { await restoreCheck(parsed, pass.value); confirmRestore(parsed, pass.value); }
      catch (e) { err.textContent = 'Wrong passphrase'; }
    } }, 'Continue'),
    h('button', { class: 'btn ghost', onClick: () => nav.closeSheet() }, 'Cancel')));
}

async function restoreCheck(parsed, pass) {
  const { deriveKey, decryptJSON } = await import('../crypto.js');
  const key = await deriveKey(pass, parsed.kdf.salt, parsed.kdf.iters);
  await decryptJSON(key, parsed);
}

function confirmRestore(parsed, pass) {
  nav.sheet(sheetBox('Replace all data?',
    h('div', { class: 'sub mt6' }, 'Everything in the app now is replaced by this backup. This cannot be undone.'),
    h('button', { class: 'btn bad', onClick: async () => {
      try { await restoreBackup(parsed, pass); nav.closeSheet(); nav.toast('Backup restored'); nav.tab('today'); }
      catch (e) { nav.toast('Restore failed'); }
    } }, 'Replace'),
    h('button', { class: 'btn ghost', onClick: () => nav.closeSheet() }, 'Cancel')));
}

export function openUpdateSheet() {
  const v = U.newVersion || 'new';
  nav.sheet(sheetBox('Update to ' + v + '?',
    h('div', { class: 'sub mt6' }, 'Your data stays. A backup first is safer.'),
    h('button', { class: 'btn', onClick: async () => {
      nav.closeSheet();
      const ok = await downloadBackup();
      if (ok) setTimeout(applyUpdate, 600);
    } }, 'Back up, then update'),
    h('button', { class: 'btn ghost', onClick: () => { nav.closeSheet(); applyUpdate(); } }, 'Update only'),
    h('button', { class: 'btn ghost', onClick: () => nav.closeSheet() }, 'Not now')));
}

export { checkForUpdate };
