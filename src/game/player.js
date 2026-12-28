// 第一人称步行控制器：指针锁定视角、WASD/方向键、Shift 奔跑、Space 跳跃、碰撞与触屏摇杆。
// 只在 app 处于 playing 状态且未打开调查卡时更新物理和相机。
import { sampleGround, canStand, PLAYER_RADIUS } from './world.js';

export const FP_FOV = 66;
const EYE_NEAR = 0.1;
const EYE_HEIGHT = 1.62;
const WALK_SPEED = 3.15;
const SPRINT_SPEED = 5.6;
const ACCEL = 24;
const DECEL = 15;
const AIR_ACCEL = 6.5;
const GRAVITY = 22;
const JUMP_SPEED = 7.1;
const LOOK_SENS = 0.0022;
const PITCH_MIN = -1.12;
const PITCH_MAX = 1.2;

export const FP_SPAWN = { x: 17.5, z: 5.7, yaw: 1.12, pitch: -0.02 };

export function prefersTouch(params) {
  if (params && params.get && params.get('touch') === '1') return true;
  if (typeof window === 'undefined') return false;
  if (navigator.maxTouchPoints > 0 && window.matchMedia('(pointer: coarse)').matches) return true;
  return window.matchMedia('(hover: none), (pointer: coarse)').matches;
}

function surfaceName(x, z) {
  if (x > -21 && x < -1 && z > -12.6 && z < -0.3) return 'wood';
  if (x > 10 && x < 25 && z > -23 && z < -12) return 'wood';
  if (z < -25 || (x > -34 && z > 49 && z < 55)) return 'stone';
  if (x > 1.5 && x < 8.5 && z < -17 && z > -25.1) return 'stone';
  return 'concrete';
}

export class FirstPersonController {
  constructor({ camera, canvas, audio, params = null }) {
    this.camera = camera;
    this.canvas = canvas;
    this.audio = audio;
    this.params = params;
    this.active = false;
    this.frozen = false;
    this.keys = new Set();
    this.jumpQueued = false;
    this.jumping = false;

    // 位置与运动状态
    this.x = FP_SPAWN.x;
    this.z = FP_SPAWN.z;
    this.yaw = FP_SPAWN.yaw;
    this.pitch = FP_SPAWN.pitch;
    this.feetY = sampleGround(this.x, this.z) ?? 0;
    this.smoothedFeetY = this.feetY;
    this.vy = 0;
    this.grounded = true;
    this.velX = 0;
    this.velZ = 0;
    this.bobPhase = 0;
    this.bobAmt = 0;
    this.bobY = 0;
    this.landKick = 0;
    this.lastStepIndex = 0;
    this.sprintActive = false;
    this.camFov = FP_FOV;

    // 鼠标 / 触屏
    this.dragging = false;
    this.lastMX = 0;
    this.lastMY = 0;
    this.lockAt = -1e9;
    this.touchMode = prefersTouch(params);
    this.joy = { id: null, ox: 0, oy: 0, x: 0, y: 0, mag: 0 };
    this.lookTouch = { id: null, x: 0, y: 0 };
    this.joyEl = null;
    this.joyKnob = null;
    this.jumpBtn = null;

    this.bindEvents();
    if (this.touchMode && typeof document !== 'undefined') document.body.classList.add('is-touch');
  }

  // ------------------------------------------------------------------ 事件绑定
  bindEvents() {
    const canvas = this.canvas;
    const MOVE_KEYS = new Set([
      'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
      'ShiftLeft', 'ShiftRight', 'Space',
    ]);
    window.addEventListener('keydown', (e) => {
      if (!MOVE_KEYS.has(e.code)) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (!this.active || this.frozen) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) this.jumpQueued = true;
      } else {
        this.keys.add(e.code);
        if (e.code.startsWith('Arrow')) e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.dragging = false;
      this.joy.id = null;
      this.joy.x = this.joy.y = this.joy.mag = 0;
      this.hideJoystick();
    });

