// Keyboard & mouse input controller for TACTICBOARD '74.

export class InputController {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.keys = new Set();
    this.chargingShot = false;
    this.shotCharge = 0;
    this.mouseNdc = { x: 0, y: 0 };
    this.pointerActive = false;

    this._onKeyDown = (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        this.keys.add(code);
        this.callbacks.onInteract?.();
        if (code === 'Space') this.callbacks.onPassOrTackle?.();
        if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyX') {
          this.chargingShot = true;
          this.shotCharge = 0.18;
        }
        if (code === 'KeyE') this.callbacks.onCyclePress?.();
        if (code === 'KeyT') this.callbacks.onToggleTactics?.();
        if (code === 'KeyL') this.callbacks.onToggleProLock?.();
        if (code === 'KeyC') this.callbacks.onToggleProCam?.();
        if (code === 'KeyV') this.callbacks.onCycleWeather?.();
        if (code === 'KeyQ') this.callbacks.onSwitchPlayer?.();
        if (code === 'KeyR') this.callbacks.onRestart?.();
        if (code === 'KeyM') this.callbacks.onToggleMute?.();
        if (code === 'Enter') this.callbacks.onConfirm?.();
        if (code === 'Digit1') this.callbacks.onDigit?.(0);
        if (code === 'Digit2') this.callbacks.onDigit?.(1);
        if (code === 'Digit3') this.callbacks.onDigit?.(2);
        if (code === 'Digit4') this.callbacks.onDigit?.(3);
      }
    };

    this._onKeyUp = (e) => {
      const code = e.code;
      this.keys.delete(code);
      if ((code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyX') && this.chargingShot) {
        const power = Math.min(1, Math.max(0.22, this.shotCharge));
        this.chargingShot = false;
        this.shotCharge = 0;
        this.callbacks.onReleaseShot?.(power);
      }
    };

    this._onMouseMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.pointerActive = true;
    };

    this._onMouseDown = (e) => {
      this.callbacks.onInteract?.();
      if (e.button === 0) {
        this.callbacks.onPassOrTackle?.();
      } else if (e.button === 2) {
        this.chargingShot = true;
        this.shotCharge = 0.2;
      }
    };

    this._onMouseUp = (e) => {
      if (e.button === 2 && this.chargingShot) {
        const power = Math.min(1, Math.max(0.22, this.shotCharge));
        this.chargingShot = false;
        this.shotCharge = 0;
        this.callbacks.onReleaseShot?.(power);
      }
    };

    this._onContextMenu = (e) => e.preventDefault();

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    canvas.addEventListener('contextmenu', this._onContextMenu);
  }

  getMoveVector() {
    let x = 0;
    let z = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    const len = Math.hypot(x, z);
    if (len > 0) {
      x /= len;
      z /= len;
    }
    return { x, z };
  }

  update(dt) {
    if (this.chargingShot) {
      this.shotCharge = Math.min(1.0, this.shotCharge + dt * 1.15);
    }
  }
}
