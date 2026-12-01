// Update control. A new version downloads in the background but WAITS until the person taps Update
// (or chooses "Automatic" in Settings). Nothing changes under your feet.

export const U = { state: 'idle', newVersion: null, reg: null, listeners: new Set(), hadController: false };
const emit = () => U.listeners.forEach((f) => f());
export const onUpdate = (fn) => { U.listeners.add(fn); return () => U.listeners.delete(fn); };

export async function initUpdater() {
  if (!('serviceWorker' in navigator)) return;
  U.hadController = !!navigator.serviceWorker.controller;
  try {
    U.reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  } catch (e) { U.state = 'error'; emit(); return; }
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Reload once when a NEW worker takes over. Not on the very first install.
    if (!U.hadController || U.reloading) { U.hadController = true; return; }
    U.reloading = true;
    location.reload();
  });
  if (U.reg.waiting && navigator.serviceWorker.controller) markReady(U.reg.waiting);
  U.reg.addEventListener('updatefound', () => {
    const w = U.reg.installing;
    if (!w) return;
    w.addEventListener('statechange', () => {
      if (w.state === 'installed' && navigator.serviceWorker.controller) markReady(w);
    });
  });
}

function markReady(worker) {
  U.state = 'ready';
  U.worker = worker;
  try {
    const ch = new MessageChannel();
    ch.port1.onmessage = (e) => { U.newVersion = e.data && e.data.version; emit(); };
    worker.postMessage({ type: 'GET_VERSION' }, [ch.port2]);
  } catch (e) { /* version label is optional */ }
  emit();
}

/** Ask the server whether a newer version exists. */
export async function checkForUpdate() {
  if (!U.reg) { U.state = 'error'; emit(); return; }
  if (U.state === 'ready') return;
  U.state = 'checking'; emit();
  try { await U.reg.update(); } catch (e) { U.state = 'error'; emit(); return; }
  // If an update was found, updatefound/statechange sets 'ready'. Give it a moment.
  setTimeout(() => { if (U.state === 'checking') { U.state = 'uptodate'; emit(); } }, 2500);
}

/** Switch to the waiting version. The page reloads by itself. */
export function applyUpdate() {
  const w = (U.reg && U.reg.waiting) || U.worker;
  if (w) w.postMessage({ type: 'SKIP_WAITING' });
}
