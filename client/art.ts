import { BENCHES, POND, ROCKS, SIGN, TREES } from '../shared/world';
import { DEFAULT_APPEARANCE, type Appearance } from '../shared/protocol';
const svg = (width: number, height: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
// Phaser's SVG loader decodes base64 as a binary string. XML entities preserve accents
// through that path as well as through a regular HTML image element.
export const dataSvg = (source: string) => `data:image/svg+xml;base64,${btoa(source.replace(/[^\x00-\x7f]/gu, character => `&#${character.codePointAt(0)};`))}`;
function outfitArt(id: Appearance['outfit']): string {
  switch (id) {
    case 'tshirt': return `<path d="M36 63l-10 7 8 11 7-5v17q19 10 38 0V76l7 5 8-11-10-7-8 5H44Z" fill="#e7a36f" stroke="#294737" stroke-width="3" stroke-linejoin="round"/><path d="M51 64q9 10 18 0" fill="none" stroke="#fff4d4" stroke-width="4"/>`;
    case 'hoodie': return `<path d="M42 59q18-10 36 0l9 10-6 27q-21 10-42 0l-6-27Z" fill="#8d91bd" stroke="#294737" stroke-width="3"/><path d="M44 62q16 18 32 0M49 82h22v10H49z" fill="none" stroke="#d9d9ed" stroke-width="3"/><path d="M56 68v10m8-10v10" stroke="#fff8e5" stroke-width="2"/>`;
    case 'jacket': return `<path d="M38 60l17-4 5 16 5-16 17 4 7 34q-13 10-28 4l-1-20-1 20q-15 6-28-4Z" fill="#c9a264" stroke="#294737" stroke-width="3" stroke-linejoin="round"/><path d="M52 59l8 16 8-16M60 76v21M40 82h12m16 0h12" fill="none" stroke="#7a6047" stroke-width="2.5"/><circle cx="65" cy="84" r="2" fill="#fff0c2"/>`;
    case 'cape': return `<path d="M39 59Q22 68 18 96Q60 111 102 96Q98 68 81 59l-21 8Z" fill="#d68185" stroke="#294737" stroke-width="3" stroke-linejoin="round"/><path d="M43 65q17 13 34 0" fill="none" stroke="#f6d1ad" stroke-width="4"/><circle cx="60" cy="68" r="4" fill="#edc47a" stroke="#294737" stroke-width="2"/>`;
    case 'overalls': return `<path d="M40 64h40l3 30q-23 11-46 0Z" fill="#5f86b8" stroke="#294737" stroke-width="3" stroke-linejoin="round"/><path d="M44 64l-4-8m36 8 4-8" stroke="#5f86b8" stroke-width="5" stroke-linecap="round"/><rect x="51" y="70" width="18" height="12" rx="2" fill="#7da0cb" stroke="#294737" stroke-width="2"/><circle cx="44" cy="67" r="2.5" fill="#f2d27a"/><circle cx="76" cy="67" r="2.5" fill="#f2d27a"/>`;
    case 'floral': return `<path d="M36 63l-10 7 8 11 7-5v17q19 10 38 0V76l7 5 8-11-10-7-8 5H44Z" fill="#7cc4c0" stroke="#294737" stroke-width="3" stroke-linejoin="round"/><g fill="#f4d36b"><circle cx="48" cy="78" r="4"/><circle cx="70" cy="88" r="4"/><circle cx="66" cy="72" r="3"/></g><g fill="#e98a8a"><circle cx="56" cy="90" r="3.5"/><circle cx="76" cy="77" r="3"/></g><path d="M52 64l8 8 8-8" fill="none" stroke="#fff4d4" stroke-width="3"/>`;
    default: return '';
  }
}
function glassesArt(id: Appearance['glasses']): string {
  switch (id) {
    case 'round': return `<g fill="none" stroke="#533e54" stroke-width="3.5"><circle cx="40" cy="33" r="13"/><circle cx="80" cy="33" r="13"/><path d="M53 31q7-5 14 0M27 31l-7-3m73 3 7-3"/></g>`;
    case 'sunglasses': return `<path d="M25 25h29l-3 19q-12 8-22-2Zm41 0h29l-4 17q-10 10-22 2Z" fill="#344f52" stroke="#253d40" stroke-width="3" stroke-linejoin="round"/><path d="M54 29q6-5 12 0M30 28l-9-3m69 3 9-3" fill="none" stroke="#253d40" stroke-width="3"/><path d="M31 29h13m27 0h13" stroke="#c3dfd4" stroke-width="2" opacity=".55"/>`;
    case 'square': return `<g fill="none" stroke="#bd795b" stroke-width="3.5" stroke-linejoin="round"><rect x="26" y="22" width="28" height="23" rx="5"/><rect x="66" y="22" width="28" height="23" rx="5"/><path d="M54 30q6-4 12 0M26 27l-7-3m75 3 7-3"/></g>`;
    case 'heart': return `<g fill="#eea7b3" fill-opacity=".32" stroke="#a85d75" stroke-width="3" stroke-linejoin="round"><path d="M40 45Q17 31 29 23q7-5 11 2 7-9 14-2 10 10-14 22Z"/><path d="M80 45Q57 31 69 23q7-5 11 2 7-9 14-2 10 10-14 22Z"/></g><path d="M54 29q6-4 12 0" fill="none" stroke="#a85d75" stroke-width="3"/>`;
    case 'star': return `<g fill="#f6dc6e" fill-opacity=".45" stroke="#c48b2c" stroke-width="3" stroke-linejoin="round"><path d="M40 17l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1Z"/><path d="M80 17l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1Z"/></g><path d="M54 31q6-4 12 0" fill="none" stroke="#c48b2c" stroke-width="3"/>`;
    default: return '';
  }
}
function hatArt(id: Appearance['hat']): string {
  switch (id) {
    case 'cap': return `<path d="M30 20Q32 1 59 3q24 0 31 17Z" fill="#e49c6d" stroke="#294737" stroke-width="3"/><path d="M61 18q23-6 41 2-4 8-30 8H53" fill="#c47a58" stroke="#294737" stroke-width="3"/><path d="M39 15q14-8 29-6" fill="none" stroke="#ffd9a1" stroke-width="2"/>`;
    case 'bucket': return `<path d="M35 5h50l8 22H27Z" fill="#edcf83" stroke="#294737" stroke-width="3" stroke-linejoin="round"/><path d="M24 25q36-11 72 0l5 6q-41 12-82 0Z" fill="#d5b36d" stroke="#294737" stroke-width="3"/><path d="M34 18h52" stroke="#fff0b7" stroke-width="3"/>`;
    case 'tophat': return `<path d="M41-4h38l4 28H37Z" fill="#4d5965" stroke="#294737" stroke-width="3"/><path d="M39 17h43v7H39Z" fill="#b17a9b"/><path d="M27 25h66q7 0 7 5H20q0-5 7-5Z" fill="#4d5965" stroke="#294737" stroke-width="3"/>`;
    case 'crown': return `<path d="M29 23L25 2l19 12L59-4l16 18L95 2l-4 21Z" fill="#e9c45e" stroke="#294737" stroke-width="3" stroke-linejoin="round"/><path d="M30 22h60v8H30Z" fill="#d9a84e" stroke="#294737" stroke-width="3"/><circle cx="60" cy="19" r="4" fill="#c77f87"/><circle cx="42" cy="21" r="3" fill="#86aeaa"/><circle cx="78" cy="21" r="3" fill="#86aeaa"/>`;
    case 'lilypad': return `<path d="M60 22L84 8Q98 18 88 27Q60 36 32 27Q22 18 36 8Z" fill="#79ad5e" stroke="#3f7149" stroke-width="3" stroke-linejoin="round"/><path d="M60 22V9M60 22 44 14M60 22l16-8" stroke="#a5c47d" stroke-width="2"/><circle cx="72" cy="12" r="5" fill="#f1b6c2" stroke="#c77f87" stroke-width="2"/>`;
    case 'beanie': return `<path d="M31 26Q30 2 60 2T89 26Z" fill="#d76f6a" stroke="#294737" stroke-width="3"/><path d="M28 22h64v9H28Z" fill="#f1e3c4" stroke="#294737" stroke-width="3" rx="3"/><path d="M45 8v14m15-18v18m15-14v14" stroke="#b9554f" stroke-width="2"/><circle cx="60" cy="-1" r="6" fill="#f1e3c4" stroke="#294737" stroke-width="2.5"/>`;
    case 'flowers': return `<path d="M28 24q32-12 64 0" fill="none" stroke="#6f9a52" stroke-width="4" stroke-linecap="round"/>${[[32, 22, '#f1b6c2'], [46, 16, '#f6dc6e'], [60, 14, '#ffffff'], [74, 16, '#c8b2e3'], [88, 22, '#f1b6c2']].map(([x, y, c]) => `<g transform="translate(${x} ${y})"><circle r="6" fill="${c}" stroke="#8b6f7d" stroke-width="1.5"/><circle r="2.2" fill="#e9a94d"/></g>`).join('')}`;
    default: return '';
  }
}
export const outfitSvg = (id: NonNullable<Appearance['outfit']>) => svg(120, 110, outfitArt(id));
export const glassesSvg = (id: NonNullable<Appearance['glasses']>) => svg(120, 110, glassesArt(id));
export const hatSvg = (id: NonNullable<Appearance['hat']>) => svg(120, 110, hatArt(id));
export function frogSvg(color: string, appearance: Appearance = DEFAULT_APPEARANCE): string {
  return svg(120, 110, `
    <g stroke="#294737" stroke-width="3.5" stroke-linejoin="round">
      <ellipse cx="30" cy="85" rx="20" ry="12" fill="${color}"/><ellipse cx="90" cy="85" rx="20" ry="12" fill="${color}"/>
      <path d="M27 67C21 38 36 28 60 29S99 39 93 69L97 84Q84 98 60 96Q37 98 23 84Z" fill="${color}"/>
      <ellipse cx="60" cy="77" rx="24" ry="17" fill="#e4e9ac" stroke="none"/>
      <circle cx="39" cy="31" r="19" fill="${color}"/><circle cx="81" cy="31" r="19" fill="${color}"/>
      <ellipse cx="40" cy="31" rx="11" ry="12" fill="#fffbea" stroke="none"/><ellipse cx="80" cy="31" rx="11" ry="12" fill="#fffbea" stroke="none"/>
      <ellipse cx="42" cy="32" rx="5.5" ry="7" fill="#233d31" stroke="none"/><ellipse cx="78" cy="32" rx="5.5" ry="7" fill="#233d31" stroke="none"/>
      <circle cx="44" cy="29" r="2" fill="white" stroke="none"/><circle cx="80" cy="29" r="2" fill="white" stroke="none"/>
      <path d="M44 53Q60 65 76 53" fill="none" stroke-linecap="round"/>
      <ellipse cx="30" cy="51" rx="7" ry="4" fill="#e69c89" stroke="none" opacity=".65"/><ellipse cx="90" cy="51" rx="7" ry="4" fill="#e69c89" stroke="none" opacity=".65"/>
      <path d="M32 69L30 82M88 69L90 82" fill="none" stroke-linecap="round"/>
    </g>${outfitArt(appearance.outfit)}${glassesArt(appearance.glasses)}${hatArt(appearance.hat)}`);
}
export function treeSvg(): string {
  return svg(180, 220, `<ellipse cx="90" cy="200" rx="59" ry="15" fill="#456a44" opacity=".18"/>
    <path d="M79 116L75 198Q92 210 107 198L101 112Z" fill="#94734c" stroke="#6c583e" stroke-width="4"/>
    <path d="M92 173L66 143M93 154L117 130" stroke="#6c583e" stroke-width="5" fill="none"/>
    <path d="M33 146C-1 126 10 87 35 75C20 41 56 18 79 30C104-3 147 26 142 53C188 64 180 109 155 122C165 151 119 167 95 151C72 170 47 164 33 146Z" fill="#5c8e56" stroke="#3f7149" stroke-width="4"/>
    <path d="M35 91C29 54 60 42 81 49C98 16 137 43 135 66C162 70 165 97 149 109C121 102 125 121 98 112C76 130 44 122 35 91Z" fill="#80a964"/>
    <path d="M49 78Q50 57 70 58M93 48Q110 34 121 53" fill="none" stroke="#a5c47d" stroke-width="7" stroke-linecap="round"/>
    <circle cx="132" cy="130" r="5" fill="#c1d185"/><circle cx="45" cy="132" r="4" fill="#c1d185"/>`);
}
export function arcadeSvg(): string {
  return svg(120, 170, `<ellipse cx="60" cy="157" rx="55" ry="11" fill="#456a44" opacity=".22"/>
    <g stroke="#365b44" stroke-width="3" stroke-linejoin="round">
      <path d="M18 12H94L106 35V145L93 157H22L14 146V101L24 77Z" fill="#75995e"/>
      <path d="M94 12L106 35V145L93 157V99L83 78Z" fill="#547a4e"/>
      <path d="M18 12H94L91 39H20Z" fill="#f3d884"/>
      <path d="M26 46H84L80 91H23Z" fill="#d0dbae"/>
      <path d="M32 51H78L75 83H30Z" fill="#294b44"/>
      <path d="M23 91H80L94 108H15Z" fill="#c4d695"/>
      <path d="M15 108H94L93 153H22Z" fill="#8ead6d"/>
      <path d="M39 100V89" stroke="#365b44"/><circle cx="39" cy="88" r="5" fill="#e5a265"/>
      <ellipse cx="65" cy="99" rx="5" ry="3" fill="#f3d884"/><ellipse cx="79" cy="101" rx="5" ry="3" fill="#d9898b"/>
      <rect x="46" y="119" width="21" height="13" rx="3" fill="#365b44"/>
      <path d="M52 125H61" stroke="#f3d884"/>
    </g>
    <text x="56" y="25" text-anchor="middle" font-family="Trebuchet MS,sans-serif" font-size="9" font-weight="bold" fill="#365b44">PULO DO SAPO</text>
    <text x="56" y="35" text-anchor="middle" font-family="Trebuchet MS,sans-serif" font-size="6" fill="#547a4e">FLIPERAMA DO BREJO</text>
    <ellipse cx="53" cy="76" rx="15" ry="4" fill="#80b85c"/>
    <path d="M43 70Q40 58 48 60Q53 55 58 60Q66 58 63 70Z" fill="#c4d695"/>
    <circle cx="48" cy="62" r="2" fill="#fffbea"/><circle cx="58" cy="62" r="2" fill="#fffbea"/>`);
}
export function fireflyConsoleSvg(): string {
  return svg(84, 88, `<ellipse cx="42" cy="82" rx="34" ry="5" fill="#355c48" opacity=".2"/>
    <g stroke="#6c593f" stroke-width="2.5" stroke-linejoin="round">
      <path d="M17 66h50l-3 16H20Z" fill="#8e6e4b"/>
      <path d="M10 58h64v10H10Z" fill="#b9905e"/>
      <path d="M13 60h58" stroke="#e0bb7a"/>
    </g>
    <g stroke="#365b44" stroke-width="2.5" stroke-linejoin="round">
      <path d="M23 10h38l5 12-3 24H21l-3-24Z" fill="#a39369"/>
      <path d="M24 17h36l-3 24H27Z" fill="#264c48"/>
      <path d="M23 9h38l3 8H20Z" fill="#ebd78d"/>
      <path d="M20 44h44l7 12H13Z" fill="#c6b786"/>
      <circle cx="30" cy="50" r="3" fill="#e4d77c"/>
      <circle cx="54" cy="51" r="3" fill="#d9898b"/>
    </g>
    <text x="42" y="15" text-anchor="middle" font-family="Trebuchet MS,sans-serif" font-size="5.5" font-weight="bold" fill="#365b44">VAGALUMES</text>
    <circle cx="42" cy="28" r="8" fill="#e5e28f" opacity=".28"/><circle cx="42" cy="28" r="4" fill="#fff3a5"/><path d="m30 27-5-3m29 3 5-3M36 35l-3 3m15-3 3 3" stroke="#e7dea3" stroke-width="1.5"/>`);
}
export function lampSvg(): string {
  return svg(58, 125, `<ellipse cx="29" cy="117" rx="17" ry="6" fill="#355b44" opacity=".2"/>
    <path d="M22 114h14l-3-9h-8Z" fill="#52634f" stroke="#3d5548" stroke-width="2"/>
    <path d="M26 106V29h6v77Z" fill="#718368" stroke="#3d5548" stroke-width="2"/>
    <path d="M19 31h20l-3 21H22Z" fill="#fff1ba" stroke="#58745a" stroke-width="3"/>
    <path d="M16 31h26l-5-7H21Z" fill="#647b59" stroke="#3d5548" stroke-width="2"/>
    <path d="M25 24v-5h8v5" fill="#8a9a69" stroke="#3d5548" stroke-width="2"/>
    <path d="M22 44h14" stroke="#d6c77e" stroke-width="2"/>`);
}
export function lampGlowSvg(): string {
  return svg(480, 480, `<defs><radialGradient id="glow"><stop stop-color="#fff4bc" stop-opacity=".48"/><stop offset=".26" stop-color="#fce9ae" stop-opacity=".3"/><stop offset=".68" stop-color="#f7e3aa" stop-opacity=".1"/><stop offset="1" stop-color="#f7e3aa" stop-opacity="0"/></radialGradient></defs>
    <circle cx="240" cy="240" r="239" fill="url(#glow)"/><circle cx="240" cy="240" r="9" fill="#fff6c8" opacity=".9"/>`);
}
export function nightOverlaySvg(): string {
  return svg(1200, 800, `<rect width="1200" height="800" fill="#102841" fill-opacity=".44"/>`);
}
export function groundSvg(): string {
  let details = '';
  // Deterministic handmade scenery, no external assets or fonts.
  for (let i = 0; i < 165; i++) {
    const x = (i * 173 + 61) % 1190, y = (i * 113 + 35) % 790;
    details += `<path d="M${x} ${y}l-3 -6m3 6l4 -4" stroke="#8bab6b" stroke-width="2" opacity=".38" stroke-linecap="round"/>`;
  }
  for (const [x, y] of [[245, 433], [638, 281], [650, 670], [99, 336], [885, 665], [404, 167], [1090, 540], [407, 704]]) {
    for (let j = 0; j < 5; j++) details += `<g transform="translate(${x + j * 11},${y + (j % 2) * 12})"><path d="M0 0v10" stroke="#729458" stroke-width="2"/><circle r="5" fill="${j % 2 ? '#f5e5a2' : '#fff4db'}"/><circle r="2" fill="#d8ac56"/></g>`;
  }
  const stones = ROCKS.map(r => `<ellipse cx="${r.x}" cy="${r.y + 7}" rx="${r.rx + 7}" ry="${r.ry}" fill="#759065" opacity=".25"/><path d="M${r.x - r.rx} ${r.y}q-2 -${r.ry * 1.6} ${r.rx} -${r.ry * 1.4}q${r.rx} -3 ${r.rx} ${r.ry * 1.4}q-${r.rx} ${r.ry} -${r.rx * 2} 0Z" fill="#a0aaa0" stroke="#7b897f" stroke-width="3"/><path d="M${r.x - r.rx + 11} ${r.y - 9}q12 -17 29 -10" stroke="#c1c6b5" stroke-width="5" fill="none" stroke-linecap="round"/>`).join('');
  const benches = BENCHES.map(b => `<g transform="translate(${b.x},${b.y})"><ellipse cy="12" rx="75" ry="22" fill="#79905e" opacity=".2"/><path d="M-49 -4v22M49 -4v22" stroke="#536451" stroke-width="9"/><rect x="-65" y="-30" width="130" height="15" rx="5" fill="#b58e59" stroke="#856a44" stroke-width="3"/><rect x="-65" y="-10" width="130" height="21" rx="5" fill="#d0ad75" stroke="#856a44" stroke-width="3"/><path d="M-60 0H60" stroke="#b78f58" stroke-width="2"/></g>`).join('');
  return svg(1200, 800, `<defs><radialGradient id="grass"><stop stop-color="#c5dba0"/><stop offset="1" stop-color="#abc889"/></radialGradient><pattern id="grain" width="30" height="30" patternUnits="userSpaceOnUse"><circle cx="4" cy="6" r="1" fill="#789958" opacity=".15"/><circle cx="21" cy="20" r="1.2" fill="#f0efb7" opacity=".35"/></pattern><linearGradient id="water" x2="0" y2="1"><stop stop-color="#70bcb2"/><stop offset="1" stop-color="#a0d3b7"/></linearGradient></defs>
    <path fill="url(#grass)" d="M0 0h1200v800H0z"/><path fill="url(#grain)" d="M0 0h1200v800H0z"/>
    <path d="M-80 458Q125 430 322 470T658 456Q705 564 790 631T1204 726M450 840Q535 627 543 477T488 170" fill="none" stroke="#a7b57b" stroke-width="119" opacity=".35"/>
    <path d="M-80 450Q125 422 322 462T658 448Q705 556 790 623T1204 718M450 840Q535 619 543 469T488 162" fill="none" stroke="#e2d6a8" stroke-width="104"/>
    <ellipse cx="547" cy="464" rx="186" ry="134" fill="#e2d6a8"/>
    <ellipse cx="547" cy="464" rx="126" ry="88" fill="none" stroke="#c9be90" stroke-width="2" stroke-dasharray="8 12" opacity=".6"/>
    ${details}
    <ellipse cx="${POND.x}" cy="${POND.y + 7}" rx="${POND.rx + 19}" ry="${POND.ry + 16}" fill="#83a66a"/>
    <ellipse cx="${POND.x}" cy="${POND.y}" rx="${POND.rx + 9}" ry="${POND.ry + 9}" fill="#d0ce99"/>
    <ellipse cx="${POND.x}" cy="${POND.y}" rx="${POND.rx}" ry="${POND.ry}" fill="url(#water)" stroke="#69a694" stroke-width="4"/>
    <path d="M784 254Q799 233 832 226M1054 393Q1079 387 1090 371M768 326q-5 -12 0 -24" fill="none" stroke="#d5edc6" stroke-width="5" stroke-linecap="round" opacity=".65"/>
    ${[[842, 238], [1020, 352], [884, 399], [1080, 271]].map(([x, y], i) => `<g transform="translate(${x},${y}) rotate(${i * 30})"><ellipse cy="5" rx="31" ry="17" fill="#559b80" opacity=".3"/><path d="M0 0l25 -11a30 19 0 1 1 -9 -6Z" fill="#7faa62" stroke="#588b58" stroke-width="2"/><path d="M0 0l-15 8M0 0l-14 -9" stroke="#96be75" stroke-width="2"/>${i % 2 ? '<path d="M-8 -6Q-19 -28 0 -16Q14 -32 14 -9Q24 -9 8 0Q-1 5 -8 -6" fill="#f5c5b2"/><circle cx="4" cy="-7" r="4" fill="#f2da96"/>' : ''}</g>`).join('')}
    ${[[744, 368], [1040, 161], [1142, 331], [820, 447]].map(([x, y]) => `<g transform="translate(${x},${y})"><path d="M0 7L-8 -34M4 8L12 -44M-4 8L-20 -18" stroke="#688d54" stroke-width="4" stroke-linecap="round"/><path d="M12 -43l-1 -14M-8 -33l-4 -12" stroke="#92744c" stroke-width="7" stroke-linecap="round"/></g>`).join('')}
    ${stones}${benches}
    <g transform="translate(${SIGN.x},${SIGN.y})"><path d="M-36 -12v20M36 -12v20" stroke="#876e44" stroke-width="9"/><path d="M-78 -65Q0 -80 78 -65L73 -18Q0 -8 -73 -18Z" fill="#e8d5a1" stroke="#987949" stroke-width="4"/><text x="0" y="-42" text-anchor="middle" font-family="Trebuchet MS,sans-serif" font-weight="bold" font-size="17" fill="#546c45">PRAÇA DO BREJO</text><path d="M-25 -28H25" stroke="#b5a274" stroke-width="2"/></g>
    <g opacity=".22" fill="#638f50">${TREES.map(t => `<ellipse cx="${t.x + 20}" cy="${t.y + 5}" rx="${70 * t.scale}" ry="${25 * t.scale}"/>`).join('')}</g>`);
}
export function fishingDockSvg(): string {
  // Planks reach from the south shore into the pond; a rod rests against the last post.
  let planks = '';
  for (let i = 0; i < 7; i++) planks += `<path d="M14 ${14 + i * 12}h52v10H14Z" fill="${i % 2 ? '#b98f5e' : '#c79d68'}" stroke="#6c583e" stroke-width="2"/>`;
  return svg(80, 112, `<ellipse cx="40" cy="104" rx="36" ry="6" fill="#355c48" opacity=".18"/>
    <path d="M18 92v14M62 92v14M18 10v12M62 10v12" stroke="#6c583e" stroke-width="6" stroke-linecap="round"/>${planks}
    <path d="M66 18 78 2" stroke="#7a5d3c" stroke-width="3" stroke-linecap="round"/><path d="M78 2q4 26-2 40" fill="none" stroke="#f5f0dc" stroke-width="1"/>
    <circle cx="76" cy="42" r="3" fill="#e3675d" stroke="#294737" stroke-width="1.5"/>`);
}
export function shopStallSvg(): string {
  return svg(150, 150, `<ellipse cx="75" cy="140" rx="68" ry="9" fill="#355c48" opacity=".2"/>
    <g stroke="#6c583e" stroke-width="3" stroke-linejoin="round">
      <path d="M18 40v95M132 40v95" stroke-width="6"/>
      <path d="M12 92h126v42H12Z" fill="#c79d68"/><path d="M12 92h126v9H12Z" fill="#e0bb7a"/>
      <path d="M8 22h134l-6 26H14Z" fill="#fff4d4"/>
      ${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${14 + i * 21} 22h11l-1 26h-11Z" fill="#d76f6a" stroke="none"/>`).join('')}
      <path d="M14 48q10 10 20 0 10 10 21 0 10 10 20 0 10 10 21 0 10 10 20 0 10 10 21 0" fill="#fff4d4"/>
    </g>
    <rect x="34" y="4" width="82" height="18" rx="5" fill="#365b44"/>
    <text x="75" y="17" text-anchor="middle" font-family="Trebuchet MS,sans-serif" font-size="10" font-weight="bold" fill="#fff4d4">MERCADINHO</text>
    <g stroke="#294737" stroke-width="2"><circle cx="40" cy="84" r="9" fill="#79ad5e"/><path d="M58 76h22l-3 14H61Z" fill="#5f86b8"/><path d="M92 84q7-12 16 0Z" fill="#d76f6a"/><circle cx="118" cy="82" r="6" fill="#f6dc6e"/></g>
    <text x="75" y="122" text-anchor="middle" font-family="Trebuchet MS,sans-serif" font-size="9" fill="#5a442c">&#129712; MOSCAS AQUI</text>`);
}
export function tadpoleSvg(color: string): string {
  return svg(60, 40, `<path d="M26 20Q40 6 56 14Q48 20 56 26Q40 34 26 20Z" fill="${color}" opacity=".75" stroke="#294737" stroke-width="2" stroke-linejoin="round"/>
    <ellipse cx="18" cy="20" rx="14" ry="12" fill="${color}" stroke="#294737" stroke-width="2.5"/>
    <ellipse cx="18" cy="25" rx="8" ry="4" fill="#fffbea" opacity=".35"/>
    <circle cx="12" cy="16" r="4" fill="#fffbea"/><circle cx="11" cy="16" r="2.2" fill="#233d31"/><circle cx="10.4" cy="15" r=".8" fill="#fff"/>
    <path d="M8 23q3 2 6 0" fill="none" stroke="#294737" stroke-width="1.5" stroke-linecap="round"/>`);
}
export function tocaGroundSvg(): string {
  // A burrow dug under the pond bank: earthen walls, a plank floor and a round window.
  let planks = '';
  for (let y = 300; y < 770; y += 34) planks += `<path d="M230 ${y}H970" stroke="#a47c52" stroke-width="2"/>`;
  for (let i = 0; i < 40; i++) planks += `<path d="M${250 + (i * 137) % 700} ${300 + Math.floor(i / 3) * 34}v34" stroke="#a47c52" stroke-width="2"/>`;
  return svg(1200, 800, `<rect width="1200" height="800" fill="#5e4632"/>
    <ellipse cx="600" cy="420" rx="560" ry="420" fill="#6f5339"/>
    <path d="M200 120Q600 30 1000 120V300H200Z" fill="#c9a77a"/><path d="M200 120Q600 30 1000 120" fill="none" stroke="#8a6a46" stroke-width="10"/>
    <path d="M200 290H1000" stroke="#8a6a46" stroke-width="8"/>
    <circle cx="420" cy="180" r="52" fill="#a8d4dc" stroke="#7a5c3c" stroke-width="12"/><path d="M420 128v104M368 180h104" stroke="#7a5c3c" stroke-width="6"/>
    <path d="M380 205q40-30 80 0" fill="none" stroke="#6faf7a" stroke-width="6"/>
    <rect x="230" y="300" width="740" height="462" fill="#c79d68"/>${planks}
    <rect x="230" y="300" width="740" height="462" fill="none" stroke="#7a5c3c" stroke-width="6"/>
    <path d="M540 800V752q60-50 120 0V800Z" fill="#3e2c1e" stroke="#7a5c3c" stroke-width="6"/>
    <g fill="#80a964"><circle cx="760" cy="150" r="10"/><circle cx="790" cy="140" r="7"/><circle cx="820" cy="160" r="9"/></g>
    <path d="M740 150q40 30 100 0" fill="none" stroke="#5c8e56" stroke-width="4"/>`);
}
export function furnitureSvg(id: string): string {
  const s = '#5a442c';
  switch (id) {
    case 'rug': return svg(220, 110, `<ellipse cx="110" cy="70" rx="104" ry="38" fill="#7fb06a" stroke="${s}" stroke-width="3"/><ellipse cx="110" cy="70" rx="74" ry="25" fill="#a5c47d"/><path d="M60 70q50-30 100 0" fill="none" stroke="#5c8e56" stroke-width="4"/>`);
    case 'mushroom': return svg(110, 110, `<ellipse cx="55" cy="100" rx="40" ry="8" fill="#000" opacity=".15"/><path d="M45 50h20v50H45Z" fill="#f1e3c4" stroke="${s}" stroke-width="3"/><path d="M8 52Q12 8 55 8t47 44Z" fill="#d76f6a" stroke="${s}" stroke-width="3"/><g fill="#fffbea"><circle cx="35" cy="30" r="7"/><circle cx="62" cy="22" r="6"/><circle cx="80" cy="38" r="5"/></g>`);
    case 'lamp': return svg(70, 140, `<ellipse cx="35" cy="132" rx="22" ry="6" fill="#000" opacity=".15"/><path d="M33 40v90h4V40Z" fill="${s}"/><path d="M14 46q21-50 42 0Z" fill="#c9a264" stroke="${s}" stroke-width="3"/><circle cx="35" cy="50" r="9" fill="#fff3a5"/><circle cx="35" cy="50" r="18" fill="#fff3a5" opacity=".3"/>`);
    case 'sofa': return svg(190, 110, `<ellipse cx="95" cy="102" rx="84" ry="8" fill="#000" opacity=".15"/><path d="M14 40Q95 0 176 40V96H14Z" fill="#6f9a52" stroke="${s}" stroke-width="3"/><path d="M30 62h130v34H30Z" fill="#8fbf6a" stroke="${s}" stroke-width="3"/><path d="M95 14v48" stroke="#4f7a3d" stroke-width="3"/>`);
    case 'plant': return svg(80, 120, `<ellipse cx="40" cy="112" rx="26" ry="6" fill="#000" opacity=".15"/><path d="M20 72h40l-6 40H26Z" fill="#c4774f" stroke="${s}" stroke-width="3"/><path d="M40 72Q20 40 8 46M40 72Q40 20 46 10M40 72q24-30 30-22" fill="none" stroke="#5c8e56" stroke-width="7" stroke-linecap="round"/>`);
    case 'painting': return svg(120, 100, `<rect x="8" y="8" width="104" height="76" fill="#a8d4dc" stroke="#8a6a46" stroke-width="8"/><ellipse cx="60" cy="62" rx="38" ry="12" fill="#6faf7a"/><circle cx="86" cy="30" r="8" fill="#f6dc6e"/><path d="M8 92h104" stroke="#000" opacity=".15" stroke-width="6"/>`);
    case 'radio': return svg(100, 100, `<ellipse cx="50" cy="92" rx="34" ry="6" fill="#000" opacity=".15"/><path d="M16 40q34-36 68 0v48H16Z" fill="#e8b98a" stroke="${s}" stroke-width="3"/><circle cx="38" cy="62" r="13" fill="#7a5c3c"/><circle cx="68" cy="56" r="5" fill="#d76f6a"/><circle cx="68" cy="72" r="5" fill="#6f9a52"/><path d="M70 10l10-8" stroke="${s}" stroke-width="3"/>`);
    default: return svg(10, 10, '');
  }
}
