/** Canvas-painted textures for the Tokyo street. Every name and brand here is invented. */
import * as THREE from 'three';

type Rand = () => number;
type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export const FONT = '"Hiragino Kaku Gothic ProN", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", sans-serif';

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

export function texture(c: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.userData.owned = true;
  return t;
}

/** A UV rectangle inside the atlas: [u0, v0, u1, v1]. */
export type Cell = [number, number, number, number];

/** Shelf-packed atlas so every sign shares one texture and one draw call. */
export class Atlas {
  private readonly c: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private x = 0;
  private y = 0;
  private row = 0;
  constructor(private readonly size = 2048, private readonly tall = 3072) {
    [this.c, this.g] = canvas(size, tall);
    this.g.fillStyle = '#111';
    this.g.fillRect(0, 0, size, tall);
  }

  cell(w: number, h: number, draw: Draw): Cell {
    if (this.x + w > this.size) { this.x = 0; this.y += this.row + 4; this.row = 0; }
    if (this.y + h > this.tall) throw new Error('Sign atlas is full');
    const { g, size, tall } = this;
    g.save();
    g.translate(this.x, this.y);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    draw(g, w, h);
    g.restore();
    const out: Cell = [(this.x + 1) / size, 1 - (this.y + h - 1) / tall, (this.x + w - 1) / size, 1 - (this.y + 1) / tall];
    this.x += w + 4;
    this.row = Math.max(this.row, h);
    return out;
  }

  texture(): THREE.CanvasTexture { return texture(this.c); }
}

export function plate(g: CanvasRenderingContext2D, w: number, h: number, bg: string, edge: string): void {
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = edge;
  g.lineWidth = 8;
  g.strokeRect(10, 10, w - 20, h - 20);
}

function glowText(g: CanvasRenderingContext2D, s: string, x: number, y: number, color: string, max?: number): void {
  g.shadowColor = color;
  g.shadowBlur = 16;
  g.fillStyle = color;
  g.fillText(s, x, y, max);
  g.shadowBlur = 0;
  g.globalAlpha = 0.55;
  g.fillStyle = '#ffffff';
  g.fillText(s, x, y, max);
  g.globalAlpha = 1;
}

/** Vertical blade sign: characters stacked top to bottom. */
export const vertical = (text: string, sub: string, bg: string, fg: string, edge = fg): Draw => (g, w, h) => {
  plate(g, w, h, bg, edge);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const chars = [...text];
  const top = 34, room = h - 110, step = room / chars.length;
  const size = Math.min(w * 0.66, step * 0.92);
  g.font = `900 ${size}px ${FONT}`;
  chars.forEach((ch, i) => {
    g.save();
    g.translate(w / 2, top + step * (i + 0.5));
    if (ch === 'ー') g.rotate(Math.PI / 2);
    glowText(g, ch, 0, 0, fg);
    g.restore();
  });
  g.font = `700 24px ${FONT}`;
  glowText(g, sub, w / 2, h - 42, fg, w - 34);
};

