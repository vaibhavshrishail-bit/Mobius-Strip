// Möbius Strip: world, board and card data.
// An original property-trading game. Thirty-six stops on one strip of road. Stops 0 to 17 run
// left to right along the top of the strip, in the Above (daylight); stops 18 to 35 run left to
// right along its underside, in the Below (night). At the right-hand end the strip makes a half
// twist and comes back in on the left, so the top becomes the underside and the road is one loop.
// Stop k and stop k + 18 are twins: the second hangs directly beneath the first.

export const GAME_NAME = 'Möbius';
export const TAGLINE = 'One road. Two worlds. One twist.';
export const TABLE_SIZE = 'For 3 to 8 players';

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
  flipMs: 6000,          // how long a face-down card waits for its house before the host screen turns it over
  shakeMs: 10000,        // the longest the dice rattle on the big screen for one held roll button
  awardMs: 3400,         // how long the big screen gives each award when it reads them out
  ceremonyMaxMs: 60000,  // the result is shown after this long even if the big screen never finishes reading
  exchangeBonus: 50,
  fadeFrom: 20,
  fadeStep: 10,
  // Rules that keep the table close together.
  shield: 0.5,                       // hold a stop and you pay this share of the toll on its twin
  underdog: { last: 100, low: 50 },  // extra stipend for the smallest house, and for the rest of the bottom half
  grant: 300,                        // what a ruined house starts again with
  goalLater: 0.5,                    // the share of a goal's prize for a house that reaches it after the first
  rivalOffers: 'rivals',             // who a rival house may propose a trade to: 'rivals' = other rivals only, 'all' = people too. A rival always answers an offer made to it
  goalSprint: 1000,                  // what a goal pays the first house in a Sprint, where 1,500 would outweigh the game itself
  goalBar: 'built',                  // 'built': a house with a building cannot win a goal. 'realm': nor one holding a whole realm. '': any house can
  goalFrom: 0.5,                     // the share of the game played before the goals open: 0.5 is half-time
  goalSagaRound: 11,                 // the round they open in a Saga, which has no set length
  passChoices: [1, 3, 5],            // how many free passages one trade can grant
  passMax: 5,                        // the most one house can hold from another
  // How fast the big screen plays things back, and how long rival houses take to think.
  speeds: {
    slow:   { label: 'Slow',   x: 1.7 },
    normal: { label: 'Normal', x: 1 },
    fast:   { label: 'Fast',   x: 0.5 },
  },
  // House jingles on the big screen: at every turn; only while the table is learning them (round one, the practice
  // dice in the lobby and the awards); or never. Without its jingle a turn starts with a short chime.
  jingles: {
    every: { label: 'Every turn' },
    first: { label: 'First round' },
    off:   { label: 'Off' },
  },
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
    // A Sprint starts like any other game. It is short because every house rolls three dice, so the road goes
    // by half as fast again, and there are fewer rounds.
    sprint:   { label: 'Sprint',   rounds: [14, 12, 12, 10, 9, 8], deal: 0, dice: 3 },
    standard: { label: 'Standard', rounds: [26, 24, 24, 20, 16, 16], deal: 0 },
    saga:     { label: 'Saga',     rounds: null, deal: 0 },
  },
};

