import type { MapId, Point } from './protocol.js';
import { CINEMA_SEATS, PORTALS } from './cinema.js';
import { isTocaMap, TOCA } from './toca.js';

// Every public place in the brejo. Burrows (`toca:<owner>`) are private and share one layout.
export const ROOM_IDS = ['plaza', 'cinema', 'dojo', 'lagoa', 'floresta', 'cafe', 'caverna', 'jardim', 'biblioteca', 'palco'] as const;
export type RoomId = (typeof ROOM_IDS)[number];

export const inEllipse = (p: Point, x: number, y: number, rx: number, ry: number) => ((p.x - x) / rx) ** 2 + ((p.y - y) / ry) ** 2 <= 1;
const inBox = (p: Point, x: number, y: number, halfWidth: number, halfHeight: number) => Math.abs(p.x - x) < halfWidth && Math.abs(p.y - y) < halfHeight;

export type Portal = { point: Point; arrival: Point; destination: MapId; label: string };
/** `facing` points a seated frog toward its table; theater seats show the frog from behind. */
export type Seat = { id: string; x: number; y: number; access: Point; facing: 1 | -1; theater?: boolean };

// --- Dojo do Brejo: four card tables with a cushion on each side. ---
export const DOJO = {
  wallBottom: 200,
  tables: [{ x: 330, y: 380 }, { x: 870, y: 380 }, { x: 330, y: 620 }, { x: 870, y: 620 }],
  lanterns: [{ x: 120, y: 270 }, { x: 1080, y: 270 }, { x: 120, y: 700 }, { x: 1080, y: 700 }],
  seatOffset: 112,
} as const;
export const DOJO_SEATS: Seat[] = DOJO.tables.flatMap((t, i) => ([
  { id: `dojo-${i + 1}a`, x: t.x - DOJO.seatOffset, y: t.y + 10, access: { x: t.x - DOJO.seatOffset, y: t.y + 10 }, facing: 1 },
  { id: `dojo-${i + 1}b`, x: t.x + DOJO.seatOffset, y: t.y + 10, access: { x: t.x + DOJO.seatOffset, y: t.y + 10 }, facing: -1 },
] satisfies Seat[]));
/** The two seats of a dojo table, or undefined for other seats. */
export const dojoTableOf = (seatId: string): [string, string] | undefined => {
  const match = /^dojo-(\d)[ab]$/.exec(seatId);
  return match ? [`dojo-${match[1]}a`, `dojo-${match[1]}b`] : undefined;
};
const dojoWalkable = (p: Point) => p.y > DOJO.wallBottom
  && !DOJO.tables.some(t => inBox(p, t.x, t.y, 72, 30))
  && !DOJO.lanterns.some(l => Math.hypot(p.x - l.x, p.y - l.y) < 18);

// --- Lagoa Grande: a beach around a big lake with a second fishing pier. ---
export const LAGOA = {
  water: { x: 600, y: 240, rx: 560, ry: 175 },
  rocks: [{ x: 230, y: 560, rx: 34, ry: 22 }, { x: 960, y: 640, rx: 30, ry: 20 }],
  palms: [{ x: 120, y: 470, scale: 1 }, { x: 1080, y: 480, scale: 1.05 }, { x: 1110, y: 720, scale: 0.9 }, { x: 330, y: 730, scale: 0.9 }],
  pier: { x: 600, y: 432, interaction: { x: 600, y: 470 } },
} as const;
const lagoaWalkable = (p: Point) => !inEllipse(p, LAGOA.water.x, LAGOA.water.y, LAGOA.water.rx + 20, LAGOA.water.ry + 20)
  && !LAGOA.rocks.some(r => inEllipse(p, r.x, r.y, r.rx + 14, r.ry + 14))
  && !LAGOA.palms.some(t => inEllipse(p, t.x, t.y, 30 * t.scale, 20 * t.scale));

