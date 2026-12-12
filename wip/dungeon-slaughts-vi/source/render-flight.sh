#!/bin/sh
# Run from the VI folder. Requires Blender 5.3, Node, Python 3 and FFmpeg.
set -eu
if [ "${1:-}" != "--encode-only" ]; then
 node source/test.cjs --descent-demo --film
 "${BLENDER:-blender}" -b -t 8 --python-exit-code 1 --python source/flight.py -- movie
 python3 source/score.py
fi
ffmpeg -hide_banner -loglevel error -y -framerate 24 -i /tmp/vi-reel/%04d.png -i /tmp/vi-score.wav \
 -filter_complex "[0:v]format=gbrp,split=2[clear][light];[light]lutrgb=r='max(0,val-167)*2':g='max(0,val-167)*2':b='max(0,val-167)*2',format=gbrp,gblur=sigma=10[haze];[clear][haze]blend=all_mode=screen:all_opacity=.44,format=gbrp,format=yuv420p[v]" \
 -map '[v]' -map 1:a -c:v libx264 -crf 17 -preset fast -threads 5 -c:a aac -b:a 192k -movflags +faststart /tmp/Pips-Descent.mp4