    // 指针锁定下的视角：消费 movementX/movementY，并丢弃锁定瞬间浏览器回中产生的跳变
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === canvas) this.lockAt = performance.now();
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.active || this.frozen) return;
      if (document.pointerLockElement === canvas) {
        const mx = e.movementX || 0;
        const my = e.movementY || 0;
        if (performance.now() - this.lockAt < 180 && (Math.abs(mx) > 50 || Math.abs(my) > 50)) return;
        this.applyLook(
          Math.max(-160, Math.min(160, mx)),
          Math.max(-160, Math.min(160, my)),
          LOOK_SENS,
        );
      }
    });
    // 指针锁定不可用时的拖拽视角回退：统一用 pointer 事件的坐标差，避免 preventDefault 抑制兼容鼠标事件后丢失转向
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (!this.active || this.frozen) return;
      if (document.pointerLockElement === canvas) return;
      this.dragging = true;
      this.lastMX = e.clientX;
      this.lastMY = e.clientY;
      e.preventDefault();
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.dragging || e.pointerType !== 'mouse') return;
      if (document.pointerLockElement === canvas) return;
      const dx = e.clientX - this.lastMX, dy = e.clientY - this.lastMY;
      this.lastMX = e.clientX;
      this.lastMY = e.clientY;
      this.applyLook(dx, dy, LOOK_SENS * 1.05);
    });
    window.addEventListener('pointerup', () => { this.dragging = false; });
    window.addEventListener('pointercancel', () => { this.dragging = false; });

    // 触屏：左半屏摇杆、右半屏视角
    canvas.addEventListener('touchstart', (e) => {
      if (!this.active || this.frozen) return;
      document.body.classList.add('is-touch');
      const w = window.innerWidth;
      for (const t of e.changedTouches) {
        if (t.clientX < w * 0.46 && this.joy.id === null) {
          this.joy.id = t.identifier;
          this.joy.ox = t.clientX; this.joy.oy = t.clientY;
          this.joy.x = 0; this.joy.y = 0; this.joy.mag = 0;
          this.showJoystick(t.clientX, t.clientY);
        } else if (this.lookTouch.id === null) {
          this.lookTouch.id = t.identifier;
          this.lookTouch.x = t.clientX; this.lookTouch.y = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      if (!this.active || this.frozen) return;
      for (const t of e.changedTouches) {
        if (t.identifier === this.joy.id) {
          let dx = (t.clientX - this.joy.ox) / 48;
          let dy = (t.clientY - this.joy.oy) / 48;
          const len = Math.hypot(dx, dy);
          if (len > 1) { dx /= len; dy /= len; }
          this.joy.x = dx; this.joy.y = dy; this.joy.mag = Math.min(1, len);
          this.updateJoystick(dx, dy);
        } else if (t.identifier === this.lookTouch.id) {
          const dx = t.clientX - this.lookTouch.x;
          const dy = t.clientY - this.lookTouch.y;
          this.lookTouch.x = t.clientX; this.lookTouch.y = t.clientY;
          this.applyLook(dx * 1.55, dy * 1.55, LOOK_SENS);
        }
      }
      e.preventDefault();
    }, { passive: false });
    const endTouch = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joy.id) {
          this.joy.id = null; this.joy.x = this.joy.y = this.joy.mag = 0;
          this.hideJoystick();
        }
        if (t.identifier === this.lookTouch.id) this.lookTouch.id = null;
      }
    };
    canvas.addEventListener('touchend', endTouch);
    canvas.addEventListener('touchcancel', endTouch);

    this.joyEl = document.getElementById('joystick');
    this.joyKnob = document.getElementById('joystick-knob');
    this.jumpBtn = document.getElementById('btn-mobile-jump');
    if (this.jumpBtn) {
      const doJump = (e) => {
        e.preventDefault();
        if (this.active && !this.frozen) this.jumpQueued = true;
      };
      this.jumpBtn.addEventListener('touchstart', doJump, { passive: false });
      this.jumpBtn.addEventListener('mousedown', doJump);
    }
  }

  showJoystick(x, y) {
    if (!this.joyEl) return;
    this.joyEl.style.left = `${x}px`;
    this.joyEl.style.top = `${y}px`;
    this.joyEl.style.opacity = '1';
    this.updateJoystick(0, 0);
  }
  updateJoystick(dx, dy) {
    if (!this.joyKnob) return;
    this.joyKnob.style.transform = `translate(calc(-50% + ${dx * 34}px), calc(-50% + ${dy * 34}px))`;
  }
  hideJoystick() {
    if (this.joyEl) this.joyEl.style.opacity = '0';
  }

  applyLook(dx, dy, sens = LOOK_SENS) {
    this.yaw -= dx * sens;
    this.pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, this.pitch - dy * sens));
  }

  // ------------------------------------------------------------------ 状态控制
  activate({ reset = false } = {}) {
    if (reset) this.resetPose();
    this.active = true;
    this.frozen = false;
    this.keys.clear();
    this.jumpQueued = false;
    this.camFov = FP_FOV;
    this.camera.fov = FP_FOV;
    // 第一人称贴墙时近裁剪面需小于玩家碰撞半径（0.34m），避免视线穿墙
    this.camera.near = EYE_NEAR;
    this.camera.updateProjectionMatrix();
    this.camera.rotation.order = 'YXZ';
    this.smoothedFeetY = this.feetY;
    this.applyCameraNow();
  }
  deactivate() {
    this.active = false;
    this.frozen = true;
    this.keys.clear();
    this.velX = this.velZ = 0;
    this.dragging = false;
    this.joy.id = null; this.joy.x = this.joy.y = this.joy.mag = 0;
    this.hideJoystick();
  }
  setFrozen(flag) {
    this.frozen = !!flag;
    if (flag) {
      this.keys.clear();
      this.velX = this.velZ = 0;
      this.dragging = false;
      this.joy.id = null; this.lookTouch.id = null;
      this.joy.x = this.joy.y = this.joy.mag = 0;
      this.hideJoystick();
    }
  }
  resetPose() {
    this.x = FP_SPAWN.x;
    this.z = FP_SPAWN.z;
    this.yaw = FP_SPAWN.yaw;
    this.pitch = FP_SPAWN.pitch;
    this.feetY = sampleGround(this.x, this.z) ?? 0;
    this.smoothedFeetY = this.feetY;
    this.vy = 0;
    this.grounded = true;
    this.velX = this.velZ = 0;
    this.bobPhase = 0;
    this.bobAmt = 0;
    this.bobY = 0;
    this.landKick = 0;
    this.jumping = false;
  }
  teleport(x, z, yaw = this.yaw, pitch = this.pitch, y = null) {
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, pitch));
    this.feetY = y !== null ? y : (sampleGround(x, z) ?? 0);
    this.smoothedFeetY = this.feetY;
    this.vy = 0;
    this.grounded = true;
    this.velX = this.velZ = 0;
    this.applyCameraNow();
  }
  getPose() {
    return { x: this.x, y: this.feetY, z: this.z, yaw: this.yaw, pitch: this.pitch, grounded: this.grounded };
  }
  applyCameraNow() {
    const cam = this.camera;
    cam.rotation.order = 'YXZ';
    cam.position.set(this.x, this.feetY + EYE_HEIGHT, this.z);
    cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  // ------------------------------------------------------------------ 每帧更新
  update(dt) {
    if (!this.active || this.frozen) return;
    if (!(dt > 0)) return;
    const keys = this.keys;
    let ix = 0, iz = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    let inputLen = Math.hypot(ix, iz);

    // 触屏摇杆：x 向右、y 向下，向上推为前进
    const joyMag = this.joy.mag;
    if (joyMag > 0.12) {
      ix += this.joy.x;
      iz += -this.joy.y;
      inputLen = Math.hypot(ix, iz);
    }
    let dirX = 0, dirZ = 0;
    if (inputLen > 1e-4) {
      const nx = ix / inputLen, nz = iz / inputLen;
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      dirX = fx * nz + rx * nx;
      dirZ = fz * nz + rz * nx;
    }
    const strength = Math.min(1, inputLen);
    const shift = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const sprint = (shift || joyMag > 0.93) && strength > 0.35;
    this.sprintActive = sprint;
    const maxSpeed = sprint ? SPRINT_SPEED : WALK_SPEED;
    const desiredVx = dirX * maxSpeed * strength;
    const desiredVz = dirZ * maxSpeed * strength;

    const rate = this.grounded ? (strength > 0.01 ? ACCEL : DECEL) : AIR_ACCEL;
    const blend = 1 - Math.exp(-rate * dt);
    this.velX += (desiredVx - this.velX) * blend;
    this.velZ += (desiredVz - this.velZ) * blend;

    // 跳跃
    if (this.jumpQueued) {
      this.jumpQueued = false;
      if (this.grounded) {
        this.vy = JUMP_SPEED;
        this.grounded = false;
        this.jumping = true;
        this.smoothedFeetY = this.feetY;
        this.audio?.jump?.();
      }
    }

    // 水平移动（按小步长拆分，逐轴滑动碰撞）
    let moveX = this.velX * dt;
    let moveZ = this.velZ * dt;
    const dist = Math.hypot(moveX, moveZ);
    const steps = dist > 0.11 ? Math.ceil(dist / 0.11) : 1;
    const sx = moveX / steps, sz = moveZ / steps;
    for (let i = 0; i < steps; i++) {
      const nx = this.x + sx, nz = this.z + sz;
      const gx = canStand(nx, nz, this.feetY, this.grounded, PLAYER_RADIUS);
      if (gx !== null) {
        this.x = nx; this.z = nz;
        if (this.grounded) this.feetY = gx;
        continue;
      }
      // 沿墙滑动：先只尝试 x，再只尝试 z
      const gxA = canStand(nx, this.z, this.feetY, this.grounded, PLAYER_RADIUS);
      if (gxA !== null) {
        this.x = nx;
        if (this.grounded) this.feetY = gxA;
        this.velZ *= 0.55;
        continue;
      }
      const gzA = canStand(this.x, nz, this.feetY, this.grounded, PLAYER_RADIUS);
      if (gzA !== null) {
        this.z = nz;
        if (this.grounded) this.feetY = gzA;
        this.velX *= 0.55;
        continue;
      }
      this.velX = 0; this.velZ = 0;
      break;
    }

    // 垂直运动
    if (!this.grounded) {
      this.vy -= GRAVITY * dt;
      const nextY = this.feetY + this.vy * dt;
      const g = sampleGround(this.x, this.z);
      if (g !== null && this.vy <= 0 && nextY <= g + 0.015) {
        const impact = -this.vy;
        this.feetY = g;
        this.grounded = true;
        this.jumping = false;
        this.vy = 0;
        this.landKick = -Math.max(0.035, Math.min(0.17, impact * 0.014));
        this.smoothedFeetY = g;
        this.audio?.land?.();
      } else {
        this.feetY = nextY;
        this.smoothedFeetY = this.feetY;
      }
    }

    // 相机高度平滑、头部起伏与落地下沉
    if (this.grounded) {
      this.smoothedFeetY += (this.feetY - this.smoothedFeetY) * (1 - Math.exp(-18 * dt));
    }
    this.landKick *= Math.exp(-9 * dt);
    const speed = Math.hypot(this.velX, this.velZ);
    const moving = this.grounded && speed > 0.4 && strength > 0.05;
    const targetBob = moving ? (sprint ? 0.05 : 0.03) * Math.min(1, 0.5 + speed / WALK_SPEED * 0.5) : 0;
    this.bobAmt += (targetBob - this.bobAmt) * (1 - Math.exp(-10 * dt));
    let camRoll = 0;
    if (moving) {
      const freq = sprint ? 12.6 : 9.4;
      this.bobPhase += dt * freq * Math.min(1.35, 0.6 + speed / WALK_SPEED * 0.4);
      const stepIndex = Math.floor(this.bobPhase / Math.PI);
      if (stepIndex !== this.lastStepIndex) {
        this.lastStepIndex = stepIndex;
        this.audio?.footstep?.(surfaceName(this.x, this.z), sprint);
      }
      this.bobY = Math.sin(this.bobPhase) * this.bobAmt;
      camRoll = Math.sin(this.bobPhase * 0.5) * 0.007 * (this.bobAmt / 0.03);
    } else {
      this.bobY += (0 - this.bobY) * (1 - Math.exp(-8 * dt));
    }

    // 奔跑时轻微拉伸视野
    const targetFov = FP_FOV + (sprint && speed > 2.6 ? 4.2 : 0);
    this.camFov += (targetFov - this.camFov) * (1 - Math.exp(-6 * dt));
    const cam = this.camera;
    if (Math.abs(cam.fov - this.camFov) > 0.015) {
      cam.fov = this.camFov;
      cam.updateProjectionMatrix();
    }
    cam.rotation.order = 'YXZ';
    const baseY = (this.grounded ? this.smoothedFeetY : this.feetY) + EYE_HEIGHT;
    cam.position.set(this.x, baseY + this.bobY + this.landKick, this.z);
    cam.rotation.set(this.pitch, this.yaw, camRoll, 'YXZ');
  }
}