// --- Trilha da Floresta: dense woods with golden flies hidden along the trail. ---
export const FLORESTA = {
  trees: [
    { x: 110, y: 170, scale: 1.1 }, { x: 260, y: 150, scale: 0.95 }, { x: 420, y: 190, scale: 1.05 }, { x: 620, y: 150, scale: 1 },
    { x: 800, y: 180, scale: 1.1 }, { x: 980, y: 150, scale: 0.9 }, { x: 1120, y: 200, scale: 1 },
    { x: 200, y: 330, scale: 1 }, { x: 560, y: 330, scale: 0.9 }, { x: 930, y: 330, scale: 1.05 },
    { x: 90, y: 640, scale: 1.1 }, { x: 300, y: 600, scale: 0.95 }, { x: 520, y: 690, scale: 1.1 },
    { x: 760, y: 600, scale: 1 }, { x: 980, y: 700, scale: 0.9 }, { x: 1110, y: 620, scale: 1.05 },
  ],
  logs: [{ x: 700, y: 420 }, { x: 360, y: 470 }],
  mushrooms: [{ x: 160, y: 470 }, { x: 640, y: 560 }, { x: 860, y: 520 }, { x: 1040, y: 380 }],
} as const;
const florestaWalkable = (p: Point) => !FLORESTA.trees.some(t => inEllipse(p, t.x, t.y, 36 * t.scale, 25 * t.scale))
  && !FLORESTA.logs.some(l => inBox(p, l.x, l.y, 62, 18));

// --- Café do Brejo: round tables with two chairs, a counter on the right. ---
export const CAFE = {
  wallBottom: 150,
  counter: { left: 990, right: 1170, top: 150, bottom: 520 },
  tables: [{ x: 300, y: 380 }, { x: 720, y: 380 }, { x: 300, y: 620 }, { x: 720, y: 620 }],
  plants: [{ x: 70, y: 200 }, { x: 70, y: 740 }, { x: 1120, y: 740 }],
  seatOffset: 82,
} as const;
export const CAFE_SEATS: Seat[] = CAFE.tables.flatMap((t, i) => ([
  { id: `cafe-${i + 1}a`, x: t.x - CAFE.seatOffset, y: t.y + 8, access: { x: t.x - CAFE.seatOffset, y: t.y + 8 }, facing: 1 },
  { id: `cafe-${i + 1}b`, x: t.x + CAFE.seatOffset, y: t.y + 8, access: { x: t.x + CAFE.seatOffset, y: t.y + 8 }, facing: -1 },
] satisfies Seat[]));
const cafeWalkable = (p: Point) => p.y > CAFE.wallBottom
  && !(p.x > CAFE.counter.left - 20 && p.y < CAFE.counter.bottom + 20)
  && !CAFE.tables.some(t => inEllipse(p, t.x, t.y, 52, 32))
  && !CAFE.plants.some(pl => Math.hypot(p.x - pl.x, p.y - pl.y) < 26);

// --- Caverna dos Cristais: always dim; crystals light up while a frog is close. ---
export const CAVERNA = {
  wallBottom: 170,
  crystals: [
    { id: 'c1', x: 250, y: 280, color: '#7fe3ff' }, { id: 'c2', x: 560, y: 240, color: '#c79bff' }, { id: 'c3', x: 890, y: 290, color: '#8dffc4' },
    { id: 'c4', x: 330, y: 600, color: '#ff9bd2' }, { id: 'c5', x: 720, y: 660, color: '#ffe17a' }, { id: 'c6', x: 1000, y: 610, color: '#7fb0ff' },
  ],
  stalagmites: [{ x: 440, y: 420, scale: 1 }, { x: 820, y: 450, scale: 1.1 }, { x: 170, y: 720, scale: 0.9 }, { x: 1090, y: 260, scale: 0.85 }],
  pool: { x: 600, y: 520, rx: 110, ry: 40 },
  /** How close a frog's feet must be to light a crystal, and how long it stays lit. */
  touch: 70, glowMs: 20_000,
} as const;
export type Crystal = (typeof CAVERNA.crystals)[number];
export const crystalNear = (p: Point): Crystal | undefined => CAVERNA.crystals.find(c => Math.hypot(p.x - c.x, p.y - c.y) <= CAVERNA.touch);
const cavernaWalkable = (p: Point) => p.y > CAVERNA.wallBottom
  && !CAVERNA.crystals.some(c => inEllipse(p, c.x, c.y, 30, 18))
  && !CAVERNA.stalagmites.some(s => inEllipse(p, s.x, s.y, 34 * s.scale, 20 * s.scale))
  && !inEllipse(p, CAVERNA.pool.x, CAVERNA.pool.y, CAVERNA.pool.rx + 16, CAVERNA.pool.ry + 14);

