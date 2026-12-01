// App data: one JSON document kept in memory, saved to IndexedDB. Optional encryption at rest.
import { dbGet, dbPut, dbDel, dbClear } from './db.js';
import { deriveKey, encryptJSON, decryptJSON, newSalt, KDF_ITERS } from './crypto.js';
import { defaultData, migrate } from './data.js';
import { isoDate } from './util.js';

export const APP_VERSION = (self.APP_VERSION || '0.0.0');

export const S = {
  data: null,        // the document (null while locked)
  locked: false,
  encrypted: false,
  key: null,         // CryptoKey, only while unlocked
  header: null,      // { kdf, iters, salt }
  saving: Promise.resolve(),
  timer: null,
  listeners: new Set()
};

export const onChange = (fn) => { S.listeners.add(fn); return () => S.listeners.delete(fn); };
const emit = () => S.listeners.forEach((f) => f());

/** Load. Returns 'ready' or 'locked'. */
export async function init() {
  const header = await dbGet('enc');
  if (header) {
    S.encrypted = true; S.header = header; S.locked = true; S.data = null;
    return 'locked';
  }
  const rec = await dbGet('data');
  S.data = migrate(rec && rec.json ? rec.json : null);
  S.encrypted = false; S.locked = false;
  if (!rec) await persistNow();
  return 'ready';
}

/** Change the data. fn receives the document. Saves soon after. */
export function update(fn) {
  if (!S.data) return;
  fn(S.data);
  scheduleSave();
  emit();
}

function scheduleSave() {
  clearTimeout(S.timer);
  S.timer = setTimeout(() => { persistNow(); }, 250);
}

export function persistNow() {
  clearTimeout(S.timer);
  if (!S.data) return S.saving;
  const snapshot = JSON.parse(JSON.stringify(S.data));
  S.saving = S.saving.then(async () => {
    if (S.encrypted) {
      if (!S.key) return;
      const box = await encryptJSON(S.key, snapshot);
      await dbPut('data', { enc: true, iv: box.iv, ct: box.ct });
    } else {
      await dbPut('data', { enc: false, json: snapshot });
    }
  }).catch((e) => { console.error('save failed', e); });
  return S.saving;
}

// ---------- encryption ----------
export async function unlock(passphrase) {
  const header = S.header || (await dbGet('enc'));
  const key = await deriveKey(passphrase, header.salt, header.iters);
  const rec = await dbGet('data');
  const doc = await decryptJSON(key, rec); // throws on a wrong passphrase
  S.key = key; S.data = migrate(doc); S.locked = false; S.encrypted = true; S.header = header;
  emit();
}

export function lock() {
  if (!S.encrypted) return;
  S.key = null; S.data = null; S.locked = true;
  emit();
}

export async function enableEncryption(passphrase) {
  const salt = newSalt();
  const key = await deriveKey(passphrase, salt, KDF_ITERS);
  const header = { v: 1, kdf: 'PBKDF2-SHA256', iters: KDF_ITERS, salt };
  S.key = key; S.header = header; S.encrypted = true;
  await S.saving;
  await persistNow();         // writes the encrypted document
  await dbPut('enc', header); // header last: if anything failed above we are still plain
  emit();
}

export async function disableEncryption() {
  S.encrypted = false; S.key = null; S.header = null;
  await S.saving;
  await persistNow();         // plain document first
  await dbDel('enc');
  emit();
}

export async function changePassphrase(passphrase) {
  const salt = newSalt();
  const key = await deriveKey(passphrase, salt, KDF_ITERS);
  const header = { v: 1, kdf: 'PBKDF2-SHA256', iters: KDF_ITERS, salt };
  S.key = key; S.header = header;
  await S.saving;
  await persistNow();
  await dbPut('enc', header);
  emit();
}

// ---------- backup ----------
export async function buildBackup() {
  await S.saving;
  const base = { app: 'librevita', format: 1, appVersion: APP_VERSION, exportedAt: new Date().toISOString() };
  let obj;
  if (S.encrypted) {
    const box = await encryptJSON(S.key, S.data);
    obj = Object.assign(base, { encrypted: true, kdf: { name: 'PBKDF2-SHA256', iters: S.header.iters, salt: S.header.salt }, iv: box.iv, ct: box.ct });
  } else {
    obj = Object.assign(base, { encrypted: false, data: S.data });
  }
  const blob = new Blob([JSON.stringify(obj)], { type: 'application/json' });
  return { blob, filename: 'librevita-' + isoDate() + '.json' };
}

export function markExported() { update((d) => { d.lastExport = Date.now(); }); }

/** Read a backup file text. Returns { encrypted, ... }. Throws Error('bad') for other files. */
export function parseBackup(text) {
  let o;
  try { o = JSON.parse(text); } catch (e) { throw new Error('bad'); }
  if (!o || o.app !== 'librevita' || o.format !== 1) throw new Error('bad');
  if (o.encrypted ? !(o.iv && o.ct && o.kdf) : !o.data) throw new Error('bad');
  return o;
}

/** Replace all data with the backup. For encrypted backups a passphrase is needed. */
export async function restoreBackup(o, passphrase) {
  let doc, key = null;
  if (o.encrypted) {
    key = await deriveKey(passphrase || '', o.kdf.salt, o.kdf.iters);
    doc = await decryptJSON(key, o); // throws on wrong passphrase
  } else {
    doc = o.data;
  }
  doc = migrate(doc);
  await S.saving;
  S.data = doc;
  if (key && !S.encrypted) {
    // An encrypted backup stays encrypted: the same passphrase protects it on this phone too.
    S.key = key; S.header = { v: 1, kdf: 'PBKDF2-SHA256', iters: o.kdf.iters, salt: o.kdf.salt }; S.encrypted = true;
    await persistNow();
    await dbPut('enc', S.header);
  } else {
    await persistNow(); // already encrypted here: the restored data is saved under the current passphrase
  }
  emit();
}

export async function wipeAll() {
  clearTimeout(S.timer);
  await S.saving;
  await dbClear();
  S.key = null; S.header = null; S.encrypted = false; S.locked = false;
  S.data = migrate(null);
  await persistNow();
  emit();
}

export async function requestPersistence() {
  try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (e) { /* ignore */ }
  return false;
}

// ---------- derived helpers ----------
export const isImperial = () => !!(S.data && S.data.settings.units === 'imperial');
