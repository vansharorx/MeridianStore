// watch.js - draws a realistic watch as an SVG picture.
// Colors come from CSS variables (--case, --strap, --dial). Shine and shadows use the
// gradients defined at the top of index.html.
// V3: the style of each watch (chrono, diver, field, moon, dress, pilot) is no longer a hardcoded
// id -> style map. Every product now has its own "style" field and "dial" color in the database,
// so a watch added from the admin panel is drawn by this same code.

const VIEWS = ['0 0 200 300', '42 92 116 116', '108 100 82 100']; // full watch, dial close-up, crown close-up
const STYLE_NAMES = ['chrono', 'diver', 'field', 'moon', 'dress', 'pilot'];
const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

// Style of a product: its own "style" field (fallback: guess from the category)
function watchStyle(product) {
  if (STYLE_NAMES.includes(product.style)) return product.style;
  return { Dress: 'dress', Sport: 'diver', Field: 'field' }[product.category] || 'dress';
}

// Real time as angles (degrees) for the three hands. Used so every watch shows the current time.
function clockAngles() {
  const now = new Date();
  const seconds = now.getSeconds() + now.getMilliseconds() / 1000;
  const minutes = now.getMinutes() + seconds / 60;
  const hours = (now.getHours() % 12) + minutes / 60;
  return { h: hours * 30, m: minutes * 6, s: seconds * 6, sec: seconds };
}

// Point on a circle around the dial centre (100,150); angle 0 = 12 o'clock
function polar(radius, degrees) {
  const rad = (degrees * Math.PI) / 180;
  return [100 + radius * Math.sin(rad), 150 - radius * Math.cos(rad)];
}

// 0 (dark) to 255 (light): decides if hands and text on the dial should be dark or light
function brightness(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000;
}

// ---------- Strap ----------
function strapTexture(kind, top) {
  if (kind !== 'Metal' && kind !== 'Rubber') kind = 'Leather'; // custom strap names from the admin look like leather
  const y0 = top ? 8 : 204;
  let svg = '';
  if (kind === 'Metal') {
    for (let y = y0 - 4; y < y0 + 92; y += 12) svg += `<path d="M73 ${y}H127" stroke="#000" stroke-opacity=".45" />`;
    svg += `<path d="M89 ${top ? 0 : 196}v104M111 ${top ? 0 : 196}v104" stroke="#000" stroke-opacity=".35" />`;
    svg += `<rect x="73" y="${top ? 0 : 196}" width="54" height="104" fill="url(#linkShade)" />`;
    return svg;
  }
  if (kind === 'Rubber') {
    for (let y = y0 - 4; y < y0 + 90; y += 5) svg += `<path d="M74 ${y}H126" stroke="#fff" stroke-opacity=".07" />`;
  }
  // Leather and Rubber: staggered perforation holes
  for (let row = 0; row < 8; row++) {
    for (const x of [90, 100, 110]) {
      const y = y0 + row * 11 + (x === 100 ? 5 : 0);
      svg += `<circle cx="${x}" cy="${y}" r="1.9" fill="#000" fill-opacity=".55" /><circle cx="${x}" cy="${y + 0.5}" r="1.9" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width=".5" />`;
    }
  }
  if (kind === 'Leather') {
    const a = top ? 0 : 196,
      b = top ? 104 : 300;
    svg += `<path d="M78 ${a}L77 ${b}M122 ${a}L123 ${b}" stroke="#f3e6c8" stroke-opacity=".6" stroke-width="1" stroke-dasharray="3.5 2.5" />`;
  }
  return svg;
}

function strapSvg(kind, top) {
  const shape = top ? 'M75 0H125L129 108H71Z' : 'M71 192H129L125 300H75Z';
  return `<path class="strap" d="${shape}" />${strapTexture(kind, top)}
          <path d="${shape}" fill="url(#strapShade)" /><path d="${shape}" fill="url(#strapFade)" />`;
}

// ---------- Case ----------
function lugsSvg() {
  let svg = '';
  for (const [x, y] of [
    [64, 82],
    [122, 82],
    [64, 184],
    [122, 184],
  ])
    svg += `<rect x="${x}" y="${y}" width="14" height="34" rx="5" />`;
  return svg;
}

