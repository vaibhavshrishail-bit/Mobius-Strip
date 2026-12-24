// Möbius Strip: world, board and card data.
// An original property-trading game. Thirty-six stops on one road shaped like a figure of
// eight. Stops 0 to 17 loop through the Above (daylight, top of the board); stops 18 to 35
// loop through the Below (night, bottom of the board). One twist in the middle joins them.
// Stop k and stop k + 18 are twins: the second sits directly beneath the first.

export const GAME_NAME = 'Möbius Strip';
export const TAGLINE = 'One road. Two worlds. One twist.';
export const TABLE_SIZE = 'For 3 to 8 houses';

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
  // Rules that keep the table close together.
  shield: 0.5,                       // hold a stop and you pay this share of the toll on its twin
  underdog: { last: 100, low: 50 },  // extra stipend for the smallest house, and for the rest of the bottom half
  grant: 300,                        // what a ruined house starts again with
  paces: {
    off:    { label: 'No timer', secs: 0 },
    steady: { label: '60 seconds', secs: 60 },
    brisk:  { label: '30 seconds', secs: 30 },
  },
  minPlayers: 3,
  maxPlayers: 8,
  // Round limits for tables of 3, 4, 5, 6, 7 and 8 houses. They shrink as the table grows,
  // so a full table of eight does not run twice as long as a table of four.
  secondsPerTurn: 40,
  lengths: {
    sprint:   { label: 'Sprint',   rounds: [14, 12, 12, 10, 8, 8], deal: 3 },
    standard: { label: 'Standard', rounds: [26, 24, 24, 20, 16, 16], deal: 0 },
    saga:     { label: 'Saga',     rounds: null, deal: 0 },
  },
};