// Eight realms, travelled in this order: four in the Above, then four in the Below.
// Each has its own colour, symbol and naming tradition, and belongs to one side of the board.
export const REALMS = {
  fen: {
    name: 'Velen Marshes', side: 'above', glyph: 'reed', build: 40,
    color: '#55522B', text: '#FFFFFF', panel: '#EEECD8', shadow: '#392E26', accent: '#FFBD64',
    blurb: 'Amber lanterns glow through the mist over Velen’s marshes.',
  },
  wood: {
    name: 'The North', side: 'above', glyph: 'weirwood', build: 60,
    color: '#BFD7E5', text: '#1C3347', panel: '#EEF5FA', shadow: '#26323D', accent: '#AE273B',
    blurb: 'Snow sweeps south from the Wall to the grey towers of Winterfell.',
  },
  glass: {
    name: 'Arrakis', side: 'above', glyph: 'dune', build: 80,
    color: '#F3AD50', text: '#4A2B0A', panel: '#FFF1DC', shadow: '#95431B', accent: '#FFDF92',
    blurb: 'Wind carves ripples in the dunes. Spice glitters in the sun.',
  },
  sky: {
    name: 'The Wizarding World', side: 'above', glyph: 'wand', build: 100,
    color: '#294791', text: '#FFFFFF', panel: '#EBEFFF', shadow: '#151E45', accent: '#FFD17B',
    blurb: 'Follow the lanterns from Diagon Alley to the towers of Hogwarts.',
  },
  forge: {
    name: 'Mars', side: 'below', glyph: 'drill', build: 120,
    color: '#A13528', text: '#FFFFFF', panel: '#FCEBE6', shadow: '#3B181C', accent: '#FF7E3C',
    blurb: 'The road drops into the mines and hidden tunnels of Mars.',
  },
  tide: {
    name: 'Alpha Halo', side: 'below', glyph: 'ring', build: 150,
    color: '#074A54', text: '#FFFFFF', panel: '#DDF5F2', shadow: '#031F29', accent: '#55F2F1',
    blurb: 'Waves break above buried Forerunner halls on the ring.',
  },
  neon: {
    name: 'Coruscant', side: 'below', glyph: 'senate', build: 170,
    color: '#57366F', text: '#FFFFFF', panel: '#F0EAF7', shadow: '#191429', accent: '#EDE4FF',
    blurb: 'Air traffic threads between towers on Coruscant at night.',
  },
  nadir: {
    name: 'The Dwarven Kingdoms', side: 'below', glyph: 'jewel', build: 200,
    color: '#292533', text: '#FFDC84', panel: '#F5EBD4', shadow: '#121316', accent: '#FFDC84',
    blurb: 'Iron gives way to mithril and then the treasure of Erebor.',
  },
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
  { type: 'start', name: 'Firstlight', note: 'Home city of the Strip. Collect the Firstlight Stipend each time the Twist brings you back up.' },
  hold('fen', 'Crookback Bog', 60, 'A plank path crosses black water through reeds and crooked trees.'),
  hold('fen', 'Crow\'s Perch', 80, 'A timber bridge leads to the Baron’s hilltop fort above the marsh.'),
  { type: 'favor', name: 'Favor', note: 'Draw a Favor card.' },
  hold('wood', 'Castle Black', 100, 'The Night’s Watch guards a tunnel through the sheer ice of the Wall.'),
  gate('Spring Waygate', 'Old arch of the gate network, in blossom all year. The Fall Waygate stands directly beneath it.'),
  hold('wood', 'The Godswood', 110, 'A red-leaved weirwood stands beside a black pool inside the castle walls.'),
  { type: 'levy', name: 'Light Tithe', rate: 0.07, min: 50, note: 'Pay 7% of everything you are worth toward the road lanterns. The richer you are, the more you pay.' },
  hold('wood', 'Winterfell', 130, 'Steam rises from the hot springs beneath the Stark stronghold.'),
  { type: 'mists', name: 'The Mist', note: 'Just passing, unless the fog has you. Mistgate lies directly beneath.' },
  hold('glass', 'The Great Flat', 150, 'A spice harvester leaves a dark trail across the open desert.'),
  works('Thunderfield', 'Lightning farm on the high ridge.'),
  hold('glass', 'Arrakeen Gardens', 170, 'Palms grow behind sealed glass as a sandstorm lashes the city.'),
  { type: 'fate', name: 'Fate', note: 'Draw a Fate card.' },
  gate('Summer Waygate', 'High arch in the long light. The Winter Waygate stands directly beneath it.'),
  hold('sky', 'Diagon Alley', 190, 'A gap opens in the brick wall. Beyond it, crooked shopfronts spill golden light onto the cobbles.'),
  hold('sky', 'Hogsmeade', 200, 'Snow settles on the steep roofs of the village. The windows of the Three Broomsticks are still lit.'),
  hold('sky', 'Hogwarts', 220, 'Candlelight from the Great Hall shimmers on the Black Lake. Beyond the castle, the road takes the Twist.'),
  // ---- the Below ----
  { type: 'exchange', name: 'Night Market', note: 'The trading floor under Firstlight. The auction bell rings for a random unclaimed stop.' },
  hold('forge', 'Lykos', 240, 'A Helldiver cuts through the rock beneath Darrow’s mining colony.'),
  { type: 'favor', name: 'Favor', note: 'Draw a Favor card.' },
  hold('forge', 'Tinos', 260, 'The tunnel opens onto a hidden city lit by thousands of rebel lights.'),
  hold('tide', 'The Silent Cartographer', 280, 'A ramp beneath an island leads to a glowing map of the ring.'),
  gate('Fall Waygate', 'An arch under falling leaves. The Spring Waygate stands directly above it.'),
  hold('tide', 'The Library', 290, 'A shaft of light rises through dark galleries around the Index.'),
  { type: 'fate', name: 'Fate', note: 'Draw a Fate card.' },
  hold('neon', 'Luthen’s Gallery', 310, 'A single spotlight catches an antiquity behind curved glass.'),
  { type: 'fogwall', name: 'Mistgate', note: 'Walk into it and you surface in the Mist, directly above.' },
  hold('neon', 'Imperial Senate', 330, 'Tiers of landing platforms encircle the dome above the floodlit plaza.'),
  works('Dynamo', 'The great engine that powers the Below.'),
  hold('neon', 'Jedi Temple', 340, 'Five spires rise above the violet haze, their edges lit in pearl white.'),
  hold('nadir', 'The Iron Hills', 360, 'Dáin’s smiths hammer iron beneath low, smoke-stained vaults.'),
  gate('Winter Waygate', 'The coldest arch, rimed with frost. The Summer Waygate stands directly above it.'),
  hold('nadir', 'Khazad-dûm', 400, 'A narrow stone bridge crosses a chasm beneath the Misty Mountains.'),
  { type: 'levy', name: 'Dark Tithe', rate: 0.14, min: 50, note: 'Pay 14% of everything you are worth to the keepers of the deep road. The richer you are, the more you pay.' },
  hold('nadir', 'Erebor', 450, 'The Arkenstone lights the King’s Hall under the Lonely Mountain. The Twist leads home.'),
].map((s, i) => ({ id: i, ...s }));

export const N = STOPS.length;
export const HALF_N = N / 2; // stops per side: the Above is 0..17, the Below 18..35
export const sideOf = (i) => (i < HALF_N ? 'above' : 'below');
// Every stop has a twin on the other side of the board, directly above or beneath it.
export const twinOf = (i) => (i + HALF_N) % N;
export const SIDES = {
  above: { name: 'The Above', short: 'Above', glyph: 'sun', lap: 'top of the strip, in daylight' },
  below: { name: 'The Below', short: 'Below', glyph: 'moon', lap: 'underside of the strip, after the Twist' },
};
// The road between two neighbouring stops is a straight step along the strip, except at the right-hand
// end, where it rides the Twist and comes back in on the left. The board draws these and the host times
// them, so both read them from here.
export function hopKind(a, b) {
  const hi = b === (a + 1) % N ? b : a;
  return hi % HALF_N === 0 ? 'twist' : 'straight';
}
// How long a token takes over one hop when the whole move is n stops long. Long card moves hurry.
export function hopMs(kind, n) {
  if (kind === 'straight') return Math.min(260, 3200 / Math.max(1, n));
  return 1150 * (n > 12 ? 0.6 : 1);
}
export function moveMs(from, steps) {
  const n = Math.abs(steps), dir = Math.sign(steps);
  let ms = 0;
  for (let i = 1; i <= n; i++) ms += hopMs(hopKind(((from + dir * (i - 1)) % N + N) % N, ((from + dir * i) % N + N) % N), n);
  return ms;
}
export const speedX = (state) => (RULES.speeds[state && state.speed] || RULES.speeds.slow).x;
export const MISTS_POS = STOPS.find(s => s.type === 'mists').id;
export const EXCHANGE_POS = STOPS.find(s => s.type === 'exchange').id;
export const OWNABLE = STOPS.filter(s => s.price).map(s => s.id);
export const GATES = STOPS.filter(s => s.type === 'gate').map(s => s.id);
export const WORKS = STOPS.filter(s => s.type === 'works').map(s => s.id);
export const REALM_STOPS = {};
for (const s of STOPS) if (s.type === 'hold') (REALM_STOPS[s.realm] || (REALM_STOPS[s.realm] = [])).push(s.id);

