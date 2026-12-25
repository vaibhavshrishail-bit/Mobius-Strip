// Replayable test games, using the same engine and opponent logic as the host.
import { createGame, applyIntent, tick } from '../js/engine.js';
import { botIntent } from '../js/bot.js';
export function play(seed = 7, seats = 4) {
  const game = createGame('TEST', seed);
  let now = 100000;
  function send(id, it) {
    const res = applyIntent(game, id, it, now);
    if (!res.ok) throw Error(JSON.stringify([it, res]));
  }
  for (let i = 0; i < seats; ++i) send('#host', {k:'addRival'});
  send('#host', {k:'start'});
  for (let n = 0; n < 5000 && game.phase === 'playing'; ++n) {
    now += 500;
    if (tick(game, now)) continue;
    const move = game.players.map(p => [p.id, botIntent(game, p.id)]).find(m => m[1]);
    if (move) send(...move);
    else if (game.auction) now = game.auction.ends;
    else throw Error('Game stalled');
  }
  if (game.phase !== 'ended') throw Error('Game did not finish');
  return game;
}
