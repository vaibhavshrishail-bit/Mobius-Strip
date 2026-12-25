#!/usr/bin/env bash
# Requires all three cuts from run.sh and the two scored M4A files.
set -euo pipefail
cd "$(dirname "$0")"
media=${MEDIA:-../media}/v4
mkdir -p "$media"
printf "file 'start.mp4'\nfile 'sample.mp4'\nfile 'return.mp4'\n" > build/cuts.txt
ffmpeg -nostdin -loglevel error -y -f concat -safe 0 -i build/cuts.txt -i music/tour.m4a -map 0:v -map 1:a -c copy -movflags +faststart build/Mobius-Opening-4K.mp4
test "$(ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 build/Mobius-Opening-4K.mp4)" = 2400
echo "Master ready"
for rate in 60 30; do
  input=build/journey$rate.mp4
  if [[ $rate = 60 ]]; then
    source=build/Mobius-Opening-4K.mp4
    video="scale=1920:1080:flags=lanczos,format=yuv420p"
    crf=16; peak=14M; buf=15M
  else
    source=build/journey60.mp4
    video=fps=30
    crf=19; peak=7M; buf=8M
  fi
  ffmpeg -nostdin -loglevel error -xerror -y -threads 5 -filter_threads 3 -i "$source" -vf "$video" -an -c:v libx264 -g "$((2*rate))" -keyint_min "$((2*rate))" -sc_threshold 0 -threads 6 -preset veryfast -crf "$crf" -maxrate "$peak" -bufsize "$buf" -movflags +faststart "$input"
  dest="$media/$rate"
  mkdir -p "$dest"
  ffmpeg -nostdin -loglevel error -y -i "$input" -map 0:v:0 -c:v copy -an \
    -f hls -hls_time 2 -hls_playlist_type vod -hls_flags independent_segments \
    -hls_segment_type fmp4 -hls_fmp4_init_filename init.mp4 \
    -hls_segment_filename "$dest/%02d.m4s" "$dest/index.m3u8"
  test "$(grep -c '^#EXTINF:2.000000,' "$dest/index.m3u8")" = 20
  ffmpeg -nostdin -xerror -loglevel error -i "$dest/index.m3u8" -map 0:v -c copy -f null -
done
ffmpeg -nostdin -loglevel error -y -i build/journey60.mp4 -frames:v 1 -q:v 2 "$media/still.jpg"