export const horizontal = (text: string, sub: string, bg: string, fg: string, edge = bg): Draw => (g, w, h) => {
  plate(g, w, h, bg, edge);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 ${h * (sub ? 0.46 : 0.6)}px ${FONT}`;
  glowText(g, text, w / 2, sub ? h * 0.42 : h * 0.53, fg, w - 50);
  if (sub) {
    g.font = `600 ${h * 0.17}px ${FONT}`;
    glowText(g, sub, w / 2, h * 0.78, fg, w - 50);
  }
};

const DRINKS = ['#e8483c', '#f4a92c', '#3f9d58', '#2f78d0', '#f2f2ee', '#7a4a2e', '#d94f8a', '#35b8c4', '#c9d63a'];

export const vendingFront = (body: string, name: string, r: Rand): Draw => (g, w, h) => {
  g.fillStyle = body;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff';
  g.font = `900 34px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name, w / 2, 30, w - 20);
  const lit = g.createLinearGradient(0, 56, 0, h * 0.68);
  lit.addColorStop(0, '#cbd9e2');
  lit.addColorStop(1, '#8fa8ba');
  g.fillStyle = lit;
  g.fillRect(14, 56, w - 28, h * 0.62);
  const cols = 6, cw = (w - 40) / cols;
  for (let row = 0; row < 3; row++) {
    const y = 70 + row * (h * 0.2);
    for (let i = 0; i < cols; i++) {
      const x = 20 + i * cw + 4, bw = cw - 8;
      const colour = DRINKS[Math.floor(r() * DRINKS.length)]!;
      const can = r() < 0.4;
      const bh = can ? h * 0.09 : h * 0.125, by = y + h * 0.125 - bh;
      g.fillStyle = colour;
      g.beginPath();
      g.roundRect(x, by + (can ? 0 : 14), bw, bh - (can ? 0 : 14), 6);
      g.fill();
      if (!can) { g.fillRect(x + bw * 0.3, by, bw * 0.4, 18); }
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.fillRect(x, by + bh * 0.45, bw, bh * 0.22);
      // price tag: blue for cold, red for hot
      g.fillStyle = row === 2 && i > 2 ? '#d93a2b' : '#1d6fc4';
      g.fillRect(x, y + h * 0.135, bw, 18);
      g.fillStyle = '#fff';
      g.font = `700 14px ${FONT}`;
      g.fillText(`${100 + Math.floor(r() * 8) * 10}`, x + bw / 2, y + h * 0.135 + 10);
    }
  }
  g.fillStyle = '#10151b';
  g.fillRect(w * 0.12, h * 0.84, w * 0.76, h * 0.1);
  g.fillStyle = '#9aa4ad';
  g.fillRect(w * 0.66, h * 0.73, w * 0.2, h * 0.07);
  g.fillStyle = '#ffffff';
  g.font = `600 18px ${FONT}`;
  g.fillText('つめた〜い  あったか〜い', w * 0.36, h * 0.765, w * 0.55);
};

/** Shop interior seen through glass: warm shelves, counter, silhouettes. */
export const shopWindow = (hue: number, r: Rand): Draw => (g, w, h) => {
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, `hsl(${hue},55%,62%)`);
  bg.addColorStop(1, `hsl(${hue},45%,22%)`);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 3; i++) {
    g.fillStyle = 'rgba(255,250,230,0.85)';
    g.fillRect(30 + i * (w / 3), 14, w / 3 - 60, 8);
  }
  for (let row = 0; row < 3; row++) {
    const y = h * (0.34 + row * 0.19);
    g.fillStyle = '#2b1f16';
    g.fillRect(0, y, w, 7);
    for (let x = 8; x < w - 14; x += 10 + r() * 16) {
      g.fillStyle = `hsl(${hue + (r() - 0.5) * 90},${40 + r() * 40}%,${35 + r() * 45}%)`;
      const bh = 14 + r() * 30;
      g.fillRect(x, y - bh, 8 + r() * 10, bh);
    }
  }
  g.fillStyle = 'rgba(20,14,12,0.55)';
  const px = w * (0.2 + r() * 0.6);
  g.beginPath();
  g.arc(px, h * 0.52, 20, 0, 7);
  g.fill();
  g.beginPath();
  g.roundRect(px - 30, h * 0.6, 60, h * 0.4, 24);
  g.fill();
  g.fillStyle = 'rgba(30,22,20,0.9)';
  g.fillRect(0, 0, 10, h);
  g.fillRect(w - 10, 0, 10, h);
  g.fillRect(w / 2 - 5, 0, 10, h);
  g.fillRect(0, h - 26, w, 26);
};

export type FacadeStyle = 'tile' | 'office' | 'brick' | 'glass';
export const FACADE_W = 18, FACADE_H = 19.2;

