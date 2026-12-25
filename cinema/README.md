# Möbius opening film

This is the host lobby review build. The normal game and the end screen have no new dependencies. Only the host lobby asks for the film. Joining phones keep using the original controller.

## Build once

The review branch stores the renderer and a still frame. The two MP4s are build outputs. Run from the repository root on a Linux computer or build runner with Bash, g++ with OpenMP and C++17, FFmpeg with libx264, ffprobe, Node 22+ and Python 3.

```sh
node cinema/test.mjs
bash cinema/render.sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000/ and choose **Host on this screen**. The loop plays during seating. Use **Settings** for all the original setup controls. Use **Back to film** to return. Loopback is for a single-device check. To test actual phones later, serve the built site at an HTTPS address they can reach and verify the table code matches the host.

The render takes several minutes. Set THREADS=2 for a smaller machine. The script checks both encodes before installing them. It creates these files under cinema/media/.

| File | Use |
| --- | --- |
| journey.mp4 | Silent 40-second 1080p60 H.264 loop |
| journey30.mp4 | Silent 40-second 1080p30 fallback |
| still.jpg | Reduced motion, loading and playback failures |

For a future approved static release, run the first two commands in the build job and include the three media files in its site artifact alongside index.html, js, css, fonts and the existing site assets. Cache the encodes by a hash of cinema/src and cinema/render.sh. Rebuild when the art or camera changes. Publishing the raw review branch without building would show the still frame. No deployment runs from this branch. No film generation happens at game time. There is no external rendering account, key or model call.

## The two laps

Follow the red pawn with the gold crown. The camera travels across both faces of one physical ribbon. Its width and surface normal reverse after one circuit and return to their opening directions after the next. A sun and crescent mark the centre. The fixed QR, seated houses and Start game button stay on a separate layer.

| Film time | Camera |
| --- | --- |
| 0–4 s | Orbit the complete strip and approach the outer lane. |
| 4–16 s | Visit Velen, the North, Arrakis and the Wizarding World for three seconds each. |
| 16–22 s | Cross the half-twist at 19 seconds and follow the pawn into the Below. |
| 22–34 s | Pass Mars, Alpha Halo, Coruscant and the Dwarven Kingdoms. |
| 34–38 s | Cross the same twist in the other direction relative to the board surface, reaching the Above. |
| 38–40 s | Pull back to match the opening camera position and velocity. |

The miniature landmarks and keep construction illustrate the game. Movement is choreographed for the shot and does not simulate a legal match. The final frame lands one frame interval before the opening pose to avoid a hold on replay. The preview film with a sample roster is for review only. The live host needs the clean video so it can generate its own QR code.

The geometry and the camera are defined in `src/ribbon.h` and `src/camera.h`. The property labels come from `js/data.js` and follow the player clock in `js/lobby-film.js`. If the cut changes, update the timings in that file and `cinema/test.mjs` together.

## Verification

The renderer runs a geometry check before encoding. It verifies both circuits at 1,025 sample positions, checks all camera steps and verifies both twist crossings. The Node check exercises the game engine and host code with simulated DOM and media events.

Before release, test on the intended TV. Let the loop wrap, seat phones during playback, remove a rival, open settings, change the game length and return. Check that the roster stays legible at eight houses. Confirm that Start game works with playback blocked and that the film stops when play begins.
