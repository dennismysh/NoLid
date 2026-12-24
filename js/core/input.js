// Swipes, taps and keys → 'left' | 'right' | 'jump' | 'slide' | 'pause' | 'lab' | 'mute' | 'any'
export function listen(el, on) {
  const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'slide', KeyS: 'slide', Escape: 'pause', KeyP: 'pause', KeyM: 'mute', KeyL: 'lab', Enter: 'any' };
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const a = KEYS[e.code]; if (!a) return; if (e.target.closest?.('textarea') || (e.target.closest?.('button, a, input') && (e.code === 'Space' || e.code === 'Enter'))) return; e.preventDefault(); if (!e.repeat) on(a, 'key'); });
  // Every finger has a stroke of its own: one thumb may still be resting on the glass when the other one swipes.
  const down = new Map(), MIN = 22, REST = 250;       // CSS px before a drag counts as a swipe (it fires as soon as it does, not on release); ms of rest before the same way counts again
  el.addEventListener('pointerdown', e => { if (e.button) return; if (e.isPrimary) down.clear(); down.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp, at: 0, way: '' }); try { el.setPointerCapture(e.pointerId); } catch {} }, { passive: true });   // the first finger down: any other still listed got lost
  el.addEventListener('pointermove', e => {
    const p = down.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y, ax = Math.abs(dx), ay = Math.abs(dy); if (Math.max(ax, ay) < MIN) return;
    const way = ax > ay ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'jump' : 'slide'), same = way === p.way && e.timeStamp - p.at < REST;
    p.x = e.clientX; p.y = e.clientY; p.at = e.timeStamp; p.way = way; if (!same) on(way, 'swipe');   // a long stroke is one swipe, not three; keep the finger down, turn or wait a moment, and swipe again
  }, { passive: true });
  el.addEventListener('pointerup', e => { const p = down.get(e.pointerId); down.delete(e.pointerId); if (!p || p.way || e.timeStamp - p.t > 350) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return on('tap', 'tap');   // a short quick flick still says where it was going
    on(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'jump' : 'slide'), 'swipe'); });
  el.addEventListener('pointercancel', e => { down.delete(e.pointerId); });
  for (const t of ['touchstart', 'touchmove', 'gesturestart']) el.addEventListener(t, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
}