function pushersSvg(style) {
  // crown at 3 o'clock, plus two pushers for chronographs
  let svg = `<rect class="case" x="163" y="140" width="15" height="20" rx="3" /><rect x="163" y="140" width="15" height="20" rx="3" fill="url(#metalBand)" />
    <path d="M168 141V159M171 141V159M174 141V159" stroke="#000" stroke-opacity=".35" />`;
  if (style === 'chrono') {
    for (const angle of [58, 122]) {
      const [x, y] = polar(62, angle);
      const turn = angle - 90;
      svg += `<g transform="translate(${x} ${y}) rotate(${turn})"><rect class="case" x="-2" y="-3.6" width="12" height="7.2" rx="1.5" /><rect x="-2" y="-3.6" width="12" height="7.2" rx="1.5" fill="url(#metalBand)" /></g>`;
    }
  }
  return svg;
}

function caseSvg(style) {
  let svg = `
      <circle class="case" cx="100" cy="150" r="65" filter="url(#caseShadow)" />
      <circle cx="100" cy="150" r="65" fill="url(#metalBand)" />
      <circle cx="100" cy="150" r="65" fill="url(#caseMetal)" />
      <circle cx="100" cy="150" r="63.5" fill="none" stroke="url(#bevel)" stroke-width="1.6" />`;
  if (style === 'diver' || style === 'chrono') {
    // dark bezel insert with minute marks and a bright pip at 12
    svg += `<circle cx="100" cy="150" r="59" fill="#101216" />
      <circle cx="100" cy="150" r="55.5" fill="none" stroke="#f4f4f0" stroke-opacity=".85" stroke-width="3.4" stroke-dasharray="1 4.8" stroke-dashoffset=".5" />
      <circle cx="100" cy="150" r="59" fill="none" stroke="url(#bevel)" stroke-width="1" />
      <circle cx="100" cy="93.500" r="2.800" fill="${style === 'diver' ? '#e8ffd6' : '#e4572e'}" />`;
  } else {
    svg += `<circle class="case" cx="100" cy="150" r="58" /><circle cx="100" cy="150" r="58" fill="url(#metalBand)" opacity=".8" /><circle cx="100" cy="150" r="56" fill="none" stroke="url(#bevel)" stroke-width="1.4" />`;
  }
  return svg + '<circle cx="100" cy="150" r="52" fill="#000" opacity=".6" />';
}

// ---------- Dial ----------
function subdial(x, y, ink, ticks) {
  const hand = polar(7, ticks);
  return `<circle cx="${x}" cy="${y}" r="11" fill="#000" fill-opacity=".25" stroke="${ink}" stroke-opacity=".55" stroke-width=".7" />
    <circle cx="${x}" cy="${y}" r="9" fill="none" stroke="${ink}" stroke-opacity=".7" stroke-width="1.6" stroke-dasharray=".4 4.2" />
    <path d="M${x} ${y}L${x + hand[0] - 100} ${y + hand[1] - 150}" stroke="${ink}" stroke-width="1" stroke-linecap="round" /><circle cx="${x}" cy="${y}" r="1.1" fill="${ink}" />`;
}

