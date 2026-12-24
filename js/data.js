// Möbius Strip: world, board and card data.
// An original property-trading game. Thirty-six stops on a road with one side: the board
// is a Möbius band, so the road runs around it twice. Stops 0 to 17 are the first time
// around (the Overside), stops 18 to 35 the second (the Underside). Stop k and stop k + 18
// sit at the same place on the band, one on each face.

export const GAME_NAME = 'Möbius Strip';
export const TAGLINE = 'One road. One side. Twice around.';

export const RULES = {
  startCash: 1500,
  stipend: 200,
  bail: 50,
  gatePrice: 200,
  gateRent: [30, 65, 130, 250],
  worksPrice: 160,
  worksMult: [5, 12],
  mortgageRate: 0.5,
  unmortgageFee: 0.1,
  sellBack: 0.5,
  maxLevel: 5,
  minBid: 10,
  bidStep: 10,
  auctionOpenMs: 14000,
  auctionBidMs: 8000,
  exchangeBonus: 50,
  fadeFrom: 20,
  fadeStep: 10,
  maxPlayers: 8,
  // Rounds shrink as the table grows, so a full table of eight does not run twice as long as a table of four.
  secondsPerTurn: 40,
  lengths: {
    sprint:   { label: 'Sprint',   rounds: [14, 14, 12, 12, 10, 8, 8], deal: 3 },
    standard: { label: 'Standard', rounds: [26, 26, 24, 24, 20, 16, 16], deal: 0 },
    saga:     { label: 'Saga',     rounds: null, deal: 0 },
  },
};

// Eight realms, travelled in this order. Each has its own colour, glyph and naming tradition.
export const REALMS = {
  fen:   { name: 'The Reedmere',   short: 'Reedmere',     color: '#a9bd6e', glyph: 'reed',    build: 40,
           blurb: 'Fen villages on stilts, older than the road itself.' },
  wood:  { name: 'Sylvaine',       short: 'Sylvaine',     color: '#35d39a', glyph: 'tree',    build: 60,
           blurb: 'The elderwood, where the halls are grown, not built.' },
  forge: { name: 'The Emberdeeps', short: 'Emberdeeps',   color: '#ff7d47', glyph: 'anvil',   build: 80,
           blurb: 'Forge-holds cut into the mountain roots.' },
  sky:   { name: 'Galehead',       short: 'Galehead',     color: '#62c6ff', glyph: 'cloud',   build: 100,
           blurb: 'Sky harbours that farm the wind.' },
  glass: { name: 'The Mirror Sands', short: 'Mirror Sands', color: '#ffd04f', glyph: 'sun',   build: 120,
           blurb: 'Desert plains paved in sun-mirrors.' },
  tide:  { name: 'The Undertide',  short: 'Undertide',    color: '#9a8bff', glyph: 'wave',    build: 150,
           blurb: 'Domed cities on the sea floor.' },
  neon:  { name: 'Xinghai',        short: 'Xinghai',      color: '#ff56a8', glyph: 'circuit', build: 170,
           blurb: 'The megacity that never dims.' },
  orbit: { name: 'The Ascendant',  short: 'Ascendant',    color: '#d6f4ff', glyph: 'orbit',   build: 200,
           blurb: 'The sky-tether and the ring above it.' },
};

const RENT_MULT = [1, 5, 14, 34, 44, 54];
function r5(n) { return n >= 200 ? Math.round(n / 10) * 10 : Math.round(n / 5) * 5; }
function rentTable(price) {
  const base = Math.max(4, Math.round(price * 0.09 / 2) * 2);
  return RENT_MULT.map((m, i) => (i === 0 ? base : r5(base * m)));
}

function hold(realm, name, price, note) { return { type: 'hold', realm, name, price, rent: rentTable(price), note }; }
function gate(name, note) { return { type: 'gate', name, price: RULES.gatePrice, note }; }
function works(name, note) { return { type: 'works', name, price: RULES.worksPrice, note }; }

