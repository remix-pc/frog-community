import { CAFE, DOJO, FLORESTA, LAGOA } from '../shared/rooms';

// Handmade scenery for the Dojo, Lagoa, Floresta and Café. Pieces that frogs walk
// behind (tables, trees, lanterns) are separate images sorted by depth in the scene.
const svg = (width: number, height: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
const blades = (count: number, color: string, opacity = 0.35) => {
  let out = '';
  for (let i = 0; i < count; i++) {
    const x = (i * 173 + 61) % 1190, y = (i * 113 + 35) % 790;
    out += `<path d="M${x} ${y}l-3 -6m3 6l4 -4" stroke="${color}" stroke-width="2" opacity="${opacity}" stroke-linecap="round"/>`;
  }
  return out;
};
const title = (x: number, y: number, text: string, color = '#546c45') => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Trebuchet MS,sans-serif" font-weight="bold" font-size="17" letter-spacing="2" fill="${color}">${text}</text>`;

// ---------- Dojo ----------
export function dojoGroundSvg() {
  let boards = '';
  for (let y = DOJO.wallBottom; y < 800; y += 40) boards += `<path d="M0 ${y}H1200" stroke="#a9875a" stroke-width="2" opacity=".6"/>`;
  for (let i = 0; i < 60; i++) boards += `<path d="M${(i * 211) % 1200} ${DOJO.wallBottom + Math.floor(i / 4) * 40}v40" stroke="#a9875a" stroke-width="2" opacity=".6"/>`;
  const mats = DOJO.tables.map(t => `<rect x="${t.x - 170}" y="${t.y - 70}" width="340" height="150" rx="10" fill="#c9cf94" stroke="#7f8d52" stroke-width="4"/><path d="M${t.x - 160} ${t.y - 60}h320v130h-320Z" fill="none" stroke="#a8b273" stroke-width="2" stroke-dasharray="10 8"/>`).join('');
  const panels = [0, 1, 2, 3, 4, 5].map(i => `<rect x="${30 + i * 195}" y="40" width="165" height="130" fill="#f4ecd2" stroke="#6e4f32" stroke-width="6"/><path d="M${112 + i * 195} 40v130M${30 + i * 195} 105h165" stroke="#6e4f32" stroke-width="3"/>`).join('');
  return svg(1200, 800, `<rect width="1200" height="800" fill="#d5b483"/>
    <rect y="0" width="1200" height="${DOJO.wallBottom}" fill="#8a6440"/>${panels}
    <rect x="455" y="28" width="290" height="70" rx="8" fill="#5a3b25" stroke="#3a2617" stroke-width="5"/>${title(600, 60, 'DOJO DO BREJO', '#f3e2b3')}
    <text x="600" y="84" text-anchor="middle" font-family="Trebuchet MS,sans-serif" font-size="12" letter-spacing="2" fill="#e3c98f">ÁGUA › FOGO › PLANTA › ÁGUA</text>
    <rect y="${DOJO.wallBottom - 14}" width="1200" height="14" fill="#5a3b25"/>${boards}${mats}
    <path d="M540 800V770h120v30" fill="#5a3b25"/>`);
}
export function dojoTableSvg() {
  return svg(170, 90, `<ellipse cx="85" cy="80" rx="76" ry="9" fill="#3b2a1b" opacity=".25"/>
    <path d="M24 46v30M146 46v30" stroke="#4d3320" stroke-width="10" stroke-linecap="round"/>
    <rect x="8" y="22" width="154" height="32" rx="7" fill="#9b6b40" stroke="#4d3320" stroke-width="4"/>
    <rect x="16" y="14" width="138" height="20" rx="6" fill="#b88250" stroke="#4d3320" stroke-width="3"/>
    <rect x="66" y="10" width="38" height="16" rx="3" fill="#f2e6c8" stroke="#4d3320" stroke-width="2"/><path d="M72 18h26" stroke="#c46a4f" stroke-width="2"/>`);
}
export function cushionSvg() {
  return svg(70, 40, `<ellipse cx="35" cy="24" rx="31" ry="13" fill="#b4534a" stroke="#6e2d2a" stroke-width="3"/><ellipse cx="35" cy="20" rx="24" ry="8" fill="#cf6d5f"/><circle cx="35" cy="20" r="3" fill="#f1c56b"/>`);
}
export function lanternSvg() {
  return svg(50, 110, `<ellipse cx="25" cy="104" rx="16" ry="5" fill="#3b2a1b" opacity=".25"/>
    <path d="M14 102h22l-4-12H18Z" fill="#5a3b25"/><path d="M23 90V48h4v42" fill="#5a3b25"/>
    <path d="M8 22Q25 8 42 22V46Q25 58 8 46Z" fill="#e8634f" stroke="#7a2d22" stroke-width="3"/>
    <path d="M10 30h30M10 38h30" stroke="#b94737" stroke-width="2"/><path d="M18 14h14v-6H18Z" fill="#3a2617"/><path d="M19 52h12v-4H19Z" fill="#3a2617"/>`);
}

// ---------- Lagoa ----------
export function lagoaGroundSvg() {
  const w = LAGOA.water;
  const pads = [[260, 210], [430, 150], [760, 170], [930, 260], [340, 330], [840, 340], [1060, 180]].map(([x, y], i) =>
    `<g transform="translate(${x},${y}) rotate(${i * 40})"><path d="M0 0l25 -11a30 19 0 1 1 -9 -6Z" fill="#7faa62" stroke="#588b58" stroke-width="2"/>${i % 3 === 0 ? '<circle cx="6" cy="-6" r="6" fill="#f5c5b2"/><circle cx="6" cy="-6" r="2.5" fill="#f2da96"/>' : ''}</g>`).join('');
  const rocks = LAGOA.rocks.map(r => `<ellipse cx="${r.x}" cy="${r.y + 7}" rx="${r.rx + 6}" ry="${r.ry}" fill="#b39a6a" opacity=".35"/><path d="M${r.x - r.rx} ${r.y}q-2 -${r.ry * 1.6} ${r.rx} -${r.ry * 1.4}q${r.rx} -3 ${r.rx} ${r.ry * 1.4}q-${r.rx} ${r.ry} -${r.rx * 2} 0Z" fill="#a0aaa0" stroke="#7b897f" stroke-width="3"/>`).join('');
  let shells = '';
  for (let i = 0; i < 26; i++) shells += `<circle cx="${(i * 197 + 40) % 1160 + 20}" cy="${480 + (i * 89) % 300}" r="${2 + (i % 3)}" fill="${i % 2 ? '#f6e7c8' : '#e8c6a8'}"/>`;
  return svg(1200, 800, `<defs><linearGradient id="lake" x2="0" y2="1"><stop stop-color="#4e9fb0"/><stop offset="1" stop-color="#8fd0c4"/></linearGradient></defs>
    <rect width="1200" height="800" fill="#ead7a6"/>
    <path d="M0 800V560Q300 520 600 560T1200 540V800Z" fill="#e2cb95" opacity=".6"/>${shells}
    <ellipse cx="${w.x}" cy="${w.y + 12}" rx="${w.rx + 30}" ry="${w.ry + 26}" fill="#d9c48d"/>
    <ellipse cx="${w.x}" cy="${w.y}" rx="${w.rx}" ry="${w.ry}" fill="url(#lake)" stroke="#5b9da4" stroke-width="5"/>
    <path d="M140 300q60 18 130 0M520 360q60 16 140 0M880 120q50 14 110 0" fill="none" stroke="#d5edec" stroke-width="5" stroke-linecap="round" opacity=".6"/>
    ${pads}${rocks}
    <g transform="translate(300,560)"><rect x="-40" y="-36" width="150" height="40" rx="6" fill="#e8d5a1" stroke="#987949" stroke-width="4"/>${title(35, -10, "LAGOA GRANDE")}</g>`);
}
export function palmSvg() {
  return svg(160, 220, `<ellipse cx="80" cy="208" rx="40" ry="10" fill="#7a6a40" opacity=".25"/>
    <path d="M74 206Q66 140 86 80l10 2Q80 140 88 206Z" fill="#a27a4c" stroke="#6c533a" stroke-width="3"/>
    <path d="M90 80Q40 50 6 78Q44 60 88 86ZM90 80Q140 46 156 82Q120 62 92 88ZM90 80Q70 20 30 18Q70 30 86 82ZM90 80Q120 18 150 26Q112 36 94 84ZM90 80Q86 40 96 8Q100 44 94 84Z" fill="#5f9c56" stroke="#3f7149" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="84" cy="90" r="7" fill="#7b5a36"/><circle cx="96" cy="92" r="7" fill="#6c4e2e"/>`);
}

// ---------- Floresta ----------
export function florestaGroundSvg() {
  const shadows = FLORESTA.trees.map(t => `<ellipse cx="${t.x + 20}" cy="${t.y + 5}" rx="${70 * t.scale}" ry="${25 * t.scale}"/>`).join('');
  const mushrooms = FLORESTA.mushrooms.map(m => `<g transform="translate(${m.x},${m.y})"><path d="M-3 0v-10h6V0Z" fill="#f3e9d2"/><path d="M-12 -9q12 -16 24 0Z" fill="#c4573f"/><circle cx="-4" cy="-12" r="2" fill="#fff"/><circle cx="4" cy="-11" r="1.6" fill="#fff"/></g>`).join('');
  let ferns = '';
  for (let i = 0; i < 40; i++) { const x = (i * 263 + 50) % 1150 + 20, y = 120 + (i * 137) % 640; ferns += `<path d="M${x} ${y}q-10 -14 -2 -24M${x} ${y}q10 -14 2 -24M${x} ${y}v-26" stroke="#3f6f45" stroke-width="3" fill="none" opacity=".45"/>`; }
  return svg(1200, 800, `<defs><radialGradient id="forest"><stop stop-color="#7fa766"/><stop offset="1" stop-color="#4e7a4c"/></radialGradient></defs>
    <rect width="1200" height="800" fill="url(#forest)"/>${blades(150, '#3f6f45', 0.4)}${ferns}
    <path d="M1260 455Q1000 430 880 470T620 470Q520 400 420 470T160 500Q80 470 -60 455" fill="none" stroke="#8a7550" stroke-width="96" opacity=".35"/>
    <path d="M1260 455Q1000 430 880 470T620 470Q520 400 420 470T160 500Q80 470 -60 455" fill="none" stroke="#b49c6c" stroke-width="80"/>
    <path d="M1260 455Q1000 430 880 470T620 470Q520 400 420 470T160 500Q80 470 -60 455" fill="none" stroke="#a08858" stroke-width="2" stroke-dasharray="14 18"/>
    <g opacity=".28" fill="#244a2e">${shadows}</g>${mushrooms}
    `);
}
export function logSvg() {
  return svg(140, 50, `<ellipse cx="70" cy="44" rx="64" ry="6" fill="#244a2e" opacity=".3"/>
    <rect x="12" y="10" width="116" height="30" rx="14" fill="#8b6a44" stroke="#5a4129" stroke-width="3"/>
    <ellipse cx="124" cy="25" rx="10" ry="15" fill="#c9a777" stroke="#5a4129" stroke-width="3"/><ellipse cx="124" cy="25" rx="4" ry="7" fill="none" stroke="#8b6a44" stroke-width="2"/>
    <path d="M30 18h40M44 30h50" stroke="#6c4f33" stroke-width="2"/><circle cx="40" cy="10" r="5" fill="#6fa25d"/><circle cx="48" cy="8" r="4" fill="#80b56a"/>`);
}
/** A golden fly hidden on the trail: a soft halo around a small shiny body. */
export function goldenFlySvg() {
  return svg(44, 44, `<circle cx="22" cy="22" r="20" fill="#ffe98a" opacity=".35"/><circle cx="22" cy="22" r="12" fill="#ffe98a" opacity=".45"/>
    <ellipse cx="15" cy="16" rx="7" ry="5" fill="#fffbe9" opacity=".9"/><ellipse cx="29" cy="16" rx="7" ry="5" fill="#fffbe9" opacity=".9"/>
    <ellipse cx="22" cy="24" rx="6" ry="8" fill="#e3b84a" stroke="#8a6a1e" stroke-width="2"/><path d="M17 23h10M17 27h10" stroke="#8a6a1e" stroke-width="1.5"/>`);
}

// ---------- Café ----------
export function cafeGroundSvg() {
  let tiles = '';
  for (let y = CAFE.wallBottom; y < 800; y += 50) for (let x = 0; x < 1200; x += 50) if (((x + y) / 50) % 2 === 0) tiles += `<rect x="${x}" y="${y}" width="50" height="50" fill="#e6d3b3"/>`;
  const c = CAFE.counter;
  return svg(1200, 800, `<rect width="1200" height="800" fill="#f1e3c7"/>${tiles}
    <rect width="1200" height="${CAFE.wallBottom}" fill="#7c9a6a"/><path d="M0 ${CAFE.wallBottom - 10}H1200" stroke="#5a7650" stroke-width="20"/>
    ${[160, 360, 840, 1040].map(x => `<rect x="${x - 60}" y="26" width="120" height="86" rx="10" fill="#cfe7e8" stroke="#5a4129" stroke-width="6"/><path d="M${x} 26v86M${x - 60} 69h120" stroke="#5a4129" stroke-width="3"/>`).join('')}
    <rect x="520" y="${CAFE.wallBottom - 20}" width="160" height="30" fill="#5a4129"/>
    <g transform="translate(600,58)"><rect x="-110" y="-38" width="220" height="80" rx="8" fill="#2f3d33" stroke="#8b6a44" stroke-width="6"/>${title(0, -12, 'CAFÉ DO BREJO', '#f6efd6')}
    <text x="0" y="12" text-anchor="middle" font-family="Trebuchet MS,sans-serif" font-size="12" fill="#e9e2c4">Café de musgo · Chá de lírio</text><text x="0" y="30" text-anchor="middle" font-family="Trebuchet MS,sans-serif" font-size="12" fill="#e9e2c4">Bolo de mosca · Suco de amora</text></g>
    <rect x="${c.left}" y="${c.top}" width="${c.right - c.left + 40}" height="${c.bottom - c.top}" fill="#9b6b40" stroke="#5a4129" stroke-width="5"/>
    <rect x="${c.left - 12}" y="${c.top}" width="34" height="${c.bottom - c.top + 14}" rx="6" fill="#c49461" stroke="#5a4129" stroke-width="4"/>
    ${[230, 300, 370, 440].map((y, i) => `<g transform="translate(${c.left + 5},${y})"><path d="M-8 -14h16l-2 16h-12Z" fill="${['#f6efd6', '#e3675d', '#7faa62', '#5d9ec4'][i]}" stroke="#5a4129" stroke-width="2"/><path d="M8 -9q6 0 6 5t-6 5" fill="none" stroke="#5a4129" stroke-width="2"/></g>`).join('')}
    <g transform="translate(${c.left + 90},${c.top + 40})"><rect x="-34" y="-20" width="68" height="60" rx="8" fill="#c4c9c0" stroke="#5a4129" stroke-width="4"/><path d="M-20 0h40M-20 14h40" stroke="#5a4129" stroke-width="3"/><path d="M-6 -30q6 -10 0 -18M6 -30q6 -10 0 -18" fill="none" stroke="#fff" stroke-width="3" opacity=".8"/></g>`);
}
export function cafeTableSvg() {
  return svg(120, 110, `<ellipse cx="60" cy="102" rx="44" ry="8" fill="#5a4129" opacity=".22"/>
    <path d="M60 60v38M40 100h40" stroke="#5a4129" stroke-width="8" stroke-linecap="round"/>
    <ellipse cx="60" cy="54" rx="54" ry="26" fill="#c49461" stroke="#5a4129" stroke-width="4"/><ellipse cx="60" cy="50" rx="46" ry="20" fill="#d9ad78"/>
    <path d="M44 46h12l-1 9h-10Z" fill="#f6efd6" stroke="#5a4129" stroke-width="2"/><path d="M68 42q8 -8 14 0q-6 10 -14 0" fill="#e3675d"/>`);
}
export function cafeChairSvg() {
  return svg(60, 70, `<ellipse cx="30" cy="64" rx="22" ry="5" fill="#5a4129" opacity=".22"/>
    <path d="M14 40v24M46 40v24" stroke="#5a4129" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="30" cy="40" rx="24" ry="10" fill="#7faa62" stroke="#4a6f40" stroke-width="3"/>`);
}
export function pottedPlantSvg() {
  return svg(70, 100, `<ellipse cx="35" cy="94" rx="24" ry="5" fill="#5a4129" opacity=".22"/>
    <path d="M18 62h34l-5 32H23Z" fill="#c4573f" stroke="#7a2d22" stroke-width="3"/>
    <path d="M35 62Q20 30 8 34Q22 40 30 62M35 62Q50 24 64 28Q48 38 40 62M35 62V12" fill="#5f9c56" stroke="#3f7149" stroke-width="4" stroke-linecap="round"/>
    <circle cx="35" cy="12" r="6" fill="#f5c5b2"/>`);
}
/** A small wooden arrow sign that names where a passage leads. */
export function portalSignSvg(label: string) {
  const width = Math.max(90, label.length * 11 + 34);
  return svg(width, 46, `<rect x="2" y="2" width="${width - 4}" height="30" rx="8" fill="#e8d5a1" stroke="#987949" stroke-width="3"/><path d="M${width / 2} 32v12" stroke="#876e44" stroke-width="5"/>
    <text x="${width / 2}" y="23" text-anchor="middle" font-family="Trebuchet MS,sans-serif" font-weight="bold" font-size="14" fill="#546c45">${label} ›</text>`);
}