// --- Jardim de Flores: a fountain, flower beds frogs water together, and two benches. ---
export const JARDIM = {
  hedgeBottom: 150,
  fountain: { x: 620, y: 430, rx: 95, ry: 52 },
  lanterns: [{ x: 170, y: 250 }, { x: 1060, y: 250 }, { x: 440, y: 440 }, { x: 800, y: 440 }],
  benches: [{ x: 210, y: 530 }, { x: 1020, y: 400 }],
  /** Flower beds; frogs water a bed by standing at its `access` point, just below it. */
  beds: [
    { id: 'b1', x: 330, y: 240 }, { id: 'b2', x: 540, y: 220 }, { id: 'b3', x: 740, y: 220 }, { id: 'b4', x: 930, y: 250 },
    { id: 'b5', x: 380, y: 620 }, { id: 'b6', x: 560, y: 680 }, { id: 'b7', x: 760, y: 680 }, { id: 'b8', x: 940, y: 620 },
  ].map(b => ({ ...b, access: { x: b.x, y: b.y + 44 } })),
  seatOffset: 32,
} as const;
export const JARDIM_SEATS: Seat[] = JARDIM.benches.flatMap((b, i) => ([
  { id: `jardim-${i + 1}a`, x: b.x - JARDIM.seatOffset, y: b.y, access: { x: b.x - JARDIM.seatOffset, y: b.y }, facing: 1 },
  { id: `jardim-${i + 1}b`, x: b.x + JARDIM.seatOffset, y: b.y, access: { x: b.x + JARDIM.seatOffset, y: b.y }, facing: -1 },
] satisfies Seat[]));
const jardimWalkable = (p: Point) => p.y > JARDIM.hedgeBottom
  && !inEllipse(p, JARDIM.fountain.x, JARDIM.fountain.y, JARDIM.fountain.rx + 14, JARDIM.fountain.ry + 12)
  && !JARDIM.beds.some(b => inEllipse(p, b.x, b.y, 62, 26))
  && !JARDIM.lanterns.some(l => Math.hypot(p.x - l.x, p.y - l.y) < 14);

// --- Biblioteca do Brejo: shelves on the back wall, reading tables with lamps. ---
export const BIBLIOTECA = {
  wallBottom: 190,
  shelves: [190, 440, 760, 1010].map(x => ({ x, access: { x, y: 230 } })),
  tables: [{ x: 360, y: 450 }, { x: 840, y: 450 }, { x: 600, y: 640 }],
  seatOffset: 82,
} as const;
export const BIBLIOTECA_SEATS: Seat[] = BIBLIOTECA.tables.flatMap((t, i) => ([
  { id: `biblioteca-${i + 1}a`, x: t.x - BIBLIOTECA.seatOffset, y: t.y + 8, access: { x: t.x - BIBLIOTECA.seatOffset, y: t.y + 8 }, facing: 1 },
  { id: `biblioteca-${i + 1}b`, x: t.x + BIBLIOTECA.seatOffset, y: t.y + 8, access: { x: t.x + BIBLIOTECA.seatOffset, y: t.y + 8 }, facing: -1 },
] satisfies Seat[]));
const bibliotecaWalkable = (p: Point) => p.y > BIBLIOTECA.wallBottom
  && !BIBLIOTECA.tables.some(t => inBox(p, t.x, t.y, 60, 26));