/** A 6 × 6 window tile (18 m × 19.2 m): colour map plus matching lit-window emissive map. */
export function facade(style: FacadeStyle, size: number, r: Rand): { map: THREE.CanvasTexture; glow: THREE.CanvasTexture } {
  const S = size >= 1024 ? 1024 : 512, N = 6, cell = S / N;
  const [c, g] = canvas(S, S);
  const [e, l] = canvas(S, S);
  l.fillStyle = '#000';
  l.fillRect(0, 0, S, S);
  const wall = { tile: '#b9aa95', office: '#8d9095', brick: '#7c5a4c', glass: '#22303f' }[style];
  g.fillStyle = wall;
  g.fillRect(0, 0, S, S);
  // grime and tile joints
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.05)';
    g.fillRect(r() * S, r() * S, 2 + r() * 8, 2 + r() * 3);
  }
  if (style === 'tile' || style === 'brick') {
    g.strokeStyle = 'rgba(0,0,0,0.14)';
    g.lineWidth = 1;
    for (let y = 0; y < S; y += cell / 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
  }
  const lights = ['#ffc47a', '#ffd9a0', '#ffe9c8', '#e8f2ff', '#cfe4ff', '#ffb060'];
  const win = { tile: [0.14, 0.2, 0.72, 0.62], office: [0.03, 0.24, 0.94, 0.52], brick: [0.22, 0.2, 0.56, 0.6], glass: [0.05, 0.07, 0.9, 0.86] }[style] as [number, number, number, number];
  for (let f = 0; f < N; f++) {
    let floorLit = r();
    for (let i = 0; i < N; i++) {
      if (style !== 'office' || i % 3 === 0) floorLit = r();
      const x = i * cell + win[0] * cell, y = f * cell + win[1] * cell, w = win[2] * cell, h = win[3] * cell;
      const sky = g.createLinearGradient(x, y, x + w, y + h);
      sky.addColorStop(0, '#5d7388');
      sky.addColorStop(0.5, '#2a3848');
      sky.addColorStop(1, '#47586a');
      g.fillStyle = sky;
      g.fillRect(x, y, w, h);
      g.strokeStyle = style === 'glass' ? '#141c26' : '#e2ddd2';
      g.lineWidth = cell * 0.025;
      g.strokeRect(x, y, w, h);
      g.beginPath();
      g.moveTo(x + w / 2, y);
      g.lineTo(x + w / 2, y + h);
      g.stroke();
      if (floorLit < (style === 'glass' ? 0.42 : 0.55)) {
        const col = lights[Math.floor(r() * (style === 'office' ? 5 : lights.length))]!;
        l.globalAlpha = 0.45 + r() * 0.55;
        const grad = l.createLinearGradient(0, y, 0, y + h);
        grad.addColorStop(0, col);
        grad.addColorStop(1, style === 'office' ? '#56616b' : '#8a5a30');
        l.fillStyle = grad;
        l.fillRect(x + 2, y + 2, w - 4, h - 4);
        l.globalAlpha = 1;
        // curtains, blinds and people
        const k = r();
        if (k < 0.3) { l.fillStyle = 'rgba(60,25,10,0.55)'; l.fillRect(x + 2, y + 2, w * (0.15 + r() * 0.3), h - 4); }
        else if (k < 0.55) { l.fillStyle = 'rgba(0,0,0,0.4)'; for (let q = y; q < y + h * (0.3 + r() * 0.5); q += 7) l.fillRect(x + 2, q, w - 4, 3); }
        else if (k < 0.63) { l.fillStyle = '#20130c'; l.beginPath(); l.arc(x + w * 0.65, y + h * 0.55, w * 0.09, 0, 7); l.fill(); l.fillRect(x + w * 0.52, y + h * 0.65, w * 0.26, h * 0.35); }
        l.fillStyle = 'rgba(0,0,0,0.7)';
        l.fillRect(x + w / 2 - 2, y, 4, h);
      }
    }
    if (style === 'tile') {
      g.fillStyle = 'rgba(70,62,52,0.9)';
      g.fillRect(0, f * cell + cell * 0.86, S, cell * 0.1);
    }
  }
  return { map: texture(c, true), glow: texture(e, true) };
}

/** Speckled asphalt (tiles every 6 m) or paving slabs (every 2.4 m). */
export function paving(kind: 'asphalt' | 'slabs', r: Rand): THREE.CanvasTexture {
  const [c, g] = canvas(512, 512);
  g.fillStyle = kind === 'asphalt' ? '#44474c' : '#8b8883';
  g.fillRect(0, 0, 512, 512);
  if (kind === 'slabs') {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
      const v = 118 + Math.floor(r() * 36);
      g.fillStyle = `rgb(${v},${v - 3},${v - 8})`;
      g.fillRect(x * 128 + (y % 2) * 64 + 2, y * 64 + 2, 124, 60);
      if (x === 3 && y % 2) g.fillRect(-62, y * 64 + 2, 124, 60);
    }
  }
  for (let i = 0; i < 9000; i++) {
    const v = Math.floor(r() * 150);
    g.fillStyle = `rgba(${v},${v},${v + 8},0.35)`;
    g.fillRect(r() * 512, r() * 512, 1 + r() * 2.5, 1 + r() * 2.5);
  }
  return texture(c, true);
}

/** Soft radial sprite used for light pools and halos. */
export function radial(): THREE.CanvasTexture {
  const [c, g] = canvas(128, 128);
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 63);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return texture(c);
}
