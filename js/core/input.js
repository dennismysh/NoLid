// Swipes, taps and keys → 'left' | 'right' | 'jump' | 'slide' | 'pause' | 'lab' | 'mute' | 'any'
export function listen(el, on) {
  const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'slide', KeyS: 'slide', Escape: 'pause', KeyP: 'pause', KeyM: 'mute', KeyL: 'lab', Enter: 'any' };
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const a = KEYS[e.code]; if (!a) return; if (e.target.closest?.('button, a, input') && (e.code === 'Space' || e.code === 'Enter')) return; e.preventDefault(); if (!e.repeat) on(a, 'key'); });
  let p = null; const MIN = 22;                       // CSS px before a drag counts as a swipe; fires as soon as it does, not on release
  el.addEventListener('pointerdown', e => { if (p) return; p = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), used: false }; try { el.setPointerCapture(e.pointerId); } catch {} }, { passive: true });
  el.addEventListener('pointermove', e => {
    if (!p || e.pointerId !== p.id) return; const dx = e.clientX - p.x, dy = e.clientY - p.y, ax = Math.abs(dx), ay = Math.abs(dy);
    if (Math.max(ax, ay) < MIN) return; on(ax > ay ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'jump' : 'slide'), 'swipe'); p.x = e.clientX; p.y = e.clientY; p.used = true;   // keep the finger down and swipe again
  }, { passive: true });
  const up = e => { if (!p || e.pointerId !== p.id) return; const q = p; p = null; if (!q.used && performance.now() - q.t < 350) on('tap', 'tap'); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { p = null; });
  for (const t of ['touchstart', 'touchmove', 'gesturestart']) el.addEventListener(t, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
}
