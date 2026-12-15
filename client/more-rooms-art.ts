import { BIBLIOTECA, CAVERNA, JARDIM, PALCO } from '../shared/rooms';

// Handmade scenery for the Caverna, Jardim, Biblioteca and Palco. As in rooms-art.ts, pieces that
// frogs walk behind are separate images sorted by depth in the scene; the rest is painted on the ground.
const svg = (width: number, height: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
const title = (x: number, y: number, text: string, color: string) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Trebuchet MS,sans-serif" font-weight="bold" font-size="17" letter-spacing="2" fill="${color}">${text}</text>`;
const scatter = (count: number, draw: (x: number, y: number, i: number) => string, top = 0) => {
  let out = '';
  for (let i = 0; i < count; i++) out += draw((i * 173 + 61) % 1190, top + (i * 113 + 35) % (790 - top), i);
  return out;
};

// ---------- Caverna dos Cristais ----------
export function cavernaGroundSvg() {
  const p = CAVERNA.pool, w = CAVERNA.wallBottom;
  const jag = Array.from({ length: 25 }, (_, i) => `L${i * 50 + 25} ${w - 18 - (i * 37) % 28}L${i * 50 + 50} ${w}`).join('');
  const drips = Array.from({ length: 14 }, (_, i) => { const x = 40 + i * 85 + (i % 3) * 9; return `<path d="M${x - 9} ${w - 4}L${x} ${w + 18 + (i % 4) * 7}L${x + 9} ${w - 4}Z" fill="#3a3550"/>`; }).join('');
  return svg(1200, 800, `<defs><radialGradient id="cave" cx=".5" cy=".55" r=".75"><stop stop-color="#5b5672"/><stop offset="1" stop-color="#2f2b40"/></radialGradient>
    <radialGradient id="pool"><stop stop-color="#5fb8c9"/><stop offset="1" stop-color="#2e6f86"/></radialGradient></defs>
    <rect width="1200" height="800" fill="url(#cave)"/>
    ${scatter(90, (x, y, i) => `<ellipse cx="${x}" cy="${y}" rx="${4 + (i % 4) * 2}" ry="${2 + (i % 3)}" fill="#6f6a86" opacity=".55"/>`, w)}
    ${scatter(40, (x, y) => `<path d="M${x} ${y}l14 -4l10 6" stroke="#28243a" stroke-width="2" fill="none" opacity=".5"/>`, w)}
    <path d="M0 ${w}${jag}L1200 0H0Z" fill="#2a2638"/>${drips}
    <path d="M1200 360Q1120 455 1200 550Z" fill="#9fc28a" opacity=".35"/>
    <ellipse cx="${p.x}" cy="${p.y + 6}" rx="${p.rx + 16}" ry="${p.ry + 12}" fill="#3c3752"/>
    <ellipse cx="${p.x}" cy="${p.y}" rx="${p.rx}" ry="${p.ry}" fill="url(#pool)" stroke="#273e52" stroke-width="4"/>
    <path d="M${p.x - 60} ${p.y - 8}q30 8 60 0M${p.x + 10} ${p.y + 12}q24 6 50 0" stroke="#bfe9ef" stroke-width="3" fill="none" opacity=".55" stroke-linecap="round"/>
    <g transform="translate(600,82)"><rect x="-150" y="-30" width="300" height="52" rx="10" fill="#3d3852" stroke="#8b7fb4" stroke-width="4"/>${title(0, 3, 'CAVERNA DOS CRISTAIS', '#e5dcff')}</g>`);
}
/** A crystal cluster; the lit version glows in its own colour. */
export function crystalSvg(color: string, lit: boolean) {
  const glow = lit ? `<ellipse cx="45" cy="70" rx="44" ry="40" fill="${color}" opacity=".35"/>` : '';
  const fill = lit ? color : '#6b6688', edge = lit ? '#ffffff' : '#3a3550';
  return svg(90, 120, `${glow}<ellipse cx="45" cy="112" rx="30" ry="7" fill="#1d1a2a" opacity=".45"/>
    <path d="M30 110L20 62L34 34L44 66L40 110Z" fill="${fill}" stroke="${edge}" stroke-width="2.5" opacity="${lit ? 0.95 : 0.9}"/>
    <path d="M42 110L44 46L56 12L66 48L60 110Z" fill="${fill}" stroke="${edge}" stroke-width="2.5"/>
    <path d="M58 110L66 70L78 60L76 110Z" fill="${fill}" stroke="${edge}" stroke-width="2.5" opacity=".9"/>
    <path d="M52 24L50 70M30 50L33 80" stroke="#ffffff" stroke-width="2.5" opacity="${lit ? 0.85 : 0.25}" stroke-linecap="round"/>`);
}
export function stalagmiteSvg() {
  return svg(90, 120, `<ellipse cx="45" cy="112" rx="38" ry="8" fill="#1d1a2a" opacity=".4"/>
    <path d="M10 112Q24 70 34 20Q40 4 46 22Q52 60 60 80Q70 50 74 62Q82 90 82 112Z" fill="#57506e" stroke="#2c283b" stroke-width="3"/>
    <path d="M36 40Q40 70 36 104M64 78Q68 92 66 106" stroke="#736b8d" stroke-width="3" fill="none"/>`);
}

// ---------- Jardim de Flores ----------
export function jardimGroundSvg() {
  const h = JARDIM.hedgeBottom, f = JARDIM.fountain;
  const hedge = Array.from({ length: 26 }, (_, i) => `<circle cx="${i * 48}" cy="${h - 22}" r="34" fill="${i % 2 ? '#4f8a4c' : '#5a9654'}"/>`).join('');
  const blooms = Array.from({ length: 24 }, (_, i) => `<circle cx="${i * 51 + 20}" cy="${h - 30 - (i % 3) * 14}" r="5" fill="${['#f6b4c4', '#fff3a5', '#c9a6f0', '#ffffff'][i % 4]}"/>`).join('');
  const stones = Array.from({ length: 18 }, (_, i) => `<ellipse cx="${60 + i * 64}" cy="${400 + Math.sin(i * 0.9) * 14}" rx="24" ry="11" fill="#e3d9bf" stroke="#bfb393" stroke-width="2"/>`).join('');
  const rings = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return `<ellipse cx="${f.x + Math.cos(a) * 200}" cy="${f.y + Math.sin(a) * 120}" rx="22" ry="10" fill="#e3d9bf" stroke="#bfb393" stroke-width="2"/>`; }).join('');
  return svg(1200, 800, `<rect width="1200" height="800" fill="#9fc77e"/>
    ${scatter(170, (x, y) => `<path d="M${x} ${y}l-3 -6m3 6l4 -4" stroke="#7fae62" stroke-width="2" opacity=".45" stroke-linecap="round"/>`)}
    ${scatter(36, (x, y, i) => `<circle cx="${x}" cy="${y}" r="3" fill="${['#ffffff', '#fff3a5', '#f6b4c4'][i % 3]}" opacity=".8"/>`, h)}
    <rect width="1200" height="${h - 30}" fill="#447a44"/>${hedge}${blooms}
    ${stones}${rings}
    <g transform="translate(240,92)"><rect x="-110" y="-28" width="220" height="48" rx="10" fill="#fbf3dc" stroke="#9a7d4f" stroke-width="4"/>${title(0, 4, 'JARDIM DE FLORES', '#5b7a45')}</g>`);
}
/** Fountain base and water; drawn as one piece frogs can walk behind. */
export function fountainSvg() {
  const f = JARDIM.fountain;
  return svg(f.rx * 2 + 20, 170, `<ellipse cx="${f.rx + 10}" cy="150" rx="${f.rx + 4}" ry="${f.ry - 10}" fill="#2f5a3a" opacity=".2"/>
    <ellipse cx="${f.rx + 10}" cy="128" rx="${f.rx}" ry="${f.ry - 12}" fill="#cfc6ad" stroke="#8f8566" stroke-width="5"/>
    <ellipse cx="${f.rx + 10}" cy="122" rx="${f.rx - 12}" ry="${f.ry - 22}" fill="#7cc3d0" stroke="#5a9aa8" stroke-width="3"/>
    <path d="M${f.rx - 4} 124V66h28v58" fill="#d9d1b9" stroke="#8f8566" stroke-width="4"/>
    <ellipse cx="${f.rx + 10}" cy="64" rx="36" ry="12" fill="#cfc6ad" stroke="#8f8566" stroke-width="4"/>
    <ellipse cx="${f.rx + 10}" cy="61" rx="27" ry="7" fill="#7cc3d0"/>
    <path d="M${f.rx + 10} 58Q${f.rx - 10} 20 ${f.rx - 30} 60M${f.rx + 10} 58Q${f.rx + 30} 20 ${f.rx + 50} 60M${f.rx + 10} 58V18" stroke="#bfe9ef" stroke-width="4" fill="none" stroke-linecap="round" opacity=".9"/>`);
}
/** A flower bed at a growth stage: 0 bare soil, 1 sprouts, 2 buds, 3 full bloom. */
export function flowerBedSvg(stage: number, index: number) {
  const colors = [['#f27e9b', '#ffd36b'], ['#9f7ce8', '#fff3a5'], ['#ff9f5a', '#fff8e0'], ['#ffffff', '#ffd36b']][index % 4];
  let plants = '';
  for (let i = 0; i < 7; i++) {
    const x = 22 + i * 16, y = 46 + (i % 2) * 8;
    if (stage === 1) plants += `<path d="M${x} ${y}v-8m0 0q-6 -4 -7 -10q6 2 7 10q1 -8 7 -10q-1 6 -7 10" stroke="#5c9a4f" stroke-width="2.5" fill="#79b65f"/>`;
    if (stage >= 2) plants += `<path d="M${x} ${y}v-${stage === 3 ? 24 : 18}" stroke="#4f8a45" stroke-width="3"/><path d="M${x} ${y - 6}q-8 -2 -10 -8q8 0 10 8M${x} ${y - 10}q8 -2 10 -8q-8 0 -10 8" fill="#6fae58"/>`;
    if (stage === 2) plants += `<ellipse cx="${x}" cy="${y - 20}" rx="4" ry="6" fill="${colors[0]}" stroke="#4f8a45" stroke-width="1.5"/>`;
    if (stage === 3) plants += `<g transform="translate(${x},${y - 26})">${[0, 72, 144, 216, 288].map(a => `<ellipse rx="5" ry="8" cy="-6" fill="${colors[0]}" transform="rotate(${a})"/>`).join('')}<circle r="4" fill="${colors[1]}"/></g>`;
  }
  const dry = stage === 0 ? '<path d="M30 44l8 -4m30 6l-6 -5m30 3l7 -3" stroke="#6b4c2c" stroke-width="2"/>' : '';
  return svg(140, 70, `<ellipse cx="70" cy="56" rx="64" ry="13" fill="#2f5a3a" opacity=".2"/>
    <ellipse cx="70" cy="50" rx="62" ry="16" fill="#a8835a" stroke="#6b4c2c" stroke-width="4"/>
    <ellipse cx="70" cy="47" rx="54" ry="11" fill="${stage === 0 ? '#9a7550' : '#7a5636'}"/>${dry}${plants}`);
}
export function benchSvg() {
  return svg(120, 60, `<ellipse cx="60" cy="52" rx="54" ry="6" fill="#2f5a3a" opacity=".22"/>
    <path d="M16 34v18M104 34v18" stroke="#5a4129" stroke-width="6" stroke-linecap="round"/>
    <rect x="6" y="26" width="108" height="14" rx="5" fill="#b8875a" stroke="#5a4129" stroke-width="3"/><path d="M10 33h100" stroke="#8b6a44" stroke-width="2"/>`);
}
/** A watering-can splash shown when a bed is watered. */
export function waterDropSvg() {
  return svg(16, 22, `<path d="M8 1Q15 12 15 15A7 7 0 0 1 1 15Q1 12 8 1Z" fill="#8fd6ef" stroke="#4f9fc0" stroke-width="1.5"/>`);
}

