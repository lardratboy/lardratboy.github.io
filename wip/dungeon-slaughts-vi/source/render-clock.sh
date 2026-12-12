#!/bin/sh
# From the game folder, render the practice rewind with a close-up on the center.
set -eu
if [ "${1:-}" != "--encode-only" ]; then
 node source/test.cjs --clock-demo --clock-film
 "${BLENDER:-blender}" -b -t 7 --python-exit-code 1 -P source/flight.py -- clock
fi
python3 source/chimes.py
ffmpeg -hide_banner -loglevel error -y -framerate 24 -i /tmp/vi-clock/%04d.png -i /tmp/vi-chimes.wav \
 -filter_complex "[0:v]format=gbrp,split=2[clear][light];[light]lutrgb=r='max(0,val-176)*2':g='max(0,val-176)*2':b='max(0,val-176)*2',format=gbrp,gblur=sigma=9[haze];[clear][haze]blend=all_mode=screen:all_opacity=.32,format=gbrp,format=yuv420p[v]" \
 -map '[v]' -map 1:a -t 6 -c:v libx264 -crf 16 -preset fast -threads 5 -c:a aac -b:a 192k -movflags +faststart /tmp/Clockwork-Cathedral.mp4