export function stopColor(s) {
  if (s.type === 'hold') return REALMS[s.realm].color;
  return { gate: '#e0ad3d', works: '#5fcfbf', start: '#f2b632', exchange: '#f2b632', mists: '#b9c3d4', fogwall: '#b9c3d4', favor: '#f6d98c', fate: '#f08ab8', levy: '#a9b8d1' }[s.type] || '#c9c3a8';
}
// Share the band and label colours across the board, event cards and controllers.
export function bandStyle(s) {
  if (!s) return '--c:#f2b632';
  const r = REALMS[s.realm];
  return r ? `--c:${r.color};--band-ink:${r.text};--realm-panel:${r.panel};--panel-ink:#192537` : `--c:${stopColor(s)}`;
}
export function stopGlyph(s) {
  if (s.type === 'hold') return REALMS[s.realm].glyph;
  return { start: 'lantern', favor: 'favor', fate: 'fate', levy: 'coin', gate: 'gate', works: 'bolt', mists: 'mist', exchange: 'bell', fogwall: 'fogwall' }[s.type];
}
export function stopKind(s) {
  if (s.type === 'hold') return REALMS[s.realm].name;
  return { start: 'Home city', favor: 'Card', fate: 'Card', levy: 'Tithe', gate: 'Waygate', works: 'Works', mists: 'The Mist', exchange: 'Auction', fogwall: 'Hazard' }[s.type];
}

// House sigils and colours. Each player picks one of each; no two houses share either.
export const SIGILS = ['crescent', 'star', 'tower', 'key', 'crown', 'hourglass', 'compass', 'gem', 'flame', 'leaf', 'shield', 'spark', 'peak', 'drop', 'sunburst', 'arrow',
  'anchor', 'heart', 'flower', 'fish', 'sword', 'cloud', 'paw', 'chalice'];
export const SIGIL_NAMES = { crescent: 'Crescent', star: 'Star', tower: 'Tower', key: 'Key', crown: 'Crown', hourglass: 'Hourglass', compass: 'Compass', gem: 'Gem', flame: 'Flame', leaf: 'Leaf', shield: 'Shield', spark: 'Spark', peak: 'Peak', drop: 'Drop', sunburst: 'Sunburst', arrow: 'Arrow',
  anchor: 'Anchor', heart: 'Heart', flower: 'Flower', fish: 'Fish', sword: 'Sword', cloud: 'Cloud', paw: 'Paw', chalice: 'Chalice' };
// Twenty-four house colours. They are bright game-piece inks, chosen by measurement to sit apart from the board's
// own colours (every realm band, the Waygates, the works, both faces of the road, the sky and the tiles), to
// stay out of the yellow-to-orange range the road and the Waygates use, and to carry a dark sigil legibly.
// They are listed in the order they are handed out: each next one is the furthest from those before it, so a
// table that takes the defaults gets eight colours that are easy to tell apart. COLOR_ORDER is the order the
// pickers show them in, round the colour wheel.
export const PLAYER_COLORS = ['#fe4a55', '#8be661', '#80aefd', '#fda3b9', '#02a0a1', '#ab70fe', '#f340b6', '#86b004', '#ce788d', '#f970ff', '#658ccf', '#fda7ff',
  '#7d984a', '#c4a4fe', '#5fd001', '#fe75c9', '#db4ee2', '#11b34a', '#fe7878', '#cc8fcd', '#069fea', '#8185fd', '#a085cf', '#fe5c90'];
export const COLOR_NAMES = ['Scarlet', 'Spring', 'Sky', 'Blush', 'Teal', 'Violet', 'Hot pink', 'Lime', 'Dusty rose', 'Fuchsia', 'Denim', 'Petal',
  'Sage', 'Lavender', 'Green', 'Pink', 'Magenta', 'Emerald', 'Coral', 'Mauve', 'Azure', 'Periwinkle', 'Wisteria', 'Raspberry'];
export const COLOR_ORDER = ['Scarlet', 'Coral', 'Raspberry', 'Blush', 'Dusty rose', 'Hot pink', 'Pink', 'Magenta', 'Fuchsia', 'Petal', 'Mauve', 'Violet',
  'Lavender', 'Wisteria', 'Periwinkle', 'Sky', 'Denim', 'Azure', 'Teal', 'Emerald', 'Green', 'Spring', 'Lime', 'Sage'].map(n => COLOR_NAMES.indexOf(n));
// Lines on the end-of-game chart (its surface is CHART_SURFACE) wear each house's own colour, so a line matches
// the token it belongs to. Every one clears 3:1 against that surface with room to spare and none reads as grey.
// The brighter ones sit above the usual lightness band for a dark chart: lowering them into it makes houses that
// differ mainly in lightness look the same, so they stay as they are. Each line also ends at its house's sigil,
// and every value is in the table behind the chart. CHART_COLORS holds any exception to "its own colour".
export const CHART_SURFACE = '#1c1f45';
export const CHART_COLORS = { '#e8ecf1': '#aab0d6' };
export const RIVAL_NAMES = ['Vesper Bot', 'Orrin Bot', 'Kessa Bot', 'Thane Bot', 'Lioré Bot', 'Maddox Bot', 'Yun Bot'];

