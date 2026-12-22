/** All DOM interface: title, HUD, timeline, journal, settings, photo mode and minimap. */
import './style.css';
import { persist, save } from '../core/store';
import type { DestinationMeta, PointOfInterest, PresetName, World } from '../core/types';
import type { Bus } from '../audio/engine';

export interface UiActions {
  start(): void;
  travel(id: string): void;
  returnToLab(): void;
  settingsChanged(what: 'volume' | 'preset' | 'other'): void;
  openPanel(name: 'journal' | 'settings' | 'photo'): void;
  closed(): void;
  capture(): void;
  photo(opts: { fov: number; roll: number; hour: number; filter: number }): void;
  setWeather(w: string): void;
  travelHour(h: number): void;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & Record<string, unknown> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
};

const STATUS_HELP = { evidence: 'Evidence', reconstruction: 'Reconstruction', speculative: 'Speculative' } as const;

export class Ui {
  private root = document.getElementById('ui')!;
  private era = el('div', { id: 'era', className: 'hud' });
  private map = el('canvas', { id: 'map', className: 'hud', width: 352, height: 352 });
  private promptEl = el('div', { id: 'prompt', className: 'hud', hidden: true, role: 'status' });
  private reticle = el('div', { id: 'reticle', className: 'hud' });
  private toastEl = el('div', { id: 'toast', className: 'hud', hidden: true, role: 'status' });
  private hints = el('div', { id: 'hints', className: 'hud' });
  private toolbar = el('div', { id: 'toolbar' });
  private caption = el('div', { id: 'warp-caption', hidden: true, role: 'status' });
  private title!: HTMLElement;
  private panel: HTMLElement | null = null;
  private photoBar: HTMLElement | null = null;
  private toastTimer = 0;
  panelName: string | null = null;

  constructor(private destinations: { meta: DestinationMeta }[], private act: UiActions) {
    const button = (id: string, label: string, fn: () => void) => el('button', { id, textContent: label, onclick: fn });
    this.toolbar.append(
      button('btn-journal', 'Journal (J)', () => act.openPanel('journal')),
      button('btn-photo', 'Photo (P)', () => act.openPanel('photo')),
      button('btn-settings', 'Settings (O)', () => act.openPanel('settings')),
      button('btn-return', 'Return to lab (R)', () => act.returnToLab()),
    );
    const enter = el('button', { id: 'enter', textContent: 'ENTER THE LABORATORY', onclick: () => act.start() });
    this.title = el('section', { id: 'title' },
      el('div', { className: 'kicker' }, 'DevFoundy presents'),
      el('h1', {}, 'Project Timemachine'),
      el('p', {}, 'Walk through nine moments in Earth’s history and one imagined future. Everything you find is labelled as evidence, reconstruction or speculation.'),
      enter,
      el('p', { textContent: 'WASD move · mouse look (click to capture, or drag) · E interact · sound on recommended' }),
    );
    this.root.append(this.era, this.map, this.reticle, this.promptEl, this.toastEl, this.hints, this.toolbar, this.caption, this.title);
    this.setHud(false);
  }

  hideTitle(): void { this.title.remove(); }

  setHud(on: boolean, inLab = true): void {
    for (const e of [this.era, this.map, this.reticle, this.hints, this.toolbar]) e.hidden = !on;
    if (!on) this.promptEl.hidden = true;
    (this.toolbar.querySelector('#btn-return') as HTMLElement).hidden = inLab;
    this.hints.textContent = 'WASD move · Shift run · mouse/arrows look · E interact · J journal · P photo · O settings' + (inLab ? ' · T timeline' : ' · R return');
  }

  setEra(kicker: string, title: string, meta: string): void {
    const html = [el('div', { className: 'kicker' }, kicker), el('h2', {}, title), el('div', { className: 'meta' }, meta)];
    this.era.replaceChildren(...html);
  }

  prompt(text: string | null): void {
    this.promptEl.hidden = !text;
    if (text && this.promptEl.dataset.t !== text) {
      this.promptEl.dataset.t = text;
      this.promptEl.replaceChildren(el('kbd', {}, 'E'), text);
    }
  }