function dialSvg(style, light) {
  const ink = light ? '#1b1b1b' : '#f4f4ee';
  let svg = `
      <circle class="dial" cx="100" cy="150" r="50.5" />
      <circle cx="100" cy="150" r="25" fill="none" stroke="#fff" stroke-opacity=".07" stroke-width="50" stroke-dasharray=".7 2.4" />
      <circle cx="100" cy="150" r="50.5" fill="url(#dialShade)" />
      <circle cx="100" cy="150" r="47.500" fill="none" stroke="${ink}" stroke-opacity=".75" stroke-width="2.600" stroke-dasharray=".5 4.42" stroke-dashoffset=".25" />`;

  const numeric = style === 'dress' || style === 'moon' || style === 'pilot';
  if (numeric) {
    for (let h = 0; h < 12; h++) {
      const [x, y] = polar(style === 'pilot' ? 38 : 37, h * 30);
      const text = style === 'pilot' ? (h === 0 ? 12 : h) : ROMAN[h];
      const family = style === 'pilot' ? 'Arial, sans-serif' : 'Georgia, serif';
      svg += `<text x="${x}" y="${y + 2.8}" text-anchor="middle" font-family="${family}" font-weight="${style === 'pilot' ? 700 : 400}" font-size="${style === 'pilot' ? 9.5 : 6.5}" fill="${ink}">${text}</text>`;
    }
  } else {
    // applied hour bars
    svg += `<circle cx="100" cy="150" r="41.500" fill="none" stroke="${style === 'diver' ? '#e9f3d8' : ink}" stroke-width="7" stroke-dasharray="2.400 19.330" stroke-dashoffset="1.200" />`;
    if (style === 'field') {
      for (const h of [0, 3, 6, 9]) {
        const [x, y] = polar(36, h * 30);
        svg += `<circle class="dial" cx="${x}" cy="${y}" r="7" /><text x="${x}" y="${y + 3.8}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="11" fill="${ink}">${h === 0 ? 12 : h}</text>`;
      }
    }
  }

  if (style === 'chrono') {
    svg += subdial(76, 150, ink, 200) + subdial(124, 150, ink, 40) + subdial(100, 176, ink, 300);
    svg += `<text x="100" y="128" text-anchor="middle" font-family="Georgia, serif" font-size="5" letter-spacing="1.400" fill="${ink}" opacity=".9">MERIDIAN</text>`;
  } else {
    svg += `<text x="100" y="${numeric ? 132 : 126}" text-anchor="middle" font-family="Georgia, serif" font-size="5.200" letter-spacing="1.400" fill="${ink}" opacity=".9">MERIDIAN</text>
      <text x="100" y="${style === 'moon' ? 0 : numeric ? 172 : 174}" text-anchor="middle" font-family="Arial, sans-serif" font-size="3" letter-spacing=".8" fill="${ink}" opacity=".7">AUTOMATIC</text>`;
  }
  if (style === 'moon') {
    svg += `<circle cx="100" cy="162" r="9.500" fill="#0b1020" stroke="#d9b45a" stroke-width=".8" /><circle cx="103" cy="162" r="5.500" fill="#f3dfa2" /><circle cx="99" cy="159.500" r="5" fill="#0b1020" /><circle cx="96" cy="165" r=".7" fill="#f3dfa2" /><circle cx="105" cy="158" r=".6" fill="#f3dfa2" />`;
  }
  if (style === 'dress' || style === 'diver') {
    svg += `<rect x="117" y="146" width="12" height="9" fill="#fafafa" stroke="#555" stroke-width=".7" /><text x="123" y="153" text-anchor="middle" font-family="Arial, sans-serif" font-size="6" fill="#111">15</text>`;
  }
  return svg;
}

// ---------- Hands ----------
// V3: hour and minute hands show the REAL time (animations.js moves them every second).
// The second hand sweeps with a CSS animation that starts at the real second.
function handsSvg(light) {
  const hand = light ? '#16181d' : '#f6f6f0';
  const edge = light ? '#fff' : '#000';
  const lume = light ? '#16181d' : '#d8ecc0';
  const t = clockAngles();
  return `
      <g filter="url(#handShadow)">
        <g class="hand-h" transform="rotate(${t.h.toFixed(1)} 100 150)"><path d="M100 157L97.500 147L100 116L102.500 147Z" fill="${hand}" stroke="${edge}" stroke-opacity=".5" stroke-width=".5" /><path d="M100 146L99 141L100 124L101 141Z" fill="${lume}" /></g>
        <g class="hand-m" transform="rotate(${t.m.toFixed(1)} 100 150)"><path d="M100 158L98.500 147L100 103L101.500 147Z" fill="${hand}" stroke="${edge}" stroke-opacity=".5" stroke-width=".5" /><path d="M100 146L99.400 141L100 112L100.600 141Z" fill="${lume}" /></g>
        <g class="second-hand" style="transform:rotate(${t.s.toFixed(1)}deg);animation-delay:-${t.sec.toFixed(2)}s" stroke="#e4572e" stroke-width="1.100" stroke-linecap="round">
          <line x1="100" y1="167" x2="100" y2="101" /><circle cx="100" cy="116" r="1.800" fill="#e4572e" stroke="none" />
        </g>
        <circle cx="100" cy="150" r="3.200" fill="${hand}" stroke="#000" stroke-opacity=".4" stroke-width=".6" />
        <circle cx="100" cy="150" r="1.100" fill="#e4572e" />
      </g>`;
}

