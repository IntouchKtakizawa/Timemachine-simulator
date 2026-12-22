/** Destination metadata. A destination appears in the timeline only when its module exists. */
import type { BuildContext, DestinationMeta, World } from '../core/types';

type Module = { build: (ctx: BuildContext) => World };
const modules = import.meta.glob<Module>('./*/index.ts');

const METAS: DestinationMeta[] = [
  { id: 'prehistoric', name: 'Prehistoric Earth', year: -66_000_000, yearLabel: '66 million BCE', region: 'Hell Creek, Laramidia', blurb: 'A river floodplain in the last days of the Cretaceous.', framing: 'Reconstruction from fossil evidence. Colours, calls and behaviour are informed guesses.' },
  { id: 'egypt', name: 'Ancient Egypt', year: -2500, yearLabel: '2500 BCE', region: 'Giza plateau, Old Kingdom', blurb: 'Pyramids still gleaming in white casing above the Nile harbour.', framing: 'Monuments are archaeologically attested; daily-life scenes and layout are reconstructed and compressed.' },
  { id: 'athens', name: 'Ancient Athens', year: -450, yearLabel: '450 BCE', region: 'Agora and Acropolis', blurb: 'A city rebuilding after the Persian sack, before the Parthenon.', framing: 'Based on excavation and ancient writers; building appearance is reconstructed.' },
  { id: 'rome', name: 'Imperial Rome', year: 100, yearLabel: '100 CE', region: 'Forum and Colosseum valley', blurb: 'The capital under Trajan, twenty years after the amphitheatre opened.', framing: 'Surviving monuments are evidence; paint, crowds and street layout are reconstructed.' },
  { id: 'medieval', name: 'Medieval Europe', year: 1200, yearLabel: '1200 CE', region: 'A market town in northern Europe', blurb: 'Timber, thatch, a stone keep and a church still under construction.', framing: 'A composite town: typical of the period, not a real place.' },
  { id: 'japan', name: 'Feudal Japan', year: 1600, yearLabel: '1600 CE', region: 'A castle town on the eve of Sekigahara', blurb: 'Timber streets, a shrine gate and a lord’s keep.', framing: 'A composite castle town: period-typical architecture, not a real place.' },
  { id: 'london', name: 'Industrial London', year: 1850, yearLabel: '1850 CE', region: 'Thames-side streets', blurb: 'Gaslight, coal smoke and the noise of steam.', framing: 'Composite streetscape using documented technology and institutions; landmarks are positioned for play.' },
  { id: 'newyork', name: 'New York', year: 1920, yearLabel: '1920 CE', region: 'Lower Manhattan', blurb: 'Elevated trains, Model Ts and terracotta towers.', framing: 'Composite block with documented details; not a survey-accurate map.' },
  { id: 'tokyo', name: 'Tokyo', year: 2026, yearLabel: '2026 CE', region: 'A neighbourhood near a rail line', blurb: 'Neon, vending machines and a quiet shrine between towers.', framing: 'A fictional composite neighbourhood representing present-day Tokyo; all signs and brands are invented.' },
  { id: 'future', name: 'Future Earth', year: 2200, yearLabel: '2200 CE', region: 'A coastal city that adapted', blurb: 'One possible future of sea walls, sky gardens and clean power.', framing: 'FICTION. A speculative scenario, not a forecast.', fictional: true },
];

export const DESTINATIONS = METAS.filter((m) => `./${m.id}/index.ts` in modules).map((meta) => ({
  meta,
  load: async () => (await modules[`./${meta.id}/index.ts`]!()).build,
}));