  toast(message: string, ms = 4200): void {
    this.toastEl.textContent = message;
    this.toastEl.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => { this.toastEl.hidden = true; }, ms);
  }

  warpCaption(text: string | null): void {
    this.caption.hidden = !text;
    this.caption.textContent = text ?? '';
    if (text) { this.toastEl.hidden = true; this.close(); }
  }

  close(): void {
    this.panel?.remove();
    this.photoBar?.remove();
    this.panel = this.photoBar = null;
    this.panelName = null;
  }

  private open(name: string, kicker: string, title: string, narrow = false): HTMLElement {
    this.close();
    this.toastEl.hidden = true;
    const body = el('div', { className: 'body' });
    const shut = el('button', { textContent: 'Close (Esc)', className: 'close', onclick: () => this.act.closed() });
    this.panel = el('section', { className: `panel${narrow ? ' narrow' : ''}`, id: `panel-${name}`, role: 'dialog', ariaLabel: title },
      el('header', {}, el('div', {}, el('div', { className: 'kicker' }, kicker), el('h2', {}, title)), shut), body);
    this.panelName = name;
    this.root.append(this.panel);
    shut.focus();
    return body;
  }

  timeline(current: string | null): void {
    const body = this.open('timeline', 'Temporal navigation', 'Choose a destination');
    const list = this.destinations;
    let index = Math.max(0, list.findIndex((d) => d.meta.id === current));
    const rail = el('div', { className: 'rail', role: 'tablist' });
    const dial = el('input', { id: 'dial', type: 'range', min: '0', max: String(list.length - 1), step: '1', ariaLabel: 'Timeline dial: destination and year' });
    const info = el('div', { id: 'dest' });
    const show = (i: number) => {
      index = i;
      const m = list[i]!.meta;
      dial.value = String(i);
      dial.setAttribute('aria-valuetext', `${m.name}, ${m.yearLabel}`);
      rail.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-selected', String(k === i)));
      info.replaceChildren(
        el('div', { className: 'year' }, m.yearLabel), el('h3', {}, m.name), el('div', { className: 'kicker' }, m.region),
        el('p', {}, m.blurb), el('p', { className: 'framing' }, m.framing),
        el('button', { id: 'travel', className: 'primary', textContent: `Engage: ${m.yearLabel}`, onclick: () => this.act.travel(m.id) }),
      );
    };
    list.forEach((d, i) => rail.append(el('button', { role: 'tab', textContent: d.meta.yearLabel.replace(' million', 'M'), title: d.meta.name, className: save.visited.includes(d.meta.id) ? 'visited' : '', onclick: () => show(i) })));
    dial.oninput = () => show(+dial.value);
    body.append(rail, dial, info);
    show(index);
  }

  poiCard(p: PointOfInterest): void {
    const body = this.open('poi', 'Discovery', p.title, true);
    body.append(this.entry(p, false));
  }

  private entry(p: { title: string; status: 'evidence' | 'reconstruction' | 'speculative'; body: string; note?: string; sources: { title: string; url?: string }[] }, heading: boolean): HTMLElement {
    const box = el('div', { className: 'entry' }, el('span', { className: `tag ${p.status}` }, STATUS_HELP[p.status]));
    if (heading) box.append(el('h3', {}, p.title));
    box.append(el('p', {}, p.body));
    if (p.note) box.append(el('p', { className: 'note' }, p.note));
    if (p.sources.length) {
      const s = el('div', { className: 'sources' }, 'Sources: ');
      p.sources.forEach((src, i) => {
        if (i) s.append(' · ');
        s.append(src.url ? el('a', { href: src.url, target: '_blank', rel: 'noopener noreferrer' }, src.title) : src.title);
      });
      box.append(s);
    }
    return box;
  }

  journal(totals: { sites: number; knowledge: number }): void {
    const sites = save.journal.filter((e) => e.kind === 'site').length;
    const body = this.open('journal', `${sites} sites · ${save.journal.length - sites} knowledge shards`, 'Historical journal');
    if (totals.sites) body.append(el('p', { className: 'note' }, `This destination holds ${totals.sites} sites and ${totals.knowledge} shards.`));
    const tabs = el('div', { className: 'tabs' }), list = el('div');
    const groups = ['all', ...new Set(save.journal.map((e) => e.dest))];
    const show = (g: string) => {
      tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.g === g)));
      const entries = save.journal.filter((e) => g === 'all' || e.dest === g);
      list.replaceChildren(...(entries.length ? entries.map((e) => this.entry(e, true)) : [el('p', {}, 'Nothing recorded yet. Travel somewhere and look for the glowing markers.')]));
    };
    for (const g of groups) {
      const b = el('button', { textContent: this.destinations.find((d) => d.meta.id === g)?.meta.name ?? 'All', onclick: () => show(g) });
      b.dataset.g = g;
      tabs.append(b);
    }
    body.append(tabs, list);
    show('all');
  }

  settings(world: World | null, weather: string, hour: number): void {
    const body = this.open('settings', 'Configuration', 'Settings', true);
    const row = (label: string, control: HTMLElement, value?: HTMLElement) => {
      control.ariaLabel = label;
      body.append(el('label', { className: 'row' }, el('span', {}, label), control, ...(value ? [value] : [])));
    };
    const range = (id: string, label: string, min: number, max: number, step: number, value: number, fmt: (v: number) => string, set: (v: number) => void) => {
      const out = el('output', {}, fmt(value));
      const input = el('input', { id, type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
      input.oninput = () => { set(+input.value); out.textContent = fmt(+input.value); persist(); };
      row(label, input, out);
    };
    const select = (id: string, label: string, options: string[], value: string, set: (v: string) => void) => {
      const s = el('select', { id }, ...options.map((o) => el('option', { value: o, textContent: o[0]!.toUpperCase() + o.slice(1) })));
      s.value = value;
      s.onchange = () => set(s.value);
      row(label, s);
    };
    const set = save.settings;
    select('preset', 'Graphics', ['low', 'medium', 'high', 'ultra'], set.preset, (v) => { set.preset = v as PresetName; persist(); this.act.settingsChanged('preset'); });
    for (const bus of ['master', 'ambience', 'effects', 'footsteps', 'cinematic'] as Bus[]) {
      range(`vol-${bus}`, `${bus[0]!.toUpperCase()}${bus.slice(1)} volume`, 0, 1, 0.05, set.volumes[bus], (v) => `${Math.round(v * 100)}%`, (v) => { set.volumes[bus] = v; this.act.settingsChanged('volume'); });
    }
    range('sensitivity', 'Look speed', 0.3, 2.5, 0.1, set.sensitivity, (v) => `${v.toFixed(1)}×`, (v) => { set.sensitivity = v; });
    range('daylength', 'Day length', 60, 1800, 60, set.dayLength, (v) => `${v / 60} min`, (v) => { set.dayLength = v; });
    if (world && world.skyKeys.length > 1) {
      range('hour', 'Time of day', 0, 23.75, 0.25, hour, (v) => `${String(Math.floor(v)).padStart(2, '0')}:${String((v % 1) * 60).padStart(2, '0')}`, (v) => this.act.travelHour(v));
      select('weather', 'Weather', world.weather, weather, (v) => this.act.setWeather(v));
    }
    const calm = el('input', { id: 'calm', type: 'checkbox', checked: set.reducedMotion });
    calm.onchange = () => { set.reducedMotion = calm.checked; persist(); };
    row('Reduced motion', calm);
  }

  photoMode(hour: number, canSetHour: boolean): void {
    this.close();
    this.panelName = 'photo';
    this.setHud(false);
    const state = { fov: 60, roll: 0, hour, filter: 0 };
    const slider = (label: string, key: 'fov' | 'roll' | 'hour', min: number, max: number, step: number) => {
      const i = el('input', { id: `photo-${key}`, type: 'range', min: String(min), max: String(max), step: String(step), value: String(state[key]) });
      i.oninput = () => { state[key] = +i.value; this.act.photo(state); };
      return el('label', {}, `${label} `, i);
    };
    const filter = el('select', { id: 'photo-filter', ariaLabel: 'Filter' }, ...['Natural', 'Sepia', 'Noir', 'Cool'].map((n, i) => el('option', { value: String(i), textContent: n })));
    filter.onchange = () => { state.filter = +filter.value; this.act.photo(state); };
    this.photoBar = el('div', { id: 'photo', role: 'toolbar', ariaLabel: 'Photo mode' },
      slider('FOV', 'fov', 20, 100, 1), slider('Tilt', 'roll', -0.5, 0.5, 0.01), ...(canSetHour ? [slider('Hour', 'hour', 0, 23.75, 0.25)] : []), filter,
      el('button', { id: 'shoot', className: 'primary', textContent: 'Save PNG', onclick: () => this.act.capture() }),
      el('button', { textContent: 'Done (Esc)', onclick: () => this.act.closed() }),
    );
    this.root.append(this.photoBar);
    this.act.photo(state);
  }

  drawMap(world: World, x: number, z: number, yaw: number, found: Set<string>): void {
    if (this.map.hidden) return;
    const g = this.map.getContext('2d')!;
    const S = 352, scale = S / 90;
    const px = (wx: number) => S / 2 + (wx - x) * scale, pz = (wz: number) => S / 2 + (wz - z) * scale;
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); g.clip();
    for (const s of world.minimap) {
      g.fillStyle = g.strokeStyle = s.color;
      if (s.type === 'rect') g.fillRect(px(s.x - s.w! / 2), pz(s.z - s.h! / 2), s.w! * scale, s.h! * scale);
      else if (s.type === 'circle') { g.beginPath(); g.arc(px(s.x), pz(s.z), s.r! * scale, 0, Math.PI * 2); g.fill(); }
      else { g.lineWidth = (s.w ?? 1) * scale; g.beginPath(); g.moveTo(px(s.x), pz(s.z)); g.lineTo(px(s.x2!), pz(s.z2!)); g.stroke(); }
    }
    g.fillStyle = 'rgba(200,215,235,.35)';
    for (const c of world.colliders) {
      if (c.kind === 'circle') { g.beginPath(); g.arc(px(c.x), pz(c.z), c.r * scale, 0, Math.PI * 2); g.fill(); }
      else { g.save(); g.translate(px(c.x), pz(c.z)); g.rotate(-(c.rot ?? 0)); g.fillRect(-c.hx * scale, -c.hz * scale, c.hx * 2 * scale, c.hz * 2 * scale); g.restore(); }
    }
    const dot = (wx: number, wz: number, color: string, r: number, fill = true) => {
      let dx = px(wx) - S / 2, dz = pz(wz) - S / 2;
      const d = Math.hypot(dx, dz), max = S / 2 - 10;
      if (d > max) { dx *= max / d; dz *= max / d; }
      g.beginPath(); g.arc(S / 2 + dx, S / 2 + dz, r, 0, Math.PI * 2);
      g.lineWidth = 3; g.strokeStyle = g.fillStyle = color;
      if (fill) g.fill(); else g.stroke();
    };
    for (const p of world.pois) dot(p.position[0], p.position[2], '#ffc766', 8, !found.has(p.id));
    for (const c of world.collectibles) if (!found.has(c.id)) dot(c.position[0], c.position[2], '#c9a2ff', 6);
    dot(world.portal[0], world.portal[2], '#7ff0ff', 11, false);
    g.translate(S / 2, S / 2);
    g.rotate(-yaw);
    g.fillStyle = '#fff';
    g.beginPath(); g.moveTo(0, -18); g.lineTo(11, 12); g.lineTo(0, 5); g.lineTo(-11, 12); g.fill();
    g.restore();
    g.fillStyle = '#e0ad5a'; g.font = '700 22px ui-monospace, monospace'; g.fillText('N', S / 2 - 7, 26);
  }

  fatal(message: string): void {
    this.root.replaceChildren(el('div', { id: 'error', role: 'alert' }, el('h2', {}, 'The time machine cannot start'), el('p', {}, message)));
  }
}