// Eight realms, travelled in this order: four in the Above, then four in the Below.
// Each has its own colour, symbol and naming tradition, and belongs to one side of the board.
export const REALMS = {
  fen:   { name: 'The Reedmere',      short: 'Reedmere',     side: 'above', color: '#cf8f4d', glyph: 'reed',    build: 40,
           blurb: 'Fen villages on stilts, older than the road itself.' },
  wood:  { name: 'Sylvaine',          short: 'Sylvaine',     side: 'above', color: '#3fc78d', glyph: 'tree',    build: 60,
           blurb: 'The elderwood, where the halls are grown, not built.' },
  glass: { name: 'The Mirror Sands',  short: 'Mirror Sands', side: 'above', color: '#f6c132', glyph: 'sun',     build: 80,
           blurb: 'Desert plains paved in sun-mirrors.' },
  sky:   { name: 'Galehead',          short: 'Galehead',     side: 'above', color: '#62aef7', glyph: 'cloud',   build: 100,
           blurb: 'Sky harbours that farm the wind.' },
  forge: { name: 'The Emberdeeps',    short: 'Emberdeeps',   side: 'below', color: '#ff6b3d', glyph: 'anvil',   build: 120,
           blurb: 'Forge-holds cut into the mountain roots.' },
  tide:  { name: 'The Undertide',     short: 'Undertide',    side: 'below', color: '#2fd9f0', glyph: 'wave',    build: 150,
           blurb: 'Domed cities on the floor of the buried sea.' },
  neon:  { name: 'Xinghai Undercity', short: 'Undercity',    side: 'below', color: '#ff4fae', glyph: 'circuit', build: 170,
           blurb: 'The city under the city, where the lights never dim.' },
  nadir: { name: 'The Nadir',         short: 'Nadir',        side: 'below', color: '#a98bff', glyph: 'nadir',   build: 200,
           blurb: 'The lowest halls of the world, where the old vaults are kept.' },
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
  // ---- the Above ----
  { type: 'start', name: 'Lanternhold', note: 'Home city of the Strip. Collect your stipend each time the twist brings you back up.' },
  hold('fen', 'Heronwick Ferry', 60, 'A rope ferry and a row of eel smokers.'),
  hold('fen', 'Saltreed Market', 80, 'Barge market, open whenever the fog lifts.'),
  { type: 'favor', name: 'Favor', note: 'Draw a Favor card.' },
  hold('wood', 'Val Lirien Glade', 100, 'Sunlit glade of the first singers.'),
  gate('Dawn Waygate', 'Old arch of the gate network. The Dusk Waygate stands directly beneath it.'),
  hold('wood', 'Clairefont Springs', 110, 'Healing springs under silver birch.'),
  { type: 'levy', name: 'Lantern Tithe', rate: 0.07, min: 50, note: 'Pay 7% of everything your house is worth toward the road lanterns. The richer the house, the more it pays.' },
  hold('wood', 'Aurelin Hall', 130, 'Seat of the elder court.'),
  { type: 'mists', name: 'The Mistmarch', note: 'Just passing, unless the fog has you. The Fogwall lies directly beneath.' },
  hold('glass', 'Solenne Mirrorfield', 150, 'A league of mirrors turning with the sun.'),
  works('Stormcatch Array', 'Lightning farm on the high ridge.'),
  hold('glass', 'Caravel Oasis', 170, 'Domed gardens where the rover caravans rest.'),
  { type: 'fate', name: 'Fate', note: 'Draw a Fate card.' },
  gate('Noon Waygate', 'High arch above the cloud line. The Midnight Waygate stands directly beneath it.'),
  hold('sky', 'Kestrel Aerie', 190, 'Cliff roost of the courier-riders.'),
  hold('sky', 'Zephyr Docks', 200, 'Airship berths and wind brokers.'),
  hold('sky', 'Stormglass Light', 220, 'Beacon tower that reads the weather. The last stop before the twist.'),
  // ---- the Below ----
  { type: 'exchange', name: 'The Grand Exchange', note: 'The trading floor under Lanternhold. The auction bell rings for a random unclaimed stop.' },
  hold('forge', 'Khalkos Anvilhold', 240, 'Bronze foundries of the deep clans.'),
  { type: 'favor', name: 'Favor', note: 'Draw a Favor card.' },
  hold('forge', 'Pyrrhos Great Forge', 260, 'The furnace that has never gone cold.'),
  hold('tide', 'Pelagia Dome', 280, 'First and largest of the seabed domes.'),
  gate('Dusk Waygate', 'Tidal arch, open at low water. The Dawn Waygate stands directly above it.'),
  hold('tide', 'Coral Lattice', 290, 'Grown reef-farms that feed three realms.'),
  { type: 'fate', name: 'Fate', note: 'Draw a Fate card.' },
  hold('tide', 'Thalassa Deepgate', 310, 'Pressure lock to the abyssal mines.'),
  { type: 'fogwall', name: 'The Fogwall', note: 'Walk into it and you surface in the Mistmarch, directly above.' },
  hold('neon', 'Hikari Night Market', 330, 'Ten thousand stalls under one neon roof.'),
  works('Starwell Reactor', 'Fusion heart of the undercity.'),
  hold('neon', 'Longwei Datacourt', 340, 'Where the trade ledgers of the world are kept.'),
  hold('neon', 'Kagami Spire', 360, 'Mirror-skinned tower of the great houses, hung from the cavern roof.'),
  gate('Midnight Waygate', 'The newest arch, humming with city power. The Noon Waygate stands directly above it.'),
  hold('nadir', 'Keelstone Vault', 400, 'A treasury cut into the keel of the world.'),
  { type: 'levy', name: 'Nadir Tariff', rate: 0.10, min: 50, note: 'Pay 10% of everything your house is worth to the keepers of the deep road. The richer the house, the more it pays.' },
  hold('nadir', 'The Deep Crown', 450, 'The throne room at the bottom of everything. The last stop before the twist home.'),
].map((s, i) => ({ id: i, ...s }));