// Cards. Each has a plain sentence that says exactly what it does, and two voices for the line before it:
// in the Above the cards speak like heralds, in the Below like weary clerks. Favor leans silly in both.
// Effects:
//  money: +/- from the bank          each: +/- with every other house
//  goto: move forward to a stop      back: move back n stops
//  nearest: forward to next gate/works      again: move forward by your last roll once more
//  mists: go to the Mist             lantern: keep; leaves the Mist once
//  repairs: pay per lodge/citadel    perHolding: collect per stop you own
//  catchup: collect hi with no complete realm, lo otherwise
const HOME = STOPS[0].name, FOG = STOPS[MISTS_POS].name;
const toHome = `Advance to ${HOME} and collect the Firstlight Stipend.`, toFog = `Go to ${FOG}. You are lost in the Mist.`, keepLantern = 'Keep this card. Use it once to walk out of the Mist.';
export const CARDS = {
  fate: [
    { tag: 'courier drone home', fx: { k: 'goto', pos: 0 }, does: toHome, above: 'Trumpets on the high road! The city calls its own.', below: 'Recall notice 7-C. You are wanted upstairs.' },
    { tag: STOPS[16].name, fx: { k: 'goto', pos: 16 }, does: `Advance to ${STOPS[16].name}.`, above: 'Your friends have saved you a seat at the Three Broomsticks.', below: 'A snowy lane leads straight to Honeydukes.' },
    { tag: STOPS[31].name, fx: { k: 'goto', pos: 31 }, does: `Advance to ${STOPS[31].name}.`, above: 'A summons arrives from the Iron Hills.', below: 'Follow the ringing of the hammers.' },
    { tag: 'Night Market', fx: { k: 'goto', pos: 18 }, does: `Advance to ${STOPS[18].name}.`, above: 'Hark! The auction bell rings across two worlds.', below: 'The bell again. Somebody is always selling something.' },
    { tag: 'next Waygate', fx: { k: 'nearest', type: 'gate' }, does: 'Move forward to the next Waygate.', above: 'An arch of light opens on the road ahead.', below: 'The next gate is open. For once.' },
    { tag: 'next Works', fx: { k: 'nearest', type: 'works' }, does: 'Move forward to the next Works.', above: 'Lightning leaps the wires and carries you with it.', below: 'Power surge on the line. You are the surge.' },
    { tag: 'optimist back three', fx: { k: 'back', n: 3 }, does: 'Go back three stops.', above: 'Alas, your map was drawn by an optimist.', below: 'Wrong tunnel. It happens.' },
    { tag: 'Tailwind again', fx: { k: 'again' }, does: 'Move forward by your last roll once more.', above: 'The wind is at your back. Ride on!', below: 'The walkway is moving today. Stay on it.' },
    { tag: 'fog early', fx: { k: 'mists' }, does: toFog, above: 'The fog rolls in like a grey sea and swallows the road.', below: 'Visibility: none. Estimated delay: unknown.' },
    { tag: 'The Lantern', fx: { k: 'lantern' }, does: keepLantern, above: 'A Lantern, lit at the first fire.', below: 'One lantern, standard issue. Sign here.' },
    { tag: 'Road wardens', fx: { k: 'repairs', outpost: 25, citadel: 100 }, does: 'Pay 25 for each lodge and 100 for each citadel.', above: 'The road wardens ride out to inspect your works.', below: 'Building inspection. They found everything.' },
    { tag: 'salvage', fx: { k: 'money', amt: 50 }, does: 'Collect 50.', above: "A rival's caravan throws a wheel. Fortune favours the swift.", below: 'Salvage rights, clause four. Finders keepers.' },
    { tag: 'Toll dispute', fx: { k: 'each', amt: -30 }, does: 'Pay every other player 30.', above: 'A quarrel at the border, settled the old way: with your purse.', below: 'Toll dispute. You lost. Everyone gets a cut.' },
    { tag: 'without papers', fx: { k: 'money', amt: -60 }, does: 'Pay 60.', above: 'Caught on the open road without papers!', below: 'Papers, please. No papers. That will be 60.' },
    // Two cards that act only on the richest house: the one worth most, counting coins, stops and buildings.
    { tag: 'Toll ceiling', fx: { k: 'cap', max: 300, rounds: 2 }, does: 'For two rounds, whoever is richest right now charges no more than 300 a stop.', above: 'The Council frowns upon the grandest among you and fixes their tolls by decree.', below: 'Price review. The biggest operator is capped until further notice.' },
    { tag: 'Borrowed seal', fx: { k: 'passage', n: 2 }, does: 'Take two free passages on the stops of whoever is richest right now.', above: 'A seal ring, found in the road, opens the grandest gates twice.', below: 'Someone left a staff pass in the lift. It works twice.' },
  ],
  favor: [
    { tag: 'patron', fx: { k: 'money', amt: 150 }, does: 'Collect 150.', above: 'A patron adores your hat and funds your whole household.', below: 'An anonymous backer. Do not ask. Collect quietly.' },
    { tag: 'Harvest fair', fx: { k: 'each', amt: 20 }, does: 'Every other player pays you 20.', above: 'Harvest fair! You are crowned Marrow Monarch, and tribute is due.', below: 'You won the office raffle. Everyone chips in, grudgingly.' },
    { tag: 'bonds', fx: { k: 'money', amt: 100 }, does: 'Collect 100.', above: 'Your bonds mature like a fine cheese.', below: 'Your bonds matured. Unlike some.' },
    { tag: 'old debt', fx: { k: 'money', amt: 75 }, does: 'Collect 75.', above: 'The Council finds an old debt it owes you, and blushes.', below: 'Accounting error in your favour. They hate that.' },
    { tag: 'riddle', fx: { k: 'money', amt: 25 }, does: 'Collect 25.', above: 'You win the riddle contest. The answer was a goose.', below: 'You guessed the weight of the cake. Second prize.' },
    { tag: 'cousin', fx: { k: 'money', amt: 120 }, does: 'Collect 120.', above: 'A distant cousin remembers you kindly, and richly.', below: 'An aunt you never met left you something. Sad. Collect.' },
    { tag: 'Charter dividend', fx: { k: 'perHolding', amt: 15 }, does: 'Collect 15 for every stop you hold.', above: 'Your charter pays a dividend, and the bells ring for it.', below: 'Dividend day. The form is in triplicate; the money is real.' },
    { tag: 'Stargazer', fx: { k: 'catchup', hi: 200, lo: 50 }, does: 'Collect 200 if you hold no whole realm, otherwise 50.', above: 'A stargazer names a star for the humblest traveller.', below: 'Hardship fund. You qualify, or you nearly do.' },
    { tag: 'The Lantern', fx: { k: 'lantern' }, does: keepLantern, above: 'A Lantern, left on your doorstep by a friend.', below: 'Somebody left a lantern in lost property. It is yours now.' },
    { tag: 'recalls you', fx: { k: 'goto', pos: 0 }, does: toHome, above: 'The Council recalls you with honours and a small parade.', below: 'Mandatory fun at head office. Attendance is paid.' },
    { tag: 'Storm season', fx: { k: 'repairs', outpost: 30, citadel: 90 }, does: 'Pay 30 for each lodge and 90 for each citadel.', above: 'Storm season! Every roof you own sings in the rain.', below: 'The damp got in. It always gets in.' },
    { tag: 'Healer', fx: { k: 'money', amt: -50 }, does: 'Pay 50.', above: 'A rough crossing. The healer is kind, and not cheap.', below: 'You slipped on the stairs. There are a lot of stairs.' },
    { tag: 'apprentice', fx: { k: 'money', amt: -60 }, does: 'Pay 60.', above: 'You sponsor a guild apprentice who eats like three.', below: 'You have been volunteered as a mentor.' },
    { tag: 'papers lost', fx: { k: 'mists' }, does: toFog, above: 'Your papers blow away, and you chase them into the fog.', below: 'Your papers are in the fog. So, now, are you.' },
    { tag: 'Letter of passage', fx: { k: 'passage', n: 3 }, does: 'Take three free passages on the stops of whoever is richest right now.', above: 'A letter of passage, sealed by a hand you do not know.', below: 'A stamped pass for the main concourse. Three uses, no questions.' },
    { tag: 'Fair tolls', fx: { k: 'cap', max: 300, rounds: 2 }, does: 'For two rounds, whoever is richest right now charges no more than 300 a stop.', above: 'The harvest was kind, and the Council bids the richest among you be kind as well.', below: 'A complaint was upheld. The largest landlord charges less, briefly.' },
  ],
};
// A card's words: the voice of the side it was drawn on, then what it does.
export const cardVoice = (deck, i, side) => CARDS[deck][i][side === 'below' ? 'below' : 'above'];
export const cardText = (deck, i, side) => `${cardVoice(deck, i, side)} ${CARDS[deck][i].does}`;