// Put all the parts together. 'choices' is e.g. { Case: 'Gold', Strap: 'Leather' }
// view: 0 = full watch, 1 = dial close-up, 2 = crown close-up
function watchSVG(product, choices, view) {
  const caseColor = findOption(product, choices, 'Case').color;
  const strapOption = findOption(product, choices, 'Strap');
  const dialColor = product.dial || '#1f2a44';
  const style = watchStyle(product);
  const light = brightness(dialColor) > 150;
  const css = `--case:${caseColor};--strap:${strapOption.color};--dial:${dialColor}`;
  const lugs = lugsSvg();

  return `
    <svg class="watch" viewBox="${VIEWS[view || 0]}" style="${css}">
      ${strapSvg(strapOption.name, true)}
      ${strapSvg(strapOption.name, false)}
      <g class="case">${lugs}</g><g fill="url(#metalBand)">${lugs}</g><g fill="url(#bevel)" opacity=".5">${lugs}</g>
      ${pushersSvg(style)}
      ${caseSvg(style)}
      ${dialSvg(style, light)}
      ${handsSvg(light)}
      <circle cx="100" cy="150" r="51" fill="url(#glassShine)" />
      <path d="M62 124Q100 98 138 124Q100 110 62 124Z" fill="#fff" opacity=".2" />
    </svg>`;
}

