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

## Direction

Follow three pawns along a continuous miniature road. New keeps appear on acquired properties. The gates between the two halves signal the Twist. The path is staged for the camera and does not simulate a legal game or show every non-property space. Eight five-second chapters run in property order, starting at Velen. At 15 seconds the fourth chapter travels through Diagon Alley, Hogsmeade and Hogwarts. At 20 seconds the road crosses to Mars. At 40 seconds it returns to the opening pose. The endpoint is excluded to avoid a one-frame hold.

The captions use the actual property groups from js/data.js and the video's playback time. Keep the same chapter timings for replacement footage or update js/lobby-film.js. Keep all text, table IDs and controls out of the video. The demo movie with the sample roster is strictly for visual review.

## Verification

The Node check exercises the game engine and host code with simulated DOM and video events. Before release, test on the target TV. Let the loop wrap, seat phones during playback, remove a rival, open settings, change the game length and return. Check that the roster stays legible at eight houses. Confirm that Start game works with playback blocked and that the film stops when play begins.
