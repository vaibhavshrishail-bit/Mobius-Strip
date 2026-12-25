#!/usr/bin/env bash
# Package the two encodes for static hosting. Two seconds per closed GOP.
set -euo pipefail
cd "$(dirname "$0")/media"
for rate in 60 30; do
  input=journey.mp4
  if [ "$rate" = 30 ]; then input=journey30.mp4; fi
  dest="v3/$rate"
  mkdir -p "$dest"
  ffmpeg -nostdin -loglevel error -y -i "$input" -map 0:v:0 -c:v copy -an \
    -f hls -hls_time 2 -hls_playlist_type vod -hls_flags independent_segments \
    -hls_segment_type fmp4 -hls_fmp4_init_filename init.mp4 \
    -hls_segment_filename "$dest/%02d.m4s" "$dest/index.m3u8"
  test "$(grep -c '^#EXTINF:2.000000,' "$dest/index.m3u8")" = 20
  ffmpeg -nostdin -xerror -loglevel error -i "$dest/index.m3u8" -map 0:v -c copy -f null -
done
