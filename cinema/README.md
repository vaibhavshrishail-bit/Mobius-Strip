# Möbius opening film

The repository includes the playable streams and the renderer. A normal release can serve the site as checked in. No media generation service or secret is needed. Only the host lobby requests the movie.

## Playback

The silent 40-second loop has four demonstration pieces. The QR code, roster, controls and captions are separate HTML elements. The roster comes from the actual room. Joining a table, changing settings and rolling practice dice leave the video element in place.

The static files under `cinema/media/v3` include 1080p60 and 1080p30 H.264 playlists with two-second fragments. Apple devices with native HLS use the playlist directly. Other browsers use MediaSource or assemble the fragments as an MP4. Data Saver selects the lighter stream. Sustained dropped frames trigger a switch to 30 fps. The still frame covers loading, blocked autoplay, reduced motion and playback failures.

## Rebuild only when the artwork or camera changes

Run the following from the repository root on Linux with Bash, C++17 g++ with OpenMP, FFmpeg with libx264, ffprobe and Node 22 or newer.

```sh
bash cinema/render.sh
node cinema/test.mjs
node cinema/check-stream.mjs
```

The renderer validates the geometry, produces two full MP4s, extracts a poster and calls `pack.sh` to create the streams. Set `THREADS=2` for a small machine. Commit the versioned stream directory and poster with the source changes. Keep the full intermediate MP4s out of Git. Use a fresh media directory name and update the paths in the player, tests and pack script when replacing the film to avoid mixing cached fragments.

For local viewing run `python3 -m http.server 8000 --bind 127.0.0.1` from the root and select **Host on this screen** at http://127.0.0.1:8000/. Use a reachable HTTPS deployment for joining phones.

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
