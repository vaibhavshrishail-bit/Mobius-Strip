#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build
if [[ "${1:-}" != fast ]]; then
 blender -b -t 3 -P sculpt.py
 g++ -std=c++17 -O2 -fopenmp check-geometry.cpp -o build/test
 build/test
 g++ -std=c++17 -O3 -ffast-math -march=native -fopenmp src/journey.cpp -o build/tour
fi
for piece in sample start return;do
 case $piece in
 sample) start=600; n=720 ;;
 start) start=0; n=600 ;;
 return) start=1320; n=1080 ;;
 esac
 if [[ "${2:-}" != '' && "${2:-}" != "$piece" ]]; then continue; fi
 build/tour 3840 1 60 "$start" "$n" "${THREADS:-6}" | ffmpeg -v error -y -filter_threads 3 -f rawvideo -pixel_format rgb24 -video_size 3840x2160 -framerate 60 -i - -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -an -c:v libx264 -threads 6 -crf 15 -preset veryfast -maxrate 66M -bufsize 75M -colorspace bt709 -color_trc bt709 -color_primaries bt709 -movflags +faststart -g 120 -keyint_min 120 -sc_threshold 0 "build/$piece.mp4"
done
