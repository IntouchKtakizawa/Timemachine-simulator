/** Keeps NPC walking loops out of solid things: blocked legs get a grid-path detour. */
import { push } from '../core/player';
import type { Collider } from '../core/types';

type Point = [number, number];
const STEP = 0.5;
const free = (colliders: Collider[], x: number, z: number) => colliders.every((c) => !push(c, x, z));

function clear(colliders: Collider[], [ax, az]: Point, [bx, bz]: Point): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.15));
  for (let i = 0; i <= n; i++) if (!free(colliders, ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false;
  return true;
}

/** Closest open spot to a waypoint, searched in widening rings. */
function open(colliders: Collider[], [x, z]: Point): Point {
  if (free(colliders, x, z)) return [x, z];
  for (let r = 0.25; r < 12; r += 0.25) for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) {
    const p: Point = [x + Math.cos(a) * r, z + Math.sin(a) * r];
    if (free(colliders, ...p)) return p;
  }
  return [x, z];
}

/** A* between two open points, then straightened. Returns the intermediate waypoints only. */
function detour(colliders: Collider[], from: Point, to: Point): Point[] {
  const at = (i: number, j: number): Point => [from[0] + i * STEP, from[1] + j * STEP];
  const goal = [(to[0] - from[0]) / STEP, (to[1] - from[1]) / STEP] as const;
  interface Node { i: number; j: number; g: number; f: number; prev: Node | null }
  const heap: Node[] = [{ i: 0, j: 0, g: 0, f: Math.hypot(...goal), prev: null }];
  const best = new Map<string, number>([['0,0', 0]]);
  const take = (): Node => {
    const top = heap[0]!, last = heap.pop()!;
    if (heap.length) {
      let k = 0;
      for (;;) {
        let c = k * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1]!.f < heap[c]!.f) c++;
        if (heap[c]!.f >= last.f) break;
        heap[k] = heap[c]!;
        k = c;
      }
      heap[k] = last;
    }
    return top;
  };
  const put = (n: Node) => {
    let k = heap.push(n) - 1;
    while (k > 0 && heap[(k - 1) >> 1]!.f > n.f) { heap[k] = heap[(k - 1) >> 1]!; k = (k - 1) >> 1; }
    heap[k] = n;
  };
  for (let tries = 0; heap.length && tries < 40_000; tries++) {
    const n = take();
    if (Math.hypot(n.i - goal[0], n.j - goal[1]) < 1.5 && clear(colliders, at(n.i, n.j), to)) {
      const raw: Point[] = [to];
      for (let p: Node | null = n; p; p = p.prev) raw.unshift(at(p.i, p.j));
      const out: Point[] = [];
      for (let a = 0; a < raw.length - 1;) { // string pulling
        let b = raw.length - 1;
        while (b > a + 1 && !clear(colliders, raw[a]!, raw[b]!)) b--;
        if (b < raw.length - 1) out.push(raw[b]!);
        a = b;
      }
      return out;
    }
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue;
      const i = n.i + di, j = n.j + dj, g = n.g + Math.hypot(di, dj), key = `${i},${j}`;
      if (g >= (best.get(key) ?? Infinity) || !clear(colliders, at(n.i, n.j), at(i, j))) continue;
      best.set(key, g);
      put({ i, j, g, f: g + Math.hypot(i - goal[0], j - goal[1]), prev: n });
    }
  }
  return []; // walled in: the leg is left as authored and the route test reports it
}

/** Rewrites each loop in place, so walkers already holding the array follow the new one. */
export function clearRoutes(routes: Point[][], colliders: Collider[]): void {
  const done = new Set<Point[]>();
  for (const path of routes) {
    if (done.has(path)) continue;
    done.add(path);
    const points = path.map((p) => open(colliders, p));
    const out: Point[] = [];
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length]!;
      out.push(a);
      if (!clear(colliders, a, b)) out.push(...detour(colliders, a, b));
    });
    path.splice(0, path.length, ...out);
  }
}
