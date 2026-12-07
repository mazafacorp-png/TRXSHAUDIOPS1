import * as THREE from 'three';

export class Player {
  /**
   * @param {THREE.PerspectiveCamera} camera
   * @param {THREE.Scene} scene
   * @param {THREE.Vector3} [startPos]
   */
  constructor(camera, scene, startPos = new THREE.Vector3(0, 0.05, 6.5)) {
    this.camera = camera;
    this.position = startPos.clone();
    this.velocity = new THREE.Vector3();

    this.yaw = 0;
    this.pitch = 0;
    this.baseFov = camera.fov || 75;
    this.eyeHeight = 1.65;
    this.radius = 0.35;
    this.height = 1.8;

    this.walkSpeed = 4.6;
    this.sprintSpeed = 7.4;
    this.jumpSpeed = 5.4;
    this.gravity = 15.0;
    this.onGround = false;
    this.bobTimer = 0;

    // Attached PS1 flashlight
    this.flashlightOn = true;
    this.baseIntensity = 4.2;
    this.flashlight = new THREE.SpotLight(0xdfffe2, this.baseIntensity, 32, Math.PI / 4.2, 0.65, 1.1);
    this.flashlightTarget = new THREE.Object3D();
    scene.add(this.flashlight);
    scene.add(this.flashlightTarget);
  }

  toggleFlashlight() {
    this.flashlightOn = !this.flashlightOn;
    this.flashlight.visible = this.flashlightOn;
  }