// Round limit for a game length at a given table size (0 means no limit).
// How many dice a house rolls: two, or three in a Sprint.
export const diceFor = (length) => (RULES.lengths[length] || {}).dice || 2;
export function roundsFor(length, players) {
  const L = RULES.lengths[length]; if (!L || !L.rounds) return 0;
  return L.rounds[Math.max(RULES.minPlayers, Math.min(RULES.maxPlayers, players)) - RULES.minPlayers];
}
// A plain-words description of a game length for the table as it stands now.
// Time left, in the round figure a person would say: to the nearest five minutes, and never less than five.
export const minutesLeft = (ms) => Math.max(5, Math.round(ms / 60000 / 5) * 5);
export function lengthBlurb(length, players, speed) {
  const n = Math.max(RULES.minPlayers, Math.min(RULES.maxPlayers, players)), rounds = roundsFor(length, n);
  if (!rounds) return 'No round limit. The first player to be ruined ends the game, and the richest player wins. The Firstlight Stipend fades after round 20.';
  // A turn is mostly people deciding; the big screen's own show is about ten seconds of it at Normal, and scales with the speed.
  const perTurn = RULES.secondsPerTurn + ((RULES.speeds[speed] || RULES.speeds.normal).x - 1) * 10;
  const mins = Math.max(5, Math.round(rounds * n * perTurn / 60 / 5) * 5);
  const L = RULES.lengths[length];
  return `${rounds} rounds, about ${mins} minutes with ${n} players. ${L.dice === 3 ? 'Three dice every turn. ' : ''}Richest player wins.`;
}

export const LEVEL_NAMES = ['No buildings', '1 lodge', '2 lodges', '3 lodges', '4 lodges', 'Citadel'];

