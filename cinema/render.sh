#!/usr/bin/env bash
# Build in this directory. Requires g++, OpenMP and FFmpeg with libx264.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p media
work=$(mktemp -d ./media/.film.XXXXXX)
trap 'rm -rf "$work"' EXIT
g++ -std=c++17 -O2 -fopenmp check-geometry.cpp -o "$work/geometry"
"$work/geometry"
g++ -std=c++17 -march=native -O3 -ffast-math -fopenmp src/journey.cpp -o "$work/tour"
"$work/tour" 1920 2 60 0 2400 "${THREADS:-6}" | ffmpeg -nostdin -y -loglevel error -filter_threads 2 -f rawvideo -pixel_format rgb24 -video_size 1920x1080 -framerate 60 -i - -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -an -c:v libx264 -threads 5 -crf 17 -preset fast -maxrate 13M -bufsize 16M -colorspace bt709 -color_trc bt709 -color_primaries bt709 -movflags +faststart -g 120 -keyint_min 120 -sc_threshold 0 "$work/journey.mp4"
ffmpeg -nostdin -y -loglevel error -ss 0 -i "$work/journey.mp4" -frames:v 1 -q:v 3 "$work/still.jpg"
ffmpeg -nostdin -y -loglevel error -i "$work/journey.mp4" -vf fps=30 -c:v libx264 -threads 7 -preset fast -crf 20 -maxrate 7M -bufsize 8M -movflags +faststart -g 60 -keyint_min 60 -sc_threshold 0 -an "$work/journey30.mp4"

for film in journey journey30; do
  frames=2400
  if [ "$film" = journey30 ]; then frames=1200; fi
  test "$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,nb_frames,duration -of csv=p=0 "$work/$film.mp4")" = "1920,1080,40.000000,$frames"
done
mv "$work/journey.mp4" "$work/journey30.mp4" "$work/still.jpg" media/
bash pack.sh