export const STOPS = [
  { type: 'start', name: 'Lanternhold', note: 'Home city of the Strip. Collect your stipend each time you come back around.' },
  hold('fen', 'Heronwick Ferry', 60, 'A rope ferry and a row of eel smokers.'),
  hold('fen', 'Saltreed Market', 80, 'Barge market, open whenever the fog lifts.'),
  { type: 'favor', name: 'Favor', note: 'Draw a Favor card.' },
  hold('wood', 'Val Lirien Glade', 100, 'Moonlit glade of the first singers.'),
  gate('Dawn Waygate', 'Old arch of the gate network. The Dusk Waygate stands on its other face.'),
  hold('wood', 'Clairefont Springs', 110, 'Healing springs under silver birch.'),
  { type: 'levy', name: 'Lantern Tithe', amount: 100, note: 'Pay 100 toward the road lanterns.' },
  hold('wood', 'Aurelin Hall', 130, 'Seat of the elder court.'),
  { type: 'mists', name: 'The Mistmarch', note: 'Just passing, unless the fog has you. The Fogwall lies directly beneath.' },
  hold('forge', 'Khalkos Anvilhold', 150, 'Bronze foundries of the deep clans.'),
  works('Stormcatch Array', 'Lightning farm on the high ridge.'),
  hold('forge', 'Pyrrhos Great Forge', 170, 'The furnace that has never gone cold.'),
  { type: 'fate', name: 'Fate', note: 'Draw a Fate card.' },
  gate('Noon Waygate', 'High arch above the cloud line. The Midnight Waygate stands on its other face.'),
  hold('sky', 'Kestrel Aerie', 190, 'Cliff roost of the courier-riders.'),
  hold('sky', 'Zephyr Docks', 200, 'Airship berths and wind brokers.'),
  hold('sky', 'Stormglass Light', 220, 'Beacon tower that reads the weather.'),
  { type: 'exchange', name: 'The Grand Exchange', note: 'The auction bell rings for a random unclaimed stop.' },
  hold('glass', 'Solenne Mirrorfield', 240, 'A league of mirrors turning with the sun.'),
  { type: 'favor', name: 'Favor', note: 'Draw a Favor card.' },
  hold('glass', 'Caravel Oasis', 260, 'Domed gardens where the rover caravans rest.'),
  hold('tide', 'Pelagia Dome', 280, 'First and largest of the seabed domes.'),
  gate('Dusk Waygate', 'Tidal arch, open at low water. The Dawn Waygate stands on its other face.'),
  hold('tide', 'Coral Lattice', 290, 'Grown reef-farms that feed three realms.'),
  { type: 'fate', name: 'Fate', note: 'Draw a Fate card.' },
  hold('tide', 'Thalassa Deepgate', 310, 'Pressure lock to the abyssal mines.'),
  { type: 'fogwall', name: 'The Fogwall', note: 'The fog takes you through the Strip to the Mistmarch on the other face.' },
  hold('neon', 'Hikari Night Market', 330, 'Ten thousand stalls under one neon sky.'),
  works('Starwell Reactor', 'Fusion heart of the megacity.'),
  hold('neon', 'Longwei Datacourt', 340, 'Where the trade ledgers of the world are kept.'),
  hold('neon', 'Kagami Spire', 360, 'Mirror-skinned tower of the great houses.'),
  gate('Midnight Waygate', 'The newest arch, humming with city power. The Noon Waygate stands on its other face.'),
  hold('orbit', 'Skyhook Anchorage', 400, 'Ground station of the sky-tether.'),
  { type: 'levy', name: 'Orbital Tariff', amount: 150, note: 'Pay 150 for lift clearance.' },
  hold('orbit', 'Zenith Ring', 450, 'The station at the top of the world.'),
].map((s, i) => ({ id: i, ...s }));

export const N = STOPS.length;
export const HALF_N = N / 2; // stops per lane: the Overside is 0..17, the Underside 18..35
export const MISTS_POS = STOPS.find(s => s.type === 'mists').id;
export const EXCHANGE_POS = STOPS.find(s => s.type === 'exchange').id;
export const OWNABLE = STOPS.filter(s => s.price).map(s => s.id);
export const GATES = STOPS.filter(s => s.type === 'gate').map(s => s.id);
export const WORKS = STOPS.filter(s => s.type === 'works').map(s => s.id);
export const REALM_STOPS = {};
for (const s of STOPS) if (s.type === 'hold') (REALM_STOPS[s.realm] ||= []).push(s.id);

export function stopColor(s) {
  if (s.type === 'hold') return REALMS[s.realm].color;
  if (s.type === 'gate') return '#e9c46a';
  if (s.type === 'works') return '#7af0e0';
  return '#c9c3a8';
}
export function stopGlyph(s) {
  if (s.type === 'hold') return REALMS[s.realm].glyph;
  return { start: 'lantern', favor: 'favor', fate: 'fate', levy: 'coin', gate: 'gate', works: 'bolt', mists: 'mist', exchange: 'bell', fogwall: 'fogwall' }[s.type];
}
export function stopKind(s) {
  if (s.type === 'hold') return REALMS[s.realm].short;
  return { start: 'Home city', favor: 'Card', fate: 'Card', levy: 'Levy', gate: 'Waygate', works: 'Works', mists: 'The Mists', exchange: 'Auction', fogwall: 'Hazard' }[s.type];
}

// House sigils (player tokens) and colours.
export const SIGILS = ['crescent', 'star', 'tower', 'key', 'crown', 'hourglass', 'compass', 'gem'];
export const SIGIL_NAMES = { crescent: 'Crescent', star: 'Star', tower: 'Tower', key: 'Key', crown: 'Crown', hourglass: 'Hourglass', compass: 'Compass', gem: 'Gem' };
export const PLAYER_COLORS = ['#ff6b6b', '#4dd6ff', '#ffd24d', '#b693ff', '#5ff2a0', '#ff9bd2', '#ff9f43', '#e8ecf1'];
export const RIVAL_NAMES = ['House Vesper', 'House Orrin', 'House Kessa', 'House Thane', 'House Lioré', 'House Maddox', 'House Yun'];