export const N = STOPS.length;
export const HALF_N = N / 2; // stops per side: the Above is 0..17, the Below 18..35
export const sideOf = (i) => (i < HALF_N ? 'above' : 'below');
// Every stop has a twin on the other side of the board, directly above or beneath it.
export const twinOf = (i) => (i + HALF_N) % N;
export const SIDES = {
  above: { name: 'The Above', short: 'Above', glyph: 'sun', lap: 'first loop, in daylight' },
  below: { name: 'The Below', short: 'Below', glyph: 'moon', lap: 'second loop, after the twist' },
};
// The road between two neighbouring stops is straight, rounds one end of a loop, or rides the twist.
// The board draws these and the host times them, so both read them from here.
export function hopKind(a, b) {
  const hi = b === (a + 1) % N ? b : a, m = hi % HALF_N;
  return m === 0 ? 'twist' : (m === 4 || m === 14) ? 'bend' : 'straight';
}
// How long a token takes over one hop when the whole move is n stops long. Long card moves hurry.
export function hopMs(kind, n) {
  if (kind === 'straight') return Math.min(150, 1900 / Math.max(1, n));
  return (kind === 'twist' ? 620 : 460) * (n > 12 ? 0.55 : 1);
}
export function moveMs(from, steps) {
  const n = Math.abs(steps), dir = Math.sign(steps);
  let ms = 0;
  for (let i = 1; i <= n; i++) ms += hopMs(hopKind(((from + dir * (i - 1)) % N + N) % N, ((from + dir * i) % N + N) % N), n);
  return ms;
}
export const MISTS_POS = STOPS.find(s => s.type === 'mists').id;
export const EXCHANGE_POS = STOPS.find(s => s.type === 'exchange').id;
export const OWNABLE = STOPS.filter(s => s.price).map(s => s.id);
export const GATES = STOPS.filter(s => s.type === 'gate').map(s => s.id);
export const WORKS = STOPS.filter(s => s.type === 'works').map(s => s.id);
export const REALM_STOPS = {};
for (const s of STOPS) if (s.type === 'hold') (REALM_STOPS[s.realm] ||= []).push(s.id);

export function stopColor(s) {
  if (s.type === 'hold') return REALMS[s.realm].color;
  return { gate: '#e9bd55', works: '#6fe0cf', start: '#ffd45e', exchange: '#ffd45e', mists: '#cdd7e8', fogwall: '#cdd7e8', favor: '#ffe3a3', fate: '#ff9ccb', levy: '#b9c6da' }[s.type] || '#c9c3a8';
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
    { text: 'A Waygate flares open ahead. Travel to the next Waygate on the road.', fx: { k: 'nearest', type: 'gate' } },
    { text: 'A surge on the lines pulls you along. Travel to the next Works on the road.', fx: { k: 'nearest', type: 'works' } },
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
  return L.rounds[Math.max(RULES.minPlayers, Math.min(RULES.maxPlayers, players)) - RULES.minPlayers];
}
// A plain-words description of a game length for the table as it stands now.
export function lengthBlurb(length, players) {
  const n = Math.max(RULES.minPlayers, Math.min(RULES.maxPlayers, players)), rounds = roundsFor(length, n);
  if (!rounds) return 'No round limit. The first house to be ruined ends the game, and the richest house wins. The stipend fades after round 20.';
  const mins = Math.max(5, Math.round(rounds * n * RULES.secondsPerTurn / 60 / 5) * 5);
  return `${rounds} rounds, about ${mins} minutes with ${n} houses. ${RULES.lengths[length].deal ? 'Each house starts with three holdings. ' : ''}Richest house wins.`;
}

export const LEVEL_NAMES = ['No buildings', '1 outpost', '2 outposts', '3 outposts', '4 outposts', 'Citadel'];

// End-of-game awards, in the order they are considered. Up to four are given out.
export const AWARDS = {
  tolls: { name: 'Toll Baron', line: (n) => `collected ${n.toLocaleString('en-US')} in tolls` },
  top:   { name: 'Boldest Bid', line: (n) => `paid ${n.toLocaleString('en-US')} for one stop at auction` },
  mists: { name: 'Friend of the Fog', line: (n) => `lost in the Mists ${n === 1 ? 'once' : n + ' times'}` },
  built: { name: 'Master Builder', line: (n) => `raised ${n} ${n === 1 ? 'building' : 'buildings'}` },
  laps:  { name: 'Road Runner', line: (n) => `came home ${n === 1 ? 'once' : n + ' times'}` },
  paid:  { name: 'Generous Guest', line: (n) => `paid ${n.toLocaleString('en-US')} in tolls` },
};

// How to play, in seven lines. The big screen loops through them in the lobby; phones list them.
export const HOWTO = [
  ['dice', 'Roll on your phone. Your token follows the arrows along the road.'],
  ['deed', 'Land on a free stop and you may claim it. Pass, and every phone bids for it.'],
  ['coin', 'Land on a stop another house holds and you pay its toll.'],
  ['tower', 'Hold every stop in a realm, the ones with the same colour band, to double their tolls and build on them.'],
  ['swap', 'Every stop has a twin directly above or beneath it. Hold one and you pay half toll on the other.'],
  ['mobius', 'The twist joins the Above and the Below. Coming back up pays your stipend, and smaller houses collect more.'],
  ['crown', 'Nobody is knocked out. When the last round ends, the richest house wins.'],
];
