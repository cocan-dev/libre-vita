// Minimal IndexedDB key-value store. Everything lives inside this app's own browser storage on the phone.

const NAME = 'librevita';
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function tx(mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction('kv', mode);
    const store = t.objectStore('kv');
    const r = fn(store);
    t.oncomplete = () => resolve(r && r.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

export const dbGet = (k) => tx('readonly', (s) => s.get(k));
export const dbPut = (k, v) => tx('readwrite', (s) => s.put(v, k));
export const dbDel = (k) => tx('readwrite', (s) => s.delete(k));
export const dbClear = () => tx('readwrite', (s) => s.clear());