// Card effects:
//  money: +/- from the bank          each: +/- with every other house
//  goto: move forward to a stop      back: move back n stops
//  nearest: forward to next gate/works      again: move forward by your last roll once more
//  mists: go to the Mistmarch        lantern: keep; leaves the Mists once
//  repairs: pay per outpost/citadel  perHolding: collect per stop you own
//  catchup: collect hi with no complete realm, lo otherwise
export const CARDS = {
  fate: [
    { text: 'A courier drone overshoots and takes you with it. Advance to Lanternhold.', fx: { k: 'goto', pos: 0 } },
    { text: 'Fair winds over Galehead. Advance to Zephyr Docks.', fx: { k: 'goto', pos: 16 } },
    { text: 'Summoned to the high houses. Advance to Kagami Spire.', fx: { k: 'goto', pos: 31 } },
    { text: 'The auction bell is ringing. Advance to the Grand Exchange.', fx: { k: 'goto', pos: 18 } },
    { text: 'A Waygate flares open ahead. Travel to the next Waygate on the Strip.', fx: { k: 'nearest', type: 'gate' } },
    { text: 'A surge on the lines pulls you along. Travel to the next Works on the Strip.', fx: { k: 'nearest', type: 'works' } },
    { text: 'Your map was drawn by an optimist. Go back three stops.', fx: { k: 'back', n: 3 } },
    { text: 'Tailwind. Move forward by your last roll once more.', fx: { k: 'again' } },
    { text: 'The fog comes in early. Go to the Mistmarch.', fx: { k: 'mists' } },
    { text: 'A Lantern of Passage. Keep it. It will lead you out of the Mists once.', fx: { k: 'lantern' } },
    { text: 'Road wardens inspect your holdings. Pay 25 per outpost and 100 per citadel.', fx: { k: 'repairs', outpost: 25, citadel: 100 } },
    { text: 'A rival caravan throws a wheel in front of you. Collect 50 in salvage.', fx: { k: 'money', amt: 50 } },
    { text: 'Toll dispute at the border. Pay every other house 30.', fx: { k: 'each', amt: -30 } },
    { text: 'You are caught on the road without papers. Pay a 60 fine.', fx: { k: 'money', amt: -60 } },
  ],
  favor: [
    { text: 'A patron funds your charter. Collect 150.', fx: { k: 'money', amt: 150 } },
    { text: 'Harvest fair in the Reedmere. Every other house pays you 20.', fx: { k: 'each', amt: 20 } },
    { text: 'Your Emberdeeps bonds mature. Collect 100.', fx: { k: 'money', amt: 100 } },
    { text: 'The Council finds an old debt it owes your house. Collect 75.', fx: { k: 'money', amt: 75 } },
    { text: 'You win the Lanternhold riddle contest. Collect 25.', fx: { k: 'money', amt: 25 } },
    { text: 'A cousin in Sylvaine remembers you kindly. Collect 120.', fx: { k: 'money', amt: 120 } },
    { text: 'Charter dividend. Collect 15 for every stop you own.', fx: { k: 'perHolding', amt: 15 } },
    { text: 'Stargazer windfall. Collect 200 if you hold no complete realm, otherwise 50.', fx: { k: 'catchup', hi: 200, lo: 50 } },
    { text: 'A Lantern of Passage. Keep it. It will lead you out of the Mists once.', fx: { k: 'lantern' } },
    { text: 'The Council recalls you. Advance to Lanternhold.', fx: { k: 'goto', pos: 0 } },
    { text: 'Storm season repairs. Pay 30 per outpost and 90 per citadel.', fx: { k: 'repairs', outpost: 30, citadel: 90 } },
    { text: 'Healer fees after a rough crossing. Pay 50.', fx: { k: 'money', amt: -50 } },
    { text: 'You sponsor a guild apprentice. Pay 60.', fx: { k: 'money', amt: -60 } },
    { text: 'Your papers are lost in the fog. Go to the Mistmarch.', fx: { k: 'mists' } },
  ],
};

// Round limit for a game length at a given table size (0 means no limit).
export function roundsFor(length, players) {
  const L = RULES.lengths[length]; if (!L || !L.rounds) return 0;
  return L.rounds[Math.max(2, Math.min(8, players)) - 2];
}
// A plain-words description of a game length for the table as it stands now.
export function lengthBlurb(length, players) {
  const n = Math.max(2, Math.min(8, players)), rounds = roundsFor(length, n);
  if (!rounds) return 'Play until one house is left standing. The stipend fades after round 20, so it always ends.';
  const mins = Math.max(5, Math.round(rounds * n * RULES.secondsPerTurn / 60 / 5) * 5);
  return `${rounds} rounds, about ${mins} minutes with ${n} houses. ${RULES.lengths[length].deal ? 'Each house starts with three holdings. ' : ''}Richest house wins.`;
}

export const LEVEL_NAMES = ['No buildings', '1 outpost', '2 outposts', '3 outposts', '4 outposts', 'Citadel'];
