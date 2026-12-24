# Möbius Strip

An original trading board game for 3 to 8 players. The big screen is the board; every phone is a controller.

**Play it:** https://vaibhavshrishail-bit.github.io/Mobius-Strip/

Open the site on a TV or laptop and choose **Host on this screen**. Each player scans the QR code
(or opens the site and enters the four-letter table code) and their phone becomes their controller:
roll, claim, bid, build, mortgage and trade.

- The board is one road in a figure of eight: 18 stops in the daylight of the Above, 18 in the dark of the Below, joined by a single twist
- Eight realms, four on each side. Every stop carries its realm's colour, symbol and name
- The big screen shows the board only. Rolling, buying, bidding, building and trading happen on the phones
- Live auctions on every phone when a stop is declined
- Three to eight houses at a table. Rival AI houses can fill empty seats, so one or two people can still play
- A one-screen mode for passing a single device around
- Sprint, Standard and Saga game lengths. Round limits shrink as the table grows, and the lobby shows the expected time

## How it is built

Plain HTML, CSS and JavaScript modules. No build step.

| File | What it holds |
| --- | --- |
| `js/data.js` | The board, realms, prices and cards |
| `js/engine.js` | The rules. Pure logic, no screen code |
| `js/bot.js` | Rival houses |
| `js/host.js` | The host screen's game loop |
| `js/net.js` | The links between host and phones |
| `js/board.js`, `js/tv.js` | The big screen: the road, the tiles, the tokens and the two status bars |
| `js/phone.js` | The controller |
| `js/config.js` | Site settings |

The big screen owns the game. Phones send small requests and receive the latest state. On the public
site those messages travel over a Supabase Realtime broadcast channel named after the table code.
Add `?seat=2` to the address to give a browser tab its own identity when trying several players on one computer.
Nothing is stored in a database.

`js/qrcode.js` is Kazuhiko Arase's QR Code Generator (MIT). `js/supabase.js` is the Supabase
JavaScript client (MIT).
