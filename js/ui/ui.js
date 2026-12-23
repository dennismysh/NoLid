export class UI {
  constructor(root, on) { this.root = root; this.on = on; root.innerHTML = '<div id="hud" style="position:absolute;left:16px;top:12px;font:700 28px/1 system-ui;color:#fff;text-shadow:0 1px 3px #0008"></div><div id="mid" style="position:absolute;inset:auto 0 12% 0;text-align:center;font:700 24px system-ui;color:#fff;text-shadow:0 1px 4px #000a"></div>'; this.hud = root.querySelector('#hud'); this.mid = root.querySelector('#mid'); }
  show(state, data) { this.mid.textContent = state === 'title' ? 'No Lid. Tap to run' : state === 'over' ? `${Math.floor(data.s)} m. Tap to pour another` : state === 'paused' ? 'Paused' : ''; }
  update(run, dt, state) { this.hud.textContent = `${Math.floor(run.s)} m  ${Math.ceil(run.coffee.ml)} ml`; }
  event(e, run) {} toggleLab() {}
}