// End-of-game awards, in the order they are considered. Up to four are given out.
// ---------- public goals ----------
// Every game draws one goal from each group and announces all three at the start. They open at half-time. Each is
// a race: the first house to reach it takes the whole prize, and a house that reaches it later takes half, once.
// A house may win as many of the three as it can. A house that has built cannot win one: building and chasing the
// goals are two ways to play, and the order a house takes them in is its to choose.
//
// The test for a goal: does chasing it pull a house away from the usual way to win a game like this (buy every
// stop, finish a realm, build on it), or is it aimed at the house in front? Holding both Works or winning auctions
// is what anyone would do anyway, so goals like those are gone. What is left pays for restraint, for blocking, for
// twins and for dealing, so a house that is behind at half-time has a second way to play, and has to choose it.
// `of` is what it takes: a number, or a function of the game length and the number of houses. `not` lists the
// lengths a goal is left out of. `text` says what to do.
const word = (n) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][n] || String(n);
export const GOAL_GROUPS = { estate: 'Estate', road: 'Road', purse: 'Purse' };
// `short` and `text` are how a goal is said everywhere during play, in plain words. `name` is only the title a house is
// given for it at the ending, so it is an ordinary English title, not a nickname anyone has to decode mid-game.
export const GOALS = {
  // Estate: the shape of what a house holds, not the size of it.
  seeds:    { group: 'estate', name: 'The Wanderer', short: (n) => `One stop each in ${n} realms`, prize: 1500,  of: (len, n) => (len === 'sprint' || n >= 7 ? 4 : 5), text: (n) => `Hold one stop in each of ${word(n)} realms, and never two in one realm.` },
  keystone: { group: 'estate', name: 'The Blocker', short: () => 'Block another player’s realm', prize: 1500,  of: 1, not: ['sprint'], text: () => 'Hold the third stop of a realm while another player holds the other two.' },
  twins2:   { group: 'estate', name: 'The Twin Keeper', short: (n) => (n === 1 ? 'Hold a pair of twins' : `Hold ${n} pairs of twins`), prize: 1500, of: (len) => (len === 'sprint' ? 1 : 2), text: (n) => (n === 1 ? 'Hold a stop and its twin: the stop directly above or below it.' : `Hold ${word(n)} pairs of twins: a stop and the stop directly above or below it.`) },
  ward:     { group: 'estate', name: 'The Guardian', short: () => 'Hold twins of 2 built stops', prize: 1500, of: 2, not: ['sprint'], text: () => 'Hold the twins of two stops other players have built on.' },
  // Road: what a house lets go, and where it may pass.
  walk:     { group: 'road', name: 'The Auctioneer', short: (n) => `Send ${n} stops to auction`, prize: 1500,  of: (len) => (len === 'sprint' ? 2 : 3), text: (n) => `Send ${word(n)} stops to auction that you had enough coins to buy.` },
  long:     { group: 'road', name: 'The Bargain Hunter', short: () => 'Auction a stop, win it for less', prize: 1500,  of: 1, text: () => 'Send a stop to auction, then win it there for less than its price.' },
  // Purse: bids and deals.
  lean:     { group: 'purse', name: 'The Underdog', short: (n) => (n === 1 ? 'Win an auction from the bottom half' : `Win ${n} auctions from the bottom half`), prize: 1500, of: (len) => (len === 'sprint' ? 1 : 2), text: (n) => `Win ${n === 1 ? 'an auction' : `${word(n)} auctions`} while you are in the bottom half of the table by worth (coins, stops and buildings together).` },
  spoiler:  { group: 'purse', name: 'The Spoiler', short: () => 'Win a needed stop at auction', prize: 1500, of: 1, text: () => 'Win an auction for a stop that another player needed to complete a realm.' },
  march:    { group: 'purse', name: 'The Challenger', short: () => 'Outbid the richest player', prize: 1500, of: 1, text: () => 'Win an auction in which the richest player also bid.' },
  flip:     { group: 'road', name: 'The Dealer', short: () => 'Trade away an auction win', prize: 1500, of: 1, not: ['sprint'], text: () => 'Trade away a stop you won at auction.' },
};
// Free passage, in words: "one free passage", "three free passages".
export const passWords = (n) => (n === 1 ? 'one free passage' : `${word(n)} free passages`);
// What a goal asks for at this table, fixed when the game starts.
export const goalNeed = (id, length, houses) => { const g = GOALS[id]; return typeof g.of === 'function' ? g.of(length, houses) : g.of; };
export const goalText = (g) => GOALS[g.id].text(g.of);
// The same goal in a few plain words, for the places where there is room for no more: what to do, not what it is called.
export const goalShort = (g) => (GOALS[g.id].short ? GOALS[g.id].short(g.of) : GOALS[g.id].name);

// The game's own words, in plain ones. Shown beside the word the first time it comes up in a game.
export const PLAIN = {
  start: 'Firstlight is the start',
  levy: 'A tithe is a tax',
  gate: 'A Waygate is a shortcut you can own',
  twist: 'The Twist crosses to the other side',
};

// ---------- the omen ----------
// One rule that is different tonight, drawn from eight when the game starts and announced with the goals. Each one
// opens something a house can choose to use, rather than paying anyone for where the dice put them.
// OMEN_WORD is what the table calls it; change it here and every screen follows.
export const OMEN_WORD = 'omen';
export const OMENS = {
  twins:   { name: 'Twin Tide',     text: 'You pay no toll on the twin of a stop you hold.' },
  gates:   { name: 'Open Gates',    text: 'Land on any Waygate and you can move to any other Waygate.' },
  fee:     { name: 'Finder’s Fee',  share: 0.2, text: 'Send a stop to auction and you get 20% of the winning bid.' },
  rich:    { name: 'Rich Pickings', share: 1.5, text: 'Every goal pays 50% more.' },
  pot:     { name: 'The Tithe Pot', text: 'Tithes go into a pot. The next player to complete a goal wins it.' },
  terms:   { name: 'Easy Terms',    text: 'A mortgaged stop still collects half its toll. Paying off a mortgage costs no interest.' },
  fog:     { name: 'Blind Fog',     text: 'A player lost in the Mist collects no tolls.' },
  onebid:  { name: 'One Bid',       text: 'In every auction, each player can bid only once.' },
};

