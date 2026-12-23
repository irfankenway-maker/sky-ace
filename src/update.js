// New versions: finds one, says so on the main menu with a button that applies it, and gives a small sign while flying.
// The web version compares itself with /version.json. The Steam Deck version hears from its window, which has already downloaded the new file.
const V = __VERSION__, $ = (id) => document.getElementById(id), newer = (a, b) => { const x = String(a).split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
export const update = { version: V, next: null, ready: false };
let last = -1e9, shown = 0, desk = false, flying = () => false;
function paint() {
  const n = update.next, r = update.ready; $('fresh').hidden = !n; if (!n) return; $('freshT').textContent = r ? `Version ${n} is ready` : `Version ${n} is downloading`; $('freshB').hidden = !r; $('freshB').textContent = desk ? 'Restart and update' : 'Update now';
  $('pauseBtn').classList.toggle('new', r); $('freshP').hidden = !r; $('freshP').textContent = `Version ${n} is ready. Update from the main menu.`; if (r && flying()) notice();
}
// the sign while flying: a few seconds, then only the dot on the pause button stays
export function notice() { if (!update.ready) return; const e = $('news'); clearTimeout(shown); e.textContent = `Update ${update.next} ready`; e.className = 'on'; shown = setTimeout(() => (e.className = ''), 7000); }
function found(v, ready) { if (!v && !update.ready) { update.next = null; return paint(); } if (!newer(v, V) || update.next === v && update.ready === ready) return; update.next = v; update.ready = ready; paint(); }
export async function look() {
  if (desk || document.hidden || performance.now() - last < 60000) return; last = performance.now();
  try { const r = await fetch('/version.json', { cache: 'no-store' }); if (r.ok) found((await r.json()).version, true); } catch { /* offline: try again later */ }
}
export function initUpdate({ desktop, inFlight, before }) {
  desk = desktop; flying = inFlight;
  addEventListener('deck-found', (e) => found(e.detail, false)); addEventListener('deck-update', (e) => found(e.detail, true));
  $('freshB').onclick = () => { if ($('freshB').disabled) return; before(); $('freshB').disabled = true; $('freshB').textContent = 'Updating'; if (desk) window.deck?.restart(); else navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {}).finally(() => location.reload()); };
  if (!desk) { setTimeout(look, 2500); setInterval(look, 6e5); addEventListener('visibilitychange', look); }
}