// ---------- Hero watch: built in separate layers so it can "open up" while you scroll ----------
// Layers (bottom to top): brace, case, mov (the machine), rotor, dial, hands, bezel.
// app.js moves, scales and fades each layer (class L-<name>) based on scroll progress.
function heroWatchSVG() {
  const P = (r, deg) => {
    const a = (deg * Math.PI) / 180;
    return [(200 + r * Math.sin(a)).toFixed(1), (200 - r * Math.cos(a)).toFixed(1)];
  };
  const oct = (r) => Array.from({ length: 8 }, (_, k) => P(r, 22.5 + k * 45).join(',')).join(' ');

  // bracelet
  let links = '';
  for (let y = -110; y < 620; y += 52) {
    for (const [x, w, hi] of [
      [112, 38, 0],
      [154, 92, 1],
      [250, 38, 0],
    ]) {
      links += `<rect x="${x}" y="${y}" width="${w}" height="46" rx="8" fill="#a9afb6" /><rect x="${x}" y="${y}" width="${w}" height="46" rx="8" fill="url(#metalBand)" />`;
      if (hi)
        links += `<rect x="${x + 6}" y="${y + 4}" width="${w - 12}" height="14" rx="6" fill="#fff" opacity=".28" />`;
    }
  }

  // one toothed gear with spokes and a ruby jewel in the middle; JS spins it (class gear)
  const gear = (cx, cy, r, teeth, speed, fill) => {
    let d = '';
    const step = (2 * Math.PI) / teeth;
    for (let i = 0; i < teeth; i++) {
      for (const [rr, off] of [
        [r, 0],
        [r + 4.5, 0.18],
        [r + 4.5, 0.42],
        [r, 0.6],
      ]) {
        const a = (i + off) * step;
        d += (d ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(1) + ' ' + (cy + rr * Math.sin(a)).toFixed(1);
      }
    }
    return `<g class="gear" data-cx="${cx}" data-cy="${cy}" data-sp="${speed}">
      <path d="${d}Z" fill="${fill}" stroke="#5a431a" stroke-width=".8" />
      <circle cx="${cx}" cy="${cy}" r="${r * 0.66}" fill="#2b2216" opacity=".6" />
      <path d="M${cx - r * 0.66} ${cy}H${cx + r * 0.66}M${cx} ${cy - r * 0.66}V${cy + r * 0.66}" stroke="${fill}" stroke-width="${Math.max(2.5, r * 0.14)}" />
      <circle cx="${cx}" cy="${cy}" r="${r * 0.3}" fill="${fill}" stroke="#5a431a" stroke-width=".6" />
      <circle cx="${cx}" cy="${cy}" r="3" fill="#c4213a" stroke="#f1d27a" stroke-width="1.400" /></g>`;
  };

  // balance wheel with hairspring (swings back and forth by CSS)
  let spiral = '';
  for (let i = 0; i <= 160; i++) {
    const a = (i / 160) * 10 * Math.PI,
      r = 3 + (i / 160) * 21;
    spiral += (i ? 'L' : 'M') + (262 + r * Math.cos(a)).toFixed(1) + ' ' + (240 + r * Math.sin(a)).toFixed(1);
  }
  let spokes = '';
  for (let k = 0; k < 3; k++)
    spokes += `<path d="M262 240L${(262 + 33 * Math.cos((k * 120 * Math.PI) / 180)).toFixed(1)} ${(240 + 33 * Math.sin((k * 120 * Math.PI) / 180)).toFixed(1)}" stroke="#e0b25a" stroke-width="3" />`;
  const balance = `<g class="balance"><circle cx="262" cy="240" r="33" fill="none" stroke="#e0b25a" stroke-width="5" /><circle cx="262" cy="240" r="33" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1" />${spokes}<path d="${spiral}" fill="none" stroke="#cfd5de" stroke-width="1" /><circle cx="262" cy="240" r="4" fill="#c4213a" stroke="#f1d27a" stroke-width="1.400" /></g>`;

  // bridges along the rim of the movement, with screws at both ends
  const bridge = (a, b) => {
    const s = P(106, a),
      e = P(106, b);
    return `<path d="M${s.join(' ')}A106 106 0 0 1 ${e.join(' ')}" fill="none" stroke="#7f858e" stroke-width="13" stroke-linecap="round" /><path d="M${s.join(' ')}A106 106 0 0 1 ${e.join(' ')}" fill="none" stroke="#dfe3e8" stroke-width="3" stroke-linecap="round" opacity=".7" />
      <circle cx="${s[0]}" cy="${s[1]}" r="3.500" fill="#2d4b8f" /><circle cx="${e[0]}" cy="${e[1]}" r="3.500" fill="#2d4b8f" />`;
  };

  const num = (t, x, y, s) =>
    `<text x="${x}" y="${y}" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="${s}" fill="#e8ecf2" stroke="#0a1948" stroke-width=".8" filter="url(#hShadow)">${t}</text>`;
  let marks = '';
  for (let h = 1; h < 12; h++) {
    if (h % 3 === 0 || h === 4) continue;
    marks += `<g transform="rotate(${h * 30} 200 200)"><rect x="194.500" y="84" width="11" height="40" fill="#e8ecf2" /><rect x="194.500" y="84" width="5" height="40" fill="#fff" opacity=".7" /><rect x="200" y="84" width="5.500" height="40" fill="#6d7a96" opacity=".6" /></g>`;
  }
  const t = clockAngles();
  const hand = (cls, deg, len, wid) =>
    `<g class="${cls}" transform="rotate(${deg.toFixed(1)} 200 200)"><rect x="${200 - wid / 2}" y="${200 - len}" width="${wid}" height="${len + 22}" fill="#e6eaf0" stroke="#59627a" stroke-width=".8" /><rect x="${200 - wid / 2 + 2}" y="${210 - len}" width="${wid - 4}" height="${len - 22}" fill="#c9dcff" opacity=".55" /><rect x="${200 - wid / 2}" y="${200 - len}" width="${wid / 2}" height="${len + 22}" fill="#fff" opacity=".55" /></g>`;
  let screws = '';
  for (let k = 0; k < 8; k++) {
    const [x, y] = P(153, k * 45);
    screws += `<circle cx="${x}" cy="${y}" r="8" fill="#8e949b" stroke="#e8ebee" stroke-width="1.200" /><path d="M${x - 5.5} ${y}H${+x + 5.5}" stroke="#3a3f45" stroke-width="2" transform="rotate(${k * 45 + 35} ${x} ${y})" />`;
  }

  return `
    <svg class="hero-svg" viewBox="0 -100 400 700" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="hDial" cx=".4" cy=".35" r=".85"><stop offset="0" stop-color="#3a62cc" /><stop offset=".6" stop-color="#1b3f9c" /><stop offset="1" stop-color="#0a1d5a" /></radialGradient>
        <radialGradient id="hPlate" cx=".4" cy=".35" r=".9"><stop offset="0" stop-color="#a3aab3" /><stop offset="1" stop-color="#4b5058" /></radialGradient>
        <linearGradient id="hGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4dc98" /><stop offset=".5" stop-color="#c99a3d" /><stop offset="1" stop-color="#8a6420" /></linearGradient>
        <filter id="hShadow" filterUnits="userSpaceOnUse" x="0" y="-100" width="400" height="700"><feDropShadow dx="1.500" dy="3" stdDeviation="2" flood-opacity=".55" /></filter>
        <filter id="hCase" filterUnits="userSpaceOnUse" x="-40" y="-140" width="480" height="780"><feDropShadow dx="0" dy="14" stdDeviation="14" flood-opacity=".6" /></filter>
      </defs>

      <g class="L L-brace">${links}</g>

      <g class="L L-case">
        <rect x="366" y="176" width="30" height="48" rx="7" fill="#b3b9c0" /><rect x="366" y="176" width="30" height="48" rx="7" fill="url(#metalBand)" /><path d="M373 178V222M380 178V222M387 178V222" stroke="#2b2f35" stroke-opacity=".5" stroke-width="2" />
        <polygon points="${oct(182)}" fill="#bfc4ca" filter="url(#hCase)" /><polygon points="${oct(182)}" fill="url(#metalBand)" /><polygon points="${oct(182)}" fill="url(#caseMetal)" />
        <polygon points="${oct(182)}" fill="none" stroke="#f5f7f9" stroke-width="2" opacity=".8" />
        <circle cx="200" cy="200" r="127" fill="#0d0f13" />
      </g>

      <g class="L L-mov">
        <circle cx="200" cy="200" r="124" fill="url(#hPlate)" />
        <circle cx="200" cy="200" r="62" fill="none" stroke="#fff" stroke-opacity=".09" stroke-width="124" stroke-dasharray="1 3.300" />
        <circle cx="200" cy="200" r="116" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="1.500" stroke-dasharray="3 5" />
        ${gear(158, 168, 34, 28, 1, 'url(#hGold)')}${gear(222, 148, 22, 18, -1.55, 'url(#hGold)')}${gear(205, 214, 26, 22, -1.3, 'url(#hGold)')}${gear(148, 236, 16, 12, 2.1, 'url(#hGold)')}
        ${balance}
        ${bridge(-62, 12)}${bridge(128, 215)}
      </g>

      <g class="L L-rotor">
        <path d="M200 200L${P(119, 180).join(' ')}A119 119 0 0 1 ${P(119, 0).join(' ')}Z" fill="url(#hGold)" stroke="#6b4c16" stroke-width="1.500" filter="url(#hShadow)" />
        <path d="M200 200L${P(119, 180).join(' ')}A119 119 0 0 1 ${P(119, 0).join(' ')}Z" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1" stroke-dasharray="2 3" transform="translate(0 0)" />
        <text transform="rotate(-90 200 200)" x="200" y="140" text-anchor="middle" font-family="Georgia, serif" font-size="9" letter-spacing="3" fill="#5a3f10">MERIDIAN · AUTOMATIC</text>
        <circle cx="200" cy="200" r="11" fill="#d7dce4" stroke="#6b4c16" /><circle cx="200" cy="200" r="4" fill="#c4213a" />
      </g>

      <g class="L L-dial">
        <circle cx="200" cy="200" r="124" fill="url(#hDial)" />
        <circle cx="200" cy="200" r="62" fill="none" stroke="#9db8ff" stroke-opacity=".14" stroke-width="124" stroke-dasharray="1.100 2.700" />
        <circle cx="200" cy="200" r="62" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="124" stroke-dasharray="1 5.100" />
        <circle cx="200" cy="200" r="118" fill="none" stroke="#e6ecfa" stroke-opacity=".6" stroke-width="3" stroke-dasharray="1.200 11.570" />
        ${marks}
        ${num('XII', 200, 130, 38)}${num('III', 288, 212, 32)}${num('VI', 200, 292, 38)}${num('IX', 112, 212, 32)}
        <rect x="258" y="238" width="32" height="24" rx="3" fill="#f4f6fa" stroke="#9aa3b5" /><text x="274" y="256" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="17" fill="#10131a">8</text>
      </g>

      <g class="L L-hands" filter="url(#hShadow)">
        ${hand('hero-h', t.h, 74, 14)}${hand('hero-m', t.m, 112, 11)}
        <g class="hero-s" transform="rotate(${t.s.toFixed(1)} 200 200)"><line x1="200" y1="236" x2="200" y2="78" stroke="#dfe6f6" stroke-width="1.800" /></g>
        <circle cx="200" cy="200" r="11" fill="#d7dce4" stroke="#6d7a96" /><circle cx="200" cy="200" r="4" fill="#2a3350" />
        <path d="M92 150Q200 60 308 150Q200 108 92 150Z" fill="#fff" opacity=".13" />
      </g>

      <g class="L L-bezel">
        <path fill-rule="evenodd" fill="#9ea4ab" d="M${oct(154).replace(/ /g, 'L')}ZM73 200a127 127 0 1 0 254 0a127 127 0 1 0 -254 0Z" />
        <path fill-rule="evenodd" fill="url(#metalBand)" opacity=".7" d="M${oct(154).replace(/ /g, 'L')}ZM73 200a127 127 0 1 0 254 0a127 127 0 1 0 -254 0Z" />
        <polygon points="${oct(154)}" fill="none" stroke="url(#bevel)" stroke-width="3" />
        <circle cx="200" cy="200" r="127" fill="none" stroke="#10131a" stroke-width="2" />
        ${screws}
      </g>
    </svg>`;
}

// ---------- Craftsmanship icons (all three are animated by CSS) ----------
function craftIcon(kind) {
  const defs =
    '<defs><linearGradient id="cgGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4dc98" /><stop offset=".5" stop-color="#c99a3d" /><stop offset="1" stop-color="#8a6420" /></linearGradient></defs>';
  const cog = (cx, cy, r, n, cls, secs) => {
    let d = '';
    const step = (2 * Math.PI) / n;
    for (let i = 0; i < n; i++) {
      for (const [rr, off] of [
        [r, 0],
        [r + 6, 0.18],
        [r + 6, 0.42],
        [r, 0.6],
      ]) {
        const a = (i + off) * step;
        d += (d ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(1) + ' ' + (cy + rr * Math.sin(a)).toFixed(1);
      }
    }
    return `<g class="spin ${cls}" style="transform-origin:${cx}px ${cy}px;animation-duration:${secs}s">
      <path d="${d}Z" fill="url(#cgGold)" stroke="#6b4c16" stroke-width="1.200" />
      <circle cx="${cx}" cy="${cy}" r="${r * 0.68}" fill="#3a2d16" opacity=".55" />
      <path d="M${cx - r * 0.68} ${cy}H${cx + r * 0.68}M${cx} ${cy - r * 0.68}V${cy + r * 0.68}" stroke="url(#cgGold)" stroke-width="${r * 0.16}" />
      <circle cx="${cx}" cy="${cy}" r="${r * 0.3}" fill="url(#cgGold)" stroke="#6b4c16" /><circle cx="${cx}" cy="${cy}" r="${r * 0.12}" fill="#c4213a" /></g>`;
  };
  if (kind === 'gear') {
    return `<svg viewBox="0 0 200 200">${defs}${cog(70, 104, 46, 20, '', 9)}${cog(146, 76, 30, 13, 'rev', 5.6)}${cog(128, 150, 22, 10, 'rev', 4.1)}</svg>`;
  }
  if (kind === 'balance') {
    let spiral = '';
    for (let i = 0; i <= 200; i++) {
      const a = (i / 200) * 12 * Math.PI,
        r = 5 + (i / 200) * 48;
      spiral += (i ? 'L' : 'M') + (100 + r * Math.cos(a)).toFixed(1) + ' ' + (100 + r * Math.sin(a)).toFixed(1);
    }
    let spokes = '';
    for (let k = 0; k < 3; k++)
      spokes += `<line x1="100" y1="100" x2="${(100 + 70 * Math.cos((k * 120 * Math.PI) / 180)).toFixed(1)}" y2="${(100 + 70 * Math.sin((k * 120 * Math.PI) / 180)).toFixed(1)}" stroke="#d4a64a" stroke-width="6" />`;
    return `<svg viewBox="0 0 200 200">${defs}<g class="swing" style="transform-origin:100px 100px"><circle cx="100" cy="100" r="70" fill="none" stroke="url(#cgGold)" stroke-width="11" />${spokes}<path d="${spiral}" fill="none" stroke="#7d8590" stroke-width="1.400" /><circle cx="100" cy="100" r="8" fill="#c4213a" stroke="#f1d27a" stroke-width="2.500" /></g></svg>`;
  }
  return '<span class="sheen"></span>'; // stainless steel: a light sweep over a brushed disc
}