// Awards for the ending. Each goes to the house that clearly leads it, and the ones shown are chosen so that
// as many different houses as possible get one, starting from the bottom of the standings. They are listed
// in the order they are tried, silliest first.
export const AWARDS = {
  steps:  { name: 'The Traveler', line: (n) => `walked ${n.toLocaleString('en-US')} stops` },
  paid:   { name: 'Paying the Troll', line: (n) => `paid ${n.toLocaleString('en-US')} in tolls` },
  mists:  { name: 'Lost in the Mist', line: (n) => `wandered in ${n === 1 ? 'once' : n + ' times'}` },
  cards:  { name: 'Card Collector', line: (n) => `turned over ${n} ${n === 1 ? 'card' : 'cards'}` },
  again:  { name: 'Lucky Dice', line: (n) => `rolled again ${n === 1 ? 'once' : n + ' times'}` },
  tithes: { name: 'The Taxman’s Friend', line: (n) => `paid ${n.toLocaleString('en-US')} in tithes` },
  trades: { name: 'The Dealmaker', line: (n) => `struck ${n} ${n === 1 ? 'trade' : 'trades'}` },
  falls:  { name: 'The Comeback', line: (n) => `rose from ruin ${n === 1 ? 'once' : n + ' times'}` },
  laps:   { name: 'Homing Pigeon', line: (n) => `came home ${n === 1 ? 'once' : n + ' times'}` },
  top:    { name: 'Boldest Bid', line: (n) => `paid ${n.toLocaleString('en-US')} for one stop at auction` },
  built:  { name: 'Master Builder', line: (n) => `raised ${n} ${n === 1 ? 'building' : 'buildings'}` },
  tolls:  { name: 'Toll Baron', line: (n) => `collected ${n.toLocaleString('en-US')} in tolls` },
  stops:  { name: 'The Landlord', line: (n) => `finished holding ${n} ${n === 1 ? 'stop' : 'stops'}` },
  cash:   { name: 'Deep Pockets', line: (n) => `finished with ${n.toLocaleString('en-US')} coins` },
};

// Whether a house's jingle plays. `when` is 'turn' (with the round that turn belongs to), 'try' for the practice
// dice in the lobby, or 'award'.
export function jinglePlays(mode, when, round = 1) {
  if (mode === 'off') return false;
  return mode !== 'first' || when !== 'turn' || round <= 1;
}
// What the setting means, in one line, for the phones.
export const jingleNote = (mode) => (mode === 'off' ? 'No jingles on the big screen. A turn starts with a short chime.'
  : mode === 'first' ? 'Jingles play through the first round, and at the awards. After that a turn starts with a short chime.'
    : 'A player’s jingle plays on the big screen each time their turn starts.');

// House jingles: a few notes that play when a house's turn begins, so each player learns to hear their own turn.
// Every house picks one and no two houses share one. The notes themselves live in sound.js.
export const JINGLES = [
  ['fanfare', 'Fanfare'], ['lullaby', 'Lullaby'], ['march', 'March'], ['skylark', 'Skylark'], ['musicbox', 'Music Box'], ['bugle', 'Bugle'],
  ['riddle', 'Riddle'], ['waltz', 'Waltz'], ['hop', 'Hop'], ['cascade', 'Cascade'], ['climb', 'Climb'], ['echo', 'Echo'],
  ['cuckoo', 'Cuckoo'], ['knock', 'Knock Knock'], ['whistle', 'Whistle'], ['swoop', 'Swoop'], ['clockwork', 'Clockwork'], ['shanty', 'Shanty'],
  ['gong', 'Gong'], ['sparkle', 'Sparkle'], ['stomp', 'Stomp'], ['yodel', 'Yodel'], ['drumroll', 'Drumroll'], ['doorbell', 'Doorbell'],
].map(([id, name]) => ({ id, name }));

// What a goal pays the first house to reach it. Every goal pays the same.
const GOAL_PRIZE = Math.max(...Object.values(GOALS).map(g => g.prize));
// What a goal pays the first house to reach it in a game of this length, before any omen.
export const goalBase = (id, length) => (length === 'sprint' ? RULES.goalSprint : (GOALS[id] || {}).prize || 0);
// How to play, as eight pictures with a few words each. The lobby, the phones and the start page all show
// these; the full rules sit behind them for anyone who wants the detail.
export const HOWTO = [
  { pic: 'go',    head: 'Roll and move',  text: 'Tap the dice on your phone. Always left to right.' },
  { pic: 'claim', head: 'Free stop',      text: 'Claim it, or any player may bid for it.' },
  { pic: 'toll',  head: 'Held stop',      text: 'Pay its toll, unless a truce gives you free passage.' },
  { pic: 'build', head: 'Whole realm',    text: 'All of one colour doubles tolls. Then build.' },
  { pic: 'twin',  head: 'Twins',          text: 'Hold a stop: pay half on the one beneath or above it.' },
  { pic: 'twist', head: 'The Twist',      text: `Off the right edge you swap sides. Coming home pays ${RULES.stipend}.` },
  { pic: 'goals', head: 'Goals',          text: 'Three races from half-time. Be first for the full prize.' },
  { pic: 'win',   head: 'Richest wins',   text: 'Count up at the last round. Nobody is knocked out.' },
];

