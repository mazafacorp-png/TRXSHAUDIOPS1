export class Input {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{
   *   onToggleFlashlight?: () => void,
   *   onInteract?: () => void,
   *   onTogglePanel?: () => void,
   *   onPointerLockChange?: (locked: boolean) => void
   * }} [callbacks]
   */
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.keys = new Set();
    this.mouseDx = 0;
    this.mouseDy = 0;
    this.isLocked = false;

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab') {
        e.preventDefault();
        if (!e.repeat && this.callbacks.onTogglePanel) {
          this.callbacks.onTogglePanel();
        }
        return;
      }

      this.keys.add(e.code);

      if (!e.repeat) {
        if (e.code === 'KeyF' && this.callbacks.onToggleFlashlight) {
          this.callbacks.onToggleFlashlight();
        } else if (e.code === 'KeyE' && this.callbacks.onInteract) {
          this.callbacks.onInteract();
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.isLocked) return;
      this.mouseDx += e.movementX || 0;
      this.mouseDy += e.movementY || 0;
    });

    document.addEventListener('pointerlockchange', () => {
      this.isLocked = document.pointerLockElement === this.canvas;
      if (!this.isLocked) {
        this.keys.clear();
      }
      if (this.callbacks.onPointerLockChange) {
        this.callbacks.onPointerLockChange(this.isLocked);
      }
    });
  }

  requestPointerLock() {
    if (document.pointerLockElement !== this.canvas) {
      this.canvas.requestPointerLock();
    }
  }

  exitPointerLock() {
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock();
    }
  }

  /**
   * @param {string} code
   * @returns {boolean}
   */
  isDown(code) {
    return this.keys.has(code);
  }

  /**
   * Returns accumulated mouse movement since the last frame and resets it.
   * @returns {{ dx: number, dy: number }}
   */
  consumeMouseDelta() {
    const dx = this.mouseDx;
    const dy = this.mouseDy;
    this.mouseDx = 0;
    this.mouseDy = 0;
    return { dx, dy };
  }
}
