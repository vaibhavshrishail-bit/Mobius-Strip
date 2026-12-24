// Hand-drawn glyphs for realms, stops and house sigils. All original, 24x24.
const LINE = {
  share: '<path d="M12 15V3.500M7.500 8L12 3.500 16.500 8M5 12v7.500a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V12"/>',
  weirwood: '<path d="M12 21V8m-6 13h12M4 9l8 6 8-6M7 4l5 5 5-5M3 5l1 4 4-1m8 0 4 1 1-4M12 3v4"/>',
  dune: '<path d="M2 17Q13 15 17 6l5 11H2zm15-11-3 11"/><circle cx="6" cy="7" r="3"/>',
  wand: '<path d="M3 19 13 9l2 2L5 21zM10 12l2 2M18 2l1.2 3.8L23 7l-3.8 1.2L18 12l-1.2-3.8L13 7l3.8-1.2zM6 3v5M3.5 5.5h5M18 16v4m-2-2h4"/>',
  drill: '<path d="M6 3h12v5H6zM8 9l1 8 3 4 3-4 1-8m-8 4 8-3m-7 7 6-3"/>',
  ring: '<path d="M9 3a9.5 9.5 0 0 0 0 18v-4A5.8 5.8 0 0 1 9 7zm6 0a9.5 9.5 0 0 1 0 18v-4a5.8 5.8 0 0 0 0-10z"/>',
  senate: '<path d="M3 13a9 7 0 0 1 18 0zM2 16h20M6 19h12M12 3v3"/>',
  jewel: '<path d="M3 9l5-5h8l5 5-9 11zM3 9h18M12 4 8 9l4 11 4-11z"/>',
  reed: '<path d="M8 21V11M12 21V7M16 21v-8"/><path d="M8 11V8M12 7V3.6M16 13v-3" stroke-width="3.4"/>',
  tree: '<path d="M12 3l5.5 8H14l4.5 6.5h-13L10 11H6.5z"/><path d="M12 17.5V21"/>',
  anvil: '<path d="M5 6.5h11.5c1.6 0 2.8-.5 3.5-1.8V7c0 2.2-1.8 4-4 4h-1.3l1 5H18v3H7v-3h2.3l1-5H9A4 4 0 0 1 5 7z"/>',
  cloud: '<path d="M7.5 18a4 4 0 0 1-.6-7.95A5.5 5.5 0 0 1 17.6 9.3 4.4 4.4 0 0 1 17 18z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  wave: '<path d="M3 9c2-2.5 4-2.5 6 0s4 2.5 6 0 4-2.5 6 0M3 15c2-2.5 4-2.5 6 0s4 2.5 6 0 4-2.5 6 0"/>',
  circuit: '<path d="M5.2 6H10l3 3h5.8M5.2 18H9l3-3h2.8M12 12h6.8"/><circle cx="20" cy="9" r="1.3"/><circle cx="16" cy="15" r="1.3"/><circle cx="20" cy="12" r="1.3"/><circle cx="4" cy="6" r="1.3"/><circle cx="4" cy="18" r="1.3"/>',
  orbit: '<circle cx="12" cy="12" r="4.2"/><ellipse cx="12" cy="12" rx="10" ry="3.6" transform="rotate(-22 12 12)"/>',
  lantern: '<path d="M9 5.5h6M10 5.5V3.5h4v2M8.5 8.5h7l1 8.5h-9zM10 17v2.5h4V17M12 11v3.5"/>',
  favor: '<path d="M12 3.2l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6-4.4-4.2 6-.8z"/>',
  fate: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  coin: '<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
  gate: '<path d="M5 21V10a7 7 0 0 1 14 0v11M9 21V11a3 3 0 0 1 6 0v10M3 21h18"/>',
  bolt: '<path d="M13.5 2.5L5 13.5h6l-1 8 8.5-11h-6z"/>',
  mist: '<path d="M9 4h8M4 8h11M8 12h13M3 16h12M9 20h9"/>',
  bell: '<path d="M6 17v-6a6 6 0 0 1 12 0v6l1.5 2h-15zM10 19.5a2 2 0 0 0 4 0M12 3v2"/>',
  fogwall: '<path d="M4 5h13M4 9.5h8M4 14h13M4 18.5h6"/><path d="M16 15l4 3.5-4 3.5"/>',
  swap: '<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>',
  deed: '<path d="M6 3.5h9l3.5 3.5v13.5H6zM14.5 3.5V7.5h4M9 12h6M9 15.5h6"/>',
  dice: '<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><circle cx="8.5" cy="8.5" r="1" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  table: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h17"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5"/>',
  outpost: '<path d="M5 20V11l7-6 7 6v9z"/>',
  nadir: '<path d="M3.5 5h17L12 20.5z"/><path d="M8.6 9h6.8L12 14.6z"/>',
  moon: '<path d="M19.6 14.4A8.2 8.2 0 1 1 9.6 4.4a6.4 6.4 0 0 0 10 10z"/>',
  down: '<path d="M12 4v15M5.5 12.5L12 19l6.5-6.5"/>',
  up: '<path d="M12 20V5M5.5 11.5L12 5l6.5 6.5"/>',
  // The mark: one closed line that goes round twice and crosses itself once, like a road on a Möbius strip.
  mobius: '<path d="M9.4 19.3H6.2a4 4 0 0 1-4-4V8.7a4 4 0 0 1 4-4h11.6a4 4 0 0 1 4 4v6.6a4 4 0 0 1-4 4h-3.2l-5.2-4.2H8.3a1.7 1.7 0 0 1-1.7-1.7v-2.8a1.7 1.7 0 0 1 1.7-1.7h7.4a1.7 1.7 0 0 1 1.7 1.7v2.8a1.7 1.7 0 0 1-1.7 1.7h-1.1z"/>',
};
const FILL = {
  crescent: '<path d="M20.2 14.6A9 9 0 1 1 9.6 3.6a7.2 7.2 0 0 0 10.6 11z"/>',
  star: '<path d="M12 1.8l2.5 7.7 7.7 2.5-7.7 2.5L12 22.2l-2.5-7.7L1.8 12l7.7-2.5z"/>',
  tower: '<path d="M6.5 21V10.5H5V4h3v2.2h2.5V4h3v2.2H16V4h3v6.5h-1.5V21z"/>',
  key: '<path fill-rule="evenodd" d="M8.2 2.8a5.4 5.4 0 0 1 5 7.4l8 8V21h-3.4v-1.9h-1.9v-1.9H14l-2.4-2.4A5.4 5.4 0 1 1 8.2 2.8zm-.8 3a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8z"/>',
  crown: '<path d="M3.6 17.5L2 7.5l5.6 4.3L12 4.5l4.4 7.3L22 7.5l-1.6 10zM4 19h16v2H4z"/>',
  hourglass: '<path d="M6 2.8h12v2.4l-4.6 6.8L18 18.8v2.4H6v-2.4l4.6-6.8L6 5.2z"/>',
  compass: '<path fill-rule="evenodd" d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zm4.6 4.9l-6.5 2.7-2.7 6.5 6.5-2.7z"/>',
  gem: '<path d="M7 3.8h10l4.2 5.6L12 20.6 2.8 9.4z"/>',
  flame: '<path d="M12 2c1.2 4.2 6.5 6.4 6.5 12.2a6.5 6.5 0 0 1-13 0c0-2.800 1.300-4.500 2.900-6.200.1 2 .9 3.200 2 3.600C11.600 8.400 10.600 5.800 12 2z"/>',
  leaf: '<path d="M20.5 3.5C10.5 3 4 8 4 15.2c0 1.300.3 2.600.8 3.700L3 20.700 4.300 22l1.900-1.800c1.200.5 2.400.8 3.800.8 7 0 11-7.500 10.500-17.500z"/>',
  shield: '<path d="M12 2l8.5 3v6.500c0 5.200-3.600 9.200-8.500 10.500-4.900-1.300-8.500-5.300-8.500-10.500V5z"/>',
  spark: '<path d="M13.5 2L4.5 13.500h6.300l-1.300 8.500 9-12h-6.300z"/>',
  peak: '<path d="M2 20.500L9.200 6l3.600 6.400L15.400 8 22 20.500z"/>',
  drop: '<path d="M12 2c4.200 5 7 8.600 7 12.200a7 7 0 0 1-14 0C5 10.600 7.800 7 12 2z"/>',
  sunburst: '<path d="M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM12 1l1.500 4h-3zM12 23l-1.500-4h3zM1 12l4-1.500v3zM23 12l-4 1.500v-3zM4.200 4.200l3.900 1.800-2.100 2.100zM19.800 19.800l-3.900-1.800 2.100-2.100zM4.200 19.800l1.800-3.900 2.100 2.100zM19.800 4.200l-1.800 3.900-2.100-2.100z"/>',
  arrow: '<path d="M12 2l8.500 10.500H15V22H9v-9.500H3.500z"/>',
  // Eight more house sigils, so a table has twenty-four to choose from.
  anchor: '<path fill-rule="evenodd" d="M12 1.8a2.9 2.9 0 0 1 1.3 5.5V9h3.2v2.4h-3.2v7.2c2.3-.6 3.9-2.2 4.4-4.3l-1.9.5 3.1-4.3 2.6 4.6-1.7-.3c-.8 4-3.9 6.9-7.8 7.4-3.9-.5-7-3.4-7.8-7.4l-1.7.3 2.6-4.6 3.1 4.3-1.9-.5c.5 2.1 2.1 3.7 4.4 4.3v-7.2H7.5V9h3.2V7.3A2.9 2.9 0 0 1 12 1.8zm0 1.9a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"/>',
  heart: '<path d="M12 21.2S3 15.6 3 9.3A4.9 4.9 0 0 1 12 6.6a4.9 4.9 0 0 1 9 2.7c0 6.3-9 11.9-9 11.9z"/>',
  flower: '<circle cx="12" cy="6.3" r="3.7"/><circle cx="17.4" cy="10.2" r="3.7"/><circle cx="15.35" cy="16.6" r="3.7"/><circle cx="8.65" cy="16.6" r="3.7"/><circle cx="6.6" cy="10.2" r="3.7"/><circle cx="12" cy="12" r="3"/>',
  fish: '<path fill-rule="evenodd" d="M1.8 12c2.7-4.3 6.2-6.5 10.1-6.5 3 0 5.5 1.3 7.3 3.7l3-2.9v11.4l-3-2.9c-1.8 2.4-4.3 3.7-7.3 3.7-3.9 0-7.4-2.2-10.1-6.5zm6.2-1.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z"/>',
  sword: '<path d="M12 1.5l2.3 3.6v9.4h3.4v2.6h-4v2.4a1.7 1.7 0 1 1-3.4 0v-2.4h-4v-2.6h3.4V5.1z"/>',
  cloud: '<path d="M7.3 19.5a4.8 4.8 0 0 1-.8-9.53A6.3 6.3 0 0 1 18.7 8.9a5.3 5.3 0 0 1-1 10.6z"/>',
  paw: '<ellipse cx="12" cy="16" rx="5.4" ry="4.6"/><circle cx="5.2" cy="10.8" r="2.4"/><circle cx="9.4" cy="6" r="2.5"/><circle cx="14.6" cy="6" r="2.5"/><circle cx="18.8" cy="10.8" r="2.4"/>',
  chalice: '<path d="M5.5 2.8h13v4.4a6.5 6.5 0 0 1-5 6.3v4.3h3.3v3.4H7.2v-3.4h3.3v-4.3a6.5 6.5 0 0 1-5-6.3z"/>',
  book: '<path fill-rule="evenodd" d="M4 3.500h7a2.500 2.500 0 0 1 1 .200 2.500 2.500 0 0 1 1-.200h7v16h-7.500l-.500.500-.500-.500H4zm2 2v12h5v-12zm7 0v12h5v-12z"/>',
};

export function icon(name, size = 24, extra = '') {
  if (FILL[name]) return `<svg class="ic ${extra}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="currentColor" aria-hidden="true">${FILL[name]}</svg>`;
  return `<svg class="ic ${extra}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LINE[name] || ''}</svg>`;
}

// A single lumen: the coin of the Strip.
export const lumen = (size = 14) => `<svg class="lumen" viewBox="0 0 12 12" width="${size}" height="${size}" aria-hidden="true"><path d="M6 .8l4.4 5.2L6 11.2 1.6 6z" fill="currentColor"/></svg>`;
export const money = (n) => `<span class="num">${lumen()}${Number(n).toLocaleString('en-US')}</span>`;

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Two dice as pip grids.
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
export function die(n) {
  let cells = '';
  for (let i = 0; i < 9; i++) cells += `<i class="${PIPS[n] && PIPS[n].includes(i) ? 'on' : ''}"></i>`;
  return `<span class="die" data-n="${n}">${cells}</span>`;
}