// --- Palco do Brejo: a stage with spotlights and cushions for the audience. ---
export const PALCO = {
  wallBottom: 150,
  stage: { left: 330, right: 870, top: 165, bottom: 330 },
  spotlights: [{ x: 250, y: 360 }, { x: 950, y: 360 }],
  cushions: [
    { x: 420, y: 470 }, { x: 540, y: 470 }, { x: 660, y: 470 }, { x: 780, y: 470 },
    { x: 360, y: 580 }, { x: 480, y: 580 }, { x: 600, y: 580 }, { x: 720, y: 580 }, { x: 840, y: 580 },
  ],
} as const;
export const onStage = (p: Point) => p.x >= PALCO.stage.left && p.x <= PALCO.stage.right && p.y >= PALCO.stage.top && p.y <= PALCO.stage.bottom;
export const PALCO_SEATS: Seat[] = PALCO.cushions.map((c, i) => ({ id: `palco-${i + 1}`, x: c.x, y: c.y, access: { x: c.x, y: c.y }, facing: c.x < 600 ? 1 : -1 }));
const palcoWalkable = (p: Point) => p.y > PALCO.wallBottom
  && !PALCO.spotlights.some(s => Math.hypot(p.x - s.x, p.y - s.y) < 22);

/** Walkability for the rooms defined here; the plaza and cinema keep theirs in world.ts. */
export const ROOM_WALKABLE: Partial<Record<RoomId, (p: Point) => boolean>> = {
  dojo: dojoWalkable, lagoa: lagoaWalkable, floresta: florestaWalkable, cafe: cafeWalkable,
  caverna: cavernaWalkable, jardim: jardimWalkable, biblioteca: bibliotecaWalkable, palco: palcoWalkable,
};

// Plaza exits sit at the edges, on the paths. Each room has one way back. Arrivals in the newer
// rooms sit a little below the exit so the portal sign never hides the frog.
export const ROOM_PORTALS: Record<RoomId, Portal[]> = {
  plaza: [
    { ...PORTALS.plaza, label: 'Cinema' },
    { point: { x: 800, y: 105 }, arrival: { x: 600, y: 690 }, destination: 'dojo', label: 'Dojo' },
    { point: { x: 40, y: 455 }, arrival: { x: 1100, y: 455 }, destination: 'floresta', label: 'Floresta' },
    { point: { x: 1160, y: 560 }, arrival: { x: 110, y: 420 }, destination: 'lagoa', label: 'Lagoa' },
    { point: { x: 480, y: 762 }, arrival: { x: 600, y: 200 }, destination: 'cafe', label: 'Café' },
  ],
  cinema: [{ ...PORTALS.cinema, label: 'Praça' }],
  dojo: [{ point: { x: 600, y: 755 }, arrival: { x: 760, y: 150 }, destination: 'plaza', label: 'Praça' }],
  floresta: [
    { point: { x: 1160, y: 455 }, arrival: { x: 105, y: 455 }, destination: 'plaza', label: 'Praça' },
    { point: { x: 40, y: 455 }, arrival: { x: 1050, y: 510 }, destination: 'caverna', label: 'Caverna' },
  ],
  // Exits stay out of the bottom-left corner, which the chat panel covers.
  lagoa: [
    { point: { x: 40, y: 420 }, arrival: { x: 1100, y: 565 }, destination: 'plaza', label: 'Praça' },
    { point: { x: 1160, y: 600 }, arrival: { x: 130, y: 460 }, destination: 'jardim', label: 'Jardim' },
  ],
  cafe: [
    { point: { x: 600, y: 160 }, arrival: { x: 475, y: 712 }, destination: 'plaza', label: 'Praça' },
    { point: { x: 40, y: 400 }, arrival: { x: 1060, y: 510 }, destination: 'biblioteca', label: 'Biblioteca' },
    { point: { x: 1160, y: 640 }, arrival: { x: 130, y: 510 }, destination: 'palco', label: 'Palco' },
  ],
  caverna: [{ point: { x: 1160, y: 455 }, arrival: { x: 130, y: 515 }, destination: 'floresta', label: 'Floresta' }],
  jardim: [{ point: { x: 40, y: 400 }, arrival: { x: 1080, y: 655 }, destination: 'lagoa', label: 'Lagoa' }],
  biblioteca: [{ point: { x: 1160, y: 450 }, arrival: { x: 130, y: 460 }, destination: 'cafe', label: 'Café' }],
  palco: [{ point: { x: 40, y: 450 }, arrival: { x: 1075, y: 690 }, destination: 'cafe', label: 'Café' }],
};
const CINEMA_THEATER: Seat[] = CINEMA_SEATS.map(s => ({ ...s, facing: 1, theater: true }));
export const ROOM_SEATS: Record<RoomId, Seat[]> = { plaza: [], cinema: CINEMA_THEATER, dojo: DOJO_SEATS, lagoa: [], floresta: [], cafe: CAFE_SEATS, caverna: [], jardim: JARDIM_SEATS, biblioteca: BIBLIOTECA_SEATS, palco: PALCO_SEATS };

