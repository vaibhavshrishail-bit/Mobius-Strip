# Browser checks

These run the game in real browsers, old and new, and on the published site. GitHub runs them by itself
(`.github/workflows/check.yml`); the main README says when, and how to run them by hand.

| File | What it checks |
| --- | --- |
| `tv.mjs` | One browser engine, start to finish: the menu at seven screen sizes, a remote's arrows, OK and Back, the lobby, a played game, the result and rematch, the QR code read off the screen, link failure, the failure message, diagnostics |
| `link.mjs` | An old engine hosting, with three phones in separate browsers over a real WebSocket relay (`relay.mjs`) |
| `linkdown.mjs` | What the lobby says when the phone link cannot be opened |
| `hostphone.mjs` | The big screen as a display only: the front page opens a table by itself and the host phone runs everything, including the screen's switches, a reload of the screen, closing the table, and a game that comes back with none of its people there. Also: a display shows nothing to press (before a phone joins, during a game), OK on the remote asks for full screen, the sound switches on every phone, the way back in (the code on the turn card, and “Back to your game” on a phone that left), a move as one animation, four even tabs, and the words players and bots |
| `films.mjs` | A browser that claims to play playlists and never does (the Samsung set): the lobby film still starts by itself and runs past its own length without seeking back, and the ending plays its own film. The menu on a big screen plays the film behind its buttons and puts it away when the menu is left. Skipped on a browser without H.264 |
| `screens.mjs` | The screens different televisions report, pointer remotes, and Back where Back means "leave this page" |
| `spacing.mjs` | On a browser without `gap` in rows: is the space between items really there? |
| `live.mjs` | The published site over the real phone link |
| `run.mjs` | Runs any of the above and prints one table |
| `engines.mjs` | Fetches the old browser builds (Chromium 64, 69, 76, 86) from npm |
| `cdp.mjs`, `lib.mjs`, `relay.mjs` | A small driver for old browsers, shared paths and servers, and a stand-in for the Realtime service |

Engine 63 is Chromium 64 with `ResizeObserver` removed, which is the difference that matters between them.