// ---------- Biblioteca do Brejo ----------
export function bibliotecaGroundSvg() {
  const w = BIBLIOTECA.wallBottom;
  let boards = '';
  for (let y = w; y < 800; y += 34) boards += `<path d="M0 ${y}H1200" stroke="#7d5a3a" stroke-width="2" opacity=".5"/>`;
  for (let i = 0; i < 70; i++) boards += `<path d="M${(i * 197) % 1200} ${w + Math.floor(i / 4) * 34}v34" stroke="#7d5a3a" stroke-width="2" opacity=".5"/>`;
  const bookColors = ['#c4573f', '#5d9ec4', '#7faa62', '#e3b84a', '#9f7ce8', '#f2e6c8', '#d9898b'];
  const shelves = BIBLIOTECA.shelves.map(({ x }) => {
    let books = '';
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
      const h = 26 + ((i * 7 + row * 3) % 4) * 3, bx = x - 92 + i * 20 + (i % 3);
      books += `<rect x="${bx}" y="${42 + row * 44 + (36 - h)}" width="16" height="${h}" rx="2" fill="${bookColors[(i + row * 2 + x) % bookColors.length]}" stroke="#3a2617" stroke-width="1.5"/>`;
    }
    return `<rect x="${x - 104}" y="28" width="208" height="${w - 30}" rx="6" fill="#6e4f32" stroke="#3a2617" stroke-width="5"/>
      ${[0, 1, 2].map(r => `<rect x="${x - 96}" y="${40 + r * 44}" width="192" height="40" fill="#4d3320"/><path d="M${x - 98} ${80 + r * 44}h196" stroke="#3a2617" stroke-width="5"/>`).join('')}${books}`;
  }).join('');
  return svg(1200, 800, `<rect width="1200" height="800" fill="#b8875a"/>${boards}
    <rect width="1200" height="${w}" fill="#8a6440"/>${shelves}
    <rect y="${w - 12}" width="1200" height="12" fill="#5a3b25"/>
    <rect x="380" y="560" width="440" height="190" rx="24" fill="#6f8f5e" opacity=".8"/><rect x="396" y="576" width="408" height="158" rx="18" fill="none" stroke="#e8d5a1" stroke-width="3" stroke-dasharray="12 8"/>
    <g transform="translate(600,${w + 26})"><rect x="-130" y="-18" width="260" height="34" rx="8" fill="#5a3b25" stroke="#3a2617" stroke-width="3"/>${title(0, 6, 'BIBLIOTECA DO BREJO', '#f3e2b3')}</g>`);
}
/** Reading table with an open book and a little lamp. */
export function readingTableSvg() {
  return svg(150, 110, `<ellipse cx="75" cy="102" rx="64" ry="8" fill="#3a2617" opacity=".25"/>
    <path d="M24 60v40M126 60v40" stroke="#4d3320" stroke-width="8" stroke-linecap="round"/>
    <rect x="8" y="46" width="134" height="22" rx="6" fill="#9b6b40" stroke="#4d3320" stroke-width="4"/>
    <path d="M40 46q14 -8 28 0q14 -8 28 0v-4q-14 -8 -28 0q-14 -8 -28 0Z" fill="#f6efd6" stroke="#4d3320" stroke-width="2"/>
    <path d="M114 46V20" stroke="#3d5548" stroke-width="3"/><path d="M102 22q12 -18 24 0Z" fill="#7faa62" stroke="#3d5548" stroke-width="2.5"/><circle cx="114" cy="24" r="4" fill="#fff3a5"/>`);
}