  /**
   * Updates camera rotation, movement, gravity, AABB collision, and flashlight.
   * @param {number} dt
   * @param {number} elapsed
   * @param {import('./Input.js').Input} input
   * @param {Array<{ minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number }>} colliders
   * @param {{ fov?: number, shake?: number } | null} [cameraFx]
   */
  update(dt, elapsed, input, colliders, cameraFx = null) {
    if (input.isActive) {
      const { dx, dy } = input.consumeMouseDelta();
      const sensitivity = 0.0022;
      this.yaw -= dx * sensitivity;
      this.pitch -= dy * sensitivity;
      const maxPitch = THREE.MathUtils.degToRad(85);
      this.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.pitch));
    } else {
      input.consumeMouseDelta();
    }

    // Horizontal input relative to camera yaw (keyboard + analog touch)
    let moveForward = 0;
    let moveRight = 0;
    if (input.isActive) {
      if (input.isDown('KeyW')) moveForward += 1;
      if (input.isDown('KeyS')) moveForward -= 1;
      if (input.isDown('KeyD')) moveRight += 1;
      if (input.isDown('KeyA')) moveRight -= 1;
      moveForward += input.moveY;
      moveRight += input.moveX;
    }

    const inputMag = Math.min(1, Math.hypot(moveForward, moveRight));
    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    let dirX = forwardX * moveForward + rightX * moveRight;
    let dirZ = forwardZ * moveForward + rightZ * moveRight;
    const len = Math.hypot(dirX, dirZ);
    if (len > 0.001) {
      dirX /= len;
      dirZ /= len;
    }

    const isSprinting = input.isDown('ShiftLeft') || input.touchSprint;
    const speed = isSprinting ? this.sprintSpeed : this.walkSpeed;
    this.velocity.x = dirX * speed * inputMag;
    this.velocity.z = dirZ * speed * inputMag;

    if (input.isActive && (input.isDown('Space') || input.touchJump) && this.onGround) {
      this.velocity.y = this.jumpSpeed;
      this.onGround = false;
    }

    this.velocity.y -= this.gravity * dt;

    // Axis-separated AABB resolution for smooth wall sliding
    this.position.x += this.velocity.x * dt;
    this._resolveAxis('x', colliders);

    this.position.z += this.velocity.z * dt;
    this._resolveAxis('z', colliders);

    this.position.y += this.velocity.y * dt;
    this.onGround = false;
    this._resolveAxis('y', colliders);

    // Subtle PS1 head-bob while walking on ground
    let bobOffset = 0;
    if (this.onGround && inputMag > 0.1) {
      this.bobTimer += dt * (isSprinting ? 13 : 9);
      bobOffset = Math.sin(this.bobTimer) * 0.045;
    } else {
      this.bobTimer = 0;
    }

    let sRight = 0;
    let sUp = 0;
    let sPitch = 0;
    let sYaw = 0;
    let sRoll = 0;
    const shake = cameraFx?.shake ?? 0;
    const shakeFreq = cameraFx?.shakeFreq ?? 1.0;
    if (shake > 0.001) {
      const st = elapsed * shakeFreq;
      sRight =
        (Math.sin(st * 47.0) * 0.6 + Math.cos(st * 83.0) * 0.4) *
        0.085 *
        shake;
      sUp =
        (Math.cos(st * 53.0) * 0.6 + Math.sin(st * 97.0) * 0.4) *
        0.085 *
        shake;
      sPitch = Math.sin(st * 61.0) * 0.032 * shake;
      sYaw = Math.cos(st * 57.0) * 0.026 * shake;
      sRoll =
        (Math.sin(st * 41.0) * 0.7 + Math.cos(st * 71.0) * 0.3) *
        0.052 *
        shake;
    }

    this.camera.position.set(
      this.position.x + rightX * sRight,
      this.position.y + this.eyeHeight + bobOffset + sUp,
      this.position.z + rightZ * sRight
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw + sYaw;
    this.camera.rotation.x = this.pitch + sPitch;
    this.camera.rotation.z = sRoll;

    const targetFov =
      cameraFx && typeof cameraFx.fov === 'number'
        ? cameraFx.fov
        : this.baseFov;
    if (Math.abs(this.camera.fov - targetFov) > 0.01) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    // Update flashlight position & subtle horror flicker
    this.flashlight.position.copy(this.camera.position);
    const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(this.camera.rotation);
    this.flashlightTarget.position.copy(this.camera.position).add(lookDir.multiplyScalar(5));
    this.flashlight.target = this.flashlightTarget;

    if (this.flashlightOn) {
      const flicker =
        Math.sin(elapsed * 23.0) * Math.sin(elapsed * 7.3) > 0.88
          ? 0.65
          : 1.0;
      this.flashlight.intensity = this.baseIntensity * flicker;
    }
  }

  _resolveAxis(axis, colliders) {
    for (const box of colliders) {
      const overlapX =
        this.position.x + this.radius > box.minX &&
        this.position.x - this.radius < box.maxX;
      const overlapY =
        this.position.y + this.height > box.minY &&
        this.position.y < box.maxY;
      const overlapZ =
        this.position.z + this.radius > box.minZ &&
        this.position.z - this.radius < box.maxZ;

      if (!(overlapX && overlapY && overlapZ)) continue;

      if (axis === 'x') {
        if (this.velocity.x > 0) {
          this.position.x = box.minX - this.radius;
        } else if (this.velocity.x < 0) {
          this.position.x = box.maxX + this.radius;
        }
        this.velocity.x = 0;
      } else if (axis === 'z') {
        if (this.velocity.z > 0) {
          this.position.z = box.minZ - this.radius;
        } else if (this.velocity.z < 0) {
          this.position.z = box.maxZ + this.radius;
        }
        this.velocity.z = 0;
      } else if (axis === 'y') {
        if (this.velocity.y > 0) {
          this.position.y = box.minY - this.height;
          this.velocity.y = 0;
        } else if (this.velocity.y <= 0) {
          this.position.y = box.maxY;
          this.velocity.y = 0;
          this.onGround = true;
        }
      }
    }
  }

  /**
   * Returns world-space forward direction along XZ plane.
   * @returns {THREE.Vector3}
   */
  getForwardXZ() {
    return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
  }
}
