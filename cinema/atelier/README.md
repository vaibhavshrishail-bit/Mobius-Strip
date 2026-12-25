# The Long Way Home

This review build includes both lobby streams and both soundtracks. From a checkout at the repository root, run `python3 -m http.server 8080`, open [the local game](http://localhost:8080/) and select **Host on this screen** or local play. The room, QR, roster, controls and chapter names stay in HTML. Use the sound button on the host. Hosting a networked game still requires the game's usual room configuration. No rendering service or API key is needed by either film.

## Opening

The camera travels two circuits around one strip in 40 seconds. The second half-twist brings the pieces upright and closes the loop. Four demonstration pieces travel independently of the lobby roster. In the game, the 1080p60 stream can fall back to 1080p30 on slow devices. A poster covers startup. The video stays muted for autoplay. An optional separate track follows the picture, pauses during buffering and stops when the host leaves the lobby. A blocked audio request can retry on a click.

The editable Blender geometry lives in `sculpt.py`. It writes the fluted pawn and dunes to `build/Miniatures.blend` and exports triangles to the CPU renderer. Edit the realm models in `src/scenes.h` and `src/below.h`, camera in `src/camera.h`, timing in `src/ribbon.h`, atmosphere in `src/lens.h` and board and token details in `src/track.h` and `src/filigree.h`. Keep the host caption boundaries in `js/lobby-film.js` in sync.

| Time in seconds | Picture |
| --- | --- |
| 0–4 | Establish the strip |
| 4–16 | First four realms, three seconds each |
| 16–22 | Invert through the Twist |
| 22–34 | Remaining four realms |
| 34–40 | Return through the Twist and recover the opening view |

## Rebuild the opening only when the art changes

Use 64-bit little-endian Linux, Blender 4.3, a C++17 compiler with OpenMP, Bash and FFmpeg with libx264. Plan for several GB of free disk space. Run from the repository root.

```sh
bash cinema/atelier/run.sh
bash cinema/atelier/package.sh
node cinema/check-stream.mjs
node cinema/test.mjs
node cinema/test-finale.mjs
node cinema/test-score.mjs
```

The first command creates the geometry, checks camera continuity and produces 2,400 UHD frames in three cuts. Use `THREADS=3` on a smaller computer. For a quick review of seconds 10–22, use `bash cinema/atelier/run.sh rebuild sample`. Run the full commands before shipping.

The second command builds `cinema/atelier/build/Mobius-Opening-4K.mp4` with sound and creates the two static playback versions under `cinema/media/v4/`. Each playlist has twenty independent two-second segments. Commit the updated playback directory with its poster, artwork source and any music changes on the same branch. Leave the large intermediate and master files in the ignored build directory. The older `cinema/pack.sh` builds the previous version.

## Closing

The host paints a 30-second recap from final game state in `js/finale.js`. The champion and margin follow the actual standings. Steps, deed owners, building levels, the wealth chart, house colors and sigils come from the table. The camera route is illustrative. The estate grows one tower per held stop. The crown and fireworks play over the winning sigil. The recap does not record video or transmit personal data. A rematch can begin at any moment.

The included original stereo mixes are `music/tour.m4a` (40 seconds, with sound effects) and `music/winner.m4a` (30 seconds). Keep these durations when replacing either track. The same music is reused across games. Only the host needs to play it.

## Review before a release

Check the QR from the couch, turn host sound on and off, switch to Settings and back, and watch the loop past 40 seconds. Start mid-film and check the music stops. Finish a game with rivals and check the result, traveler, estate, crown, chart, replay and rematch. Try reduced motion or Calm mode and verify the standings remain available. Test on the intended TV or laptop before merging.