const TOCA_PORTAL: Portal = { point: TOCA.door, arrival: TOCA.plazaArrival, destination: 'plaza', label: 'Praça' };
export const portalsOf = (mapId: MapId): Portal[] => isTocaMap(mapId) ? [TOCA_PORTAL] : ROOM_PORTALS[mapId];
/** The portal a frog standing at `point` would take, if any. */
export const portalAt = (point: Point, mapId: MapId): Portal | null => portalsOf(mapId).find(p => Math.hypot(point.x - p.point.x, point.y - p.point.y) <= 16) ?? null;
export const atPortal = (point: Point, mapId: MapId) => portalAt(point, mapId) !== null;
export const seatsOf = (mapId: MapId): Seat[] => isTocaMap(mapId) ? [] : ROOM_SEATS[mapId];
export const seatOf = (mapId: MapId, seatId: unknown) => seatsOf(mapId).find(s => s.id === seatId);

/** Labels shown in the interface and in the friend list. */
export const ROOM_INFO: Record<RoomId, { name: string; at: string; to: string; tab: string; chat: string; subtitle: string; where: string }> = {
  plaza: { name: 'Praça do Brejo', at: 'na praça', to: 'a praça', tab: 'Na praça ', chat: 'Fale com os sapos da praça…', subtitle: 'SEU PONTO DE ENCONTRO', where: 'Na praça' },
  cinema: { name: 'Cinema do Brejo', at: 'no cinema', to: 'o cinema', tab: 'No cinema ', chat: 'Converse com os sapos do cinema…', subtitle: 'SEU PONTO DE ENCONTRO', where: 'No cinema' },
  dojo: { name: 'Dojo do Brejo', at: 'no dojo', to: 'o dojo', tab: 'No dojo ', chat: 'Converse com os duelistas do dojo…', subtitle: 'CARTAS DO BREJO', where: 'No dojo' },
  lagoa: { name: 'Lagoa Grande', at: 'na lagoa', to: 'a lagoa', tab: 'Na lagoa ', chat: 'Fale com quem está na lagoa…', subtitle: 'SOL, AREIA E PESCARIA', where: 'Na lagoa' },
  floresta: { name: 'Trilha da Floresta', at: 'na floresta', to: 'a floresta', tab: 'Na floresta ', chat: 'Cochiche com quem está na trilha…', subtitle: 'PROCURE AS MOSCAS DOURADAS', where: 'Na floresta' },
  cafe: { name: 'Café do Brejo', at: 'no café', to: 'o café', tab: 'No café ', chat: 'Puxe papo com o pessoal do café…', subtitle: 'UM CAFEZINHO E UM PAPO', where: 'No café' },
  caverna: { name: 'Caverna dos Cristais', at: 'na caverna', to: 'a caverna', tab: 'Na caverna ', chat: 'Sussurre com quem está na caverna…', subtitle: 'ENCOSTE NOS CRISTAIS PARA ACENDÊ-LOS', where: 'Na caverna' },
  jardim: { name: 'Jardim de Flores', at: 'no jardim', to: 'o jardim', tab: 'No jardim ', chat: 'Converse entre as flores…', subtitle: 'REGUE OS CANTEIROS COM OS AMIGOS', where: 'No jardim' },
  biblioteca: { name: 'Biblioteca do Brejo', at: 'na biblioteca', to: 'a biblioteca', tab: 'Na biblioteca ', chat: 'Fale baixinho com quem está lendo…', subtitle: 'HISTÓRIAS E CURIOSIDADES DO BREJO', where: 'Na biblioteca' },
  palco: { name: 'Palco do Brejo', at: 'no palco', to: 'o palco', tab: 'No palco ', chat: 'Cante, conte uma piada, mande um alô…', subtitle: 'SUBA NO PALCO E SOLTE A VOZ', where: 'No palco' },
};
