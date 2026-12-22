/** First-person controller: WASD, pointer lock with drag-to-look fallback, collision, footsteps. */
import * as THREE from 'three';
import { clamp } from '../kit/math';
import { save } from './store';
import type { Collider, Surface, World } from './types';

const EYE = 1.68, RADIUS = 0.35;

export class Player {
  readonly position = new THREE.Vector3();
  yaw = 0;
  pitch = 0;
  enabled = false;
  allowLock = true;
  moving = false;
  onStep: (s: Surface, running: boolean) => void = () => {};
  private keys = new Set<string>();
  private dragging = false;
  private stride = 0;
  private bob = 0;

  constructor(private canvas: HTMLCanvasElement) {
    addEventListener('keydown', (e) => { if (!(e.target instanceof HTMLInputElement)) this.keys.add(e.code); });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.dragging = false; });
    canvas.addEventListener('mousedown', () => {
      if (!this.enabled) return;
      this.dragging = true;
      if (this.allowLock) this.requestLock();
    });
    addEventListener('mouseup', () => { this.dragging = false; });
    addEventListener('mousemove', (e) => {
      if (!this.enabled || (document.pointerLockElement !== canvas && !this.dragging)) return;
      const k = 0.0022 * save.settings.sensitivity;
      this.yaw -= e.movementX * k;
      this.pitch = clamp(this.pitch - e.movementY * k, -1.45, 1.45);
    });
  }

  requestLock(): void {
    // Rejects in some contexts (headless, iframes); drag-to-look still works there.
    if (document.pointerLockElement !== this.canvas) Promise.resolve(this.canvas.requestPointerLock?.()).catch(() => {});
  }

  releaseLock(): void {
    this.keys.clear();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  teleport(x: number, z: number, yaw: number, world: World): void {
    this.position.set(x, world.groundHeight(x, z), z);
    this.yaw = yaw;
    this.pitch = 0;
  }

  update(dt: number, world: World, camera: THREE.PerspectiveCamera): void {
    const k = (c: string) => (this.enabled && this.keys.has(c) ? 1 : 0);
    let f = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown');
    let r = k('KeyD') - k('KeyA');
    if (this.enabled) {
      this.yaw += (k('ArrowLeft') - k('ArrowRight')) * dt * 1.8;
    }
    const running = !!(k('ShiftLeft') || k('ShiftRight'));
    const len = Math.hypot(f, r);
    this.moving = len > 0;
    if (len > 0) {
      f /= len; r /= len;
      const speed = (running ? 7.5 : 3.8) * dt;
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      const next = resolve(world, this.position.x + (-sin * f + cos * r) * speed, this.position.z + (-cos * f - sin * r) * speed);
      this.stride += Math.hypot(next.x - this.position.x, next.z - this.position.z);
      this.position.x = next.x;
      this.position.z = next.z;
      if (this.stride > (running ? 2.3 : 1.65)) {
        this.stride = 0;
        this.onStep(world.surfaceAt(next.x, next.z), running);
      }
    }
    const ground = world.groundHeight(this.position.x, this.position.z);
    this.position.y += (ground - this.position.y) * Math.min(1, dt * 14);
    this.bob += dt * (this.moving ? (running ? 13 : 9) : 0);
    const bob = save.settings.reducedMotion || !this.moving ? 0 : Math.sin(this.bob) * (running ? 0.06 : 0.035);
    camera.position.set(this.position.x, this.position.y + EYE + bob, this.position.z);
    camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}

/** Push a circle out of every collider and clamp to bounds. */
export function resolve(world: Pick<World, 'colliders' | 'bounds'>, x: number, z: number): { x: number; z: number } {
  for (let pass = 0; pass < 2; pass++) for (const c of world.colliders) {
    const p = push(c, x, z);
    if (p) ({ x, z } = p);
  }
  const b = world.bounds;
  return { x: clamp(x, b.minX, b.maxX), z: clamp(z, b.minZ, b.maxZ) };
}

export function push(c: Collider, x: number, z: number): { x: number; z: number } | null {
  if (c.kind === 'circle') {
    const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), min = c.r + RADIUS;
    if (d >= min) return null;
    const k = d > 1e-6 ? min / d : 0;
    return k ? { x: c.x + dx * k, z: c.z + dz * k } : { x: c.x + min, z: c.z };
  }
  const cos = Math.cos(c.rot ?? 0), sin = Math.sin(c.rot ?? 0);
  const dx = x - c.x, dz = z - c.z;
  let lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
  const ex = c.hx + RADIUS, ez = c.hz + RADIUS;
  if (Math.abs(lx) >= ex || Math.abs(lz) >= ez) return null;
  if (ex - Math.abs(lx) < ez - Math.abs(lz)) lx = Math.sign(lx || 1) * ex;
  else lz = Math.sign(lz || 1) * ez;
  return { x: c.x + lx * cos + lz * sin, z: c.z - lx * sin + lz * cos };
}