// The rules, once, in plain words. Phones show this under How to play on their Table tab, the big screen shows it
// before a game on request, and the start page lists it. Numbers come from RULES so they stay true.
const pct = (x) => Math.round(x * 100);
const LEVIES = STOPS.filter(x => x.type === 'levy');
export const RULEBOOK = [
  { title: 'How to win', lines: [
    'Be the richest player when the game ends. Your worth is your coins plus the value of your stops and buildings.',
    'Sprint and Standard games end after a set number of rounds. A Saga has no round limit: it ends the moment any player is ruined.',
  ] },
  { title: `Tonight’s goals and ${OMEN_WORD}`, lines: [
    'Every game has three goals, shown at the start and on every phone. They open at half-time (round 11 in a Saga).',
    `Each goal is a race. The first player to reach it takes ${GOAL_PRIZE.toLocaleString('en-US')} coins, and every player who reaches it later takes ${Math.round(GOAL_PRIZE * RULES.goalLater).toLocaleString('en-US')}, once. In a Sprint: ${RULES.goalSprint.toLocaleString('en-US')} and ${Math.round(RULES.goalSprint * RULES.goalLater).toLocaleString('en-US')}.`,
    'Reach a goal early and stay qualified until half-time to keep your place. If you lose the condition, qualifying again puts you back in line.',
    'A player with a building cannot win a goal, so decide which comes first: the goals, or building.',
    `Every game also has one ${OMEN_WORD}: a single rule that is different tonight, for every player.`,
  ] },
  { title: 'Your turn', lines: [
    'Roll the dice on your phone: two dice, or three in a Sprint. Your token moves that many stops, always left to right.',
    'Run off the right-hand end and the Twist brings you back in on the left, on the other side.',
    'Roll doubles and you go again. A third double in a row sends you to the Mist.',
    'With three dice, all three must match to go again, and any two the same walk you out of the Mist.',
    'Before you roll and after you move, you may build, mortgage or redeem. You may offer a trade at any time.',
    'A turn with nothing left to decide ends by itself.',
  ] },
  { title: 'The Mist', lines: [
    `Lost in the Mist, you do not move. Roll doubles to walk out, pay a guide ${RULES.bail}, or use a Lantern.`,
    'After three tries you pay the guide and move on.',
  ] },
  { title: 'Where you land', lines: [
    'A free stop: claim it at its price, or pass and every phone bids for it.',
    'A stop another player holds: pay its toll. A mortgaged stop charges nothing.',
    'Fate or Favor: a card lands face down. Turn it over on your phone. Its last sentence says exactly what happens.',
    `A tithe: pay ${LEVIES.map(x => `${pct(x.rate)}% at the ${x.name}`).join(' or ')}, of everything you are worth. Never less than ${LEVIES[0].min}.`,
    `${STOPS[EXCHANGE_POS].name}: a random free stop goes to auction.`,
    `${STOPS.find(x => x.type === 'fogwall').name}: go to ${STOPS[MISTS_POS].name}, lost in the fog.`,
  ] },
  { title: 'Tolls and building', lines: [
    'Hold every stop in a realm and its basic tolls double. Then you can build there.',
    'Build evenly across the realm: up to four lodges on a stop, then a citadel. Every building raises the toll, and each stop lists its tolls.',
    `Waygates charge ${RULES.gateRent.join(', ')} for one, two, three or four held. Land on your own and you may step through to another you hold.`,
    `Works charge ${RULES.worksMult[0]} times the dice roll, or ${RULES.worksMult[1]} times if you hold both.`,
  ] },
  { title: 'Twins', lines: [
    'Every stop has a twin on the other side of the strip, directly above or below it on the board.',
    'Hold a stop, unmortgaged, and you pay half toll on its twin.',
  ] },
  { title: 'Free passage and truces', lines: [
    'A trade can include free passage: one, three or five landings on the other player’s stops with no toll.',
    'Free passage both ways is a truce. The Trade tab offers one in a single tap.',
  ] },
  { title: 'Auctions', lines: [
    `Bidding opens at ${RULES.minBid} and rises by at least ${RULES.bidStep}. Every bid restarts a short clock.`,
    'Any player may join the bidding from their phone. Nobody has to.',
    'The highest bid when the clock runs out wins. If nobody bids, the stop stays free.',
  ] },
  { title: 'The richest player', lines: [
    'The richest player is the one worth most: coins, plus stops at their price (half if mortgaged), plus buildings at cost, minus debt. It wears the crown.',
    'Four Fate and Favor cards act on whoever is richest as the card is turned over: two give the drawer free passage on its stops, two hold its tolls to 300 for two rounds.',
    'The card names that player and their worth, and its effect stays with that player even if another player overtakes them. If two players are tied for richest, the card does nothing.',
  ] },
  { title: 'Money', lines: [
    `Every player starts with ${RULES.startCash.toLocaleString('en-US')} coins. That is enough for about six average stops; all ${STOPS.filter(x => x.price).length} together cost ${STOPS.reduce((a, x) => a + (x.price || 0), 0).toLocaleString('en-US')}.`,
    `Each time the Twist brings you back up to ${STOPS[0].name} you collect the Firstlight Stipend of ${RULES.stipend}.`,
    `Players that are behind collect more: ${RULES.underdog.last} extra for the player worth the least, ${RULES.underdog.low} extra for the rest of the bottom half.`,
    `Mortgage a stop for half its price. It charges no toll until you pay that amount back plus ${pct(RULES.unmortgageFee)}%.`,
  ] },
  { title: 'Debt and ruin', lines: [
    'If you cannot pay, sell buildings for half their cost and mortgage stops until you can.',
    'If even that is not enough, you are ruined. The bank buys back your stops, pays what it can to whoever you owe, and the stops go back on the market.',
    `Nobody is knocked out. A ruined player starts again with a Second Wind of ${RULES.grant} and plays on. In a Saga, the first ruin ends the game.`,
  ] },
  { title: 'Pace', lines: [
    'The big screen plays every move at Slow, Normal or Fast, and a new table starts at Normal. Any player can pause from the Table tab.',
    'With the turn timer on, a player who runs out of time has the move made for them: a roll, a claim or a pass, or the end of the turn. Never a trade or a building.',
  ] },
];
// One line that says how this table is set up.
export function tableLine(state) {
  const L = RULES.lengths[state.length] || RULES.lengths.standard, n = Math.max(state.players.length, RULES.minPlayers), rounds = state.maxRounds || roundsFor(state.length, n);
  const pace = RULES.paces[state.pace] || RULES.paces.steady;
  const cash = (L.cash || RULES.startCash).toLocaleString('en-US');
  return `${L.label} game${rounds ? `, ${rounds} rounds` : ', no round limit'}${L.dice === 3 ? ', three dice' : ''}. Start with ${cash}. Turn timer: ${pace.secs ? pace.label : 'off'}.`;
}