// ---------- Palco do Brejo ----------
export function palcoGroundSvg() {
  const s = PALCO.stage, w = PALCO.wallBottom;
  let floor = '';
  for (let y = w; y < 800; y += 40) floor += `<path d="M0 ${y}H1200" stroke="#5a4129" stroke-width="2" opacity=".45"/>`;
  let planks = '';
  for (let x = s.left; x < s.right; x += 45) planks += `<path d="M${x} ${s.top}V${s.bottom}" stroke="#8b6a44" stroke-width="2"/>`;
  const folds = Array.from({ length: 24 }, (_, i) => `<path d="M${i * 50 + 25} 0V${w}" stroke="#7a2430" stroke-width="10" opacity=".55"/>`).join('');
  const bulbs = Array.from({ length: 16 }, (_, i) => `<circle cx="${s.left - 20 + i * 38}" cy="${22 + Math.sin(i / 15 * Math.PI) * 26}" r="6" fill="${['#fff3a5', '#f6b4c4', '#a6e3ff'][i % 3]}" stroke="#3a2617" stroke-width="1.5"/>`).join('');
  return svg(1200, 800, `<rect width="1200" height="800" fill="#a07650"/>${floor}
    <rect width="1200" height="${w}" fill="#9c3442"/>${folds}<rect y="${w - 10}" width="1200" height="10" fill="#5a2028"/>
    <path d="M${s.left - 30} 18Q600 70 ${s.right + 30} 18" stroke="#3a2617" stroke-width="2" fill="none"/>${bulbs}
    <rect x="${s.left}" y="${s.top}" width="${s.right - s.left}" height="${s.bottom - s.top}" rx="6" fill="#c49461" stroke="#5a4129" stroke-width="5"/>${planks}
    <rect x="${s.left}" y="${s.bottom}" width="${s.right - s.left}" height="26" fill="#7a5636" stroke="#5a4129" stroke-width="4"/>
    <path d="M${s.left + 20} ${s.bottom + 13}h${s.right - s.left - 40}" stroke="#f1c56b" stroke-width="3" stroke-dasharray="8 10"/>
    <rect x="${(s.left + s.right) / 2 - 50}" y="${s.bottom + 26}" width="100" height="18" fill="#8b6a44" stroke="#5a4129" stroke-width="3"/>
    <g transform="translate(600,${s.top + 40})"><path d="M0 70V8" stroke="#2b2b2b" stroke-width="4"/><path d="M-14 72h28" stroke="#2b2b2b" stroke-width="5" stroke-linecap="round"/><rect x="-7" y="-10" width="14" height="22" rx="7" fill="#4a4a4a" stroke="#1d1d1d" stroke-width="2"/></g>
    <g transform="translate(1030,120)"><rect x="-90" y="-26" width="180" height="46" rx="10" fill="#2f2230" stroke="#f1c56b" stroke-width="4"/>${title(0, 6, 'PALCO DO BREJO', '#ffe8a8')}</g>`);
}
export function spotlightSvg() {
  return svg(60, 150, `<ellipse cx="30" cy="144" rx="20" ry="6" fill="#3a2617" opacity=".3"/>
    <path d="M18 142h24l-4-10H22Z" fill="#3a3a3a"/><path d="M28 132V40h4v92" fill="#4a4a4a"/>
    <g transform="rotate(-25 30 34)"><rect x="12" y="20" width="36" height="28" rx="6" fill="#2b2b2b" stroke="#111" stroke-width="2"/><ellipse cx="30" cy="48" rx="15" ry="5" fill="#fff3a5"/></g>`);
}
