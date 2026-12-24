# Möbius Strip

An original trading board game for one big screen and everyone's phones, played on a road with one side.

**Play it:** https://vaibhavshrishail-bit.github.io/Mobius-Strip/

Open the site on a TV or laptop and choose **Host on this screen**. Each player scans the QR code
(or opens the site and enters the four-letter table code) and their phone becomes their controller:
roll, claim, bid, build, mortgage and trade.

- The board is a Möbius band: 36 stops in two lanes, joined by a twist, so a full trip goes around twice
- Eight realms, from fen villages on the Overside to an orbital ring on the Underside
- Live auctions on every phone when a stop is declined
- Rival AI houses, and a one-screen mode for passing a single device around
- Sprint (about 30 minutes), Standard (about an hour) and Saga game lengths

## How it is built

Plain HTML, CSS and JavaScript modules. No build step.

| File | What it holds |
| --- | --- |
| `js/data.js` | The board, realms, prices and cards |
| `js/engine.js` | The rules. Pure logic, no screen code |
| `js/bot.js` | Rival houses |
| `js/host.js` | The host screen's game loop |
| `js/net.js` | The links between host and phones |
| `js/board.js`, `js/tv.js` | The big screen: the band, the tiles and the table display |
| `js/phone.js` | The controller |
| `js/config.js` | Site settings |

The big screen owns the game. Phones send small requests and receive the latest state. On the public
site those messages travel over a Supabase Realtime broadcast channel named after the table code.
Add `?seat=2` to the address to give a browser tab its own identity when trying several players on one computer.
Nothing is stored in a database.

`js/qrcode.js` is Kazuhiko Arase's QR Code Generator (MIT). `js/supabase.js` is the Supabase
JavaScript client (MIT).
