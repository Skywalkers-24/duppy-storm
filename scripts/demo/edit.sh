#!/bin/sh
# Builds the edited demo (demo-video/duppy-storm-demo.mp4) from the raw clips in demo-video/raw.
# The raw clips are only read, never changed. Runs in the duppy-storm:demo image (make demo-edit).
set -e
R=/app/demo-video/raw
OUT=/app/demo-video
W=/tmp/edit
rm -rf "$W"; mkdir -p "$W"; : > "$W/list.txt"
FONT=$(fc-match -f '%{file}' 'DejaVu Sans:bold')
n=0
enc="-c:v libx264 -preset veryfast -crf 18 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k -ac 2 -ar 48000"

# seg CLIP START END SPEED CAPTION
seg() {
  n=$((n + 1)); f=$(printf '%s/%02d.mp4' "$W" "$n")
  case $4 in 1) af=anull ;; 1.5) af=atempo=1.5 ;; 2) af=atempo=2 ;; 3) af=atempo=1.5,atempo=2 ;; esac
  vf="setpts=PTS/$4,fps=30,scale=1920:1080"
  [ -n "$5" ] && vf="$vf,drawtext=fontfile=$FONT:text='$5':x=48:y=h-118:fontsize=44:fontcolor=white:box=1:boxcolor=black@0.62:boxborderw=20:enable='lt(t,4.5)'"
  [ "$4" != 1 ] && vf="$vf,drawtext=fontfile=$FONT:text='>> $4x':x=w-tw-40:y=40:fontsize=38:fontcolor=white:box=1:boxcolor=black@0.5:boxborderw=12"
  ffmpeg -v error -y -ss "$2" -to "$3" -i "$R/$1.mkv" -vf "$vf" -af "$af" $enc "$f"
  echo "file '$f'" >> "$W/list.txt"
}
# card SECONDS LINE1 LINE2
card() {
  n=$((n + 1)); f=$(printf '%s/%02d.mp4' "$W" "$n")
  ffmpeg -v error -y -loop 1 -t "$1" -i /app/docs/media/banner.jpg -f lavfi -t "$1" -i anullsrc=r=48000:cl=stereo \
    -vf "scale=1920:-2,pad=1920:1080:0:(oh-ih)/2-120:color=0x060c0e,drawtext=fontfile=$FONT:text='$2':x=(w-tw)/2:y=820:fontsize=46:fontcolor=0xf4ecd9,drawtext=fontfile=$FONT:text='$3':x=(w-tw)/2:y=900:fontsize=34:fontcolor=0xbfe6d8,fade=in:0:12,fade=out:st=$(($1 - 1)):d=1" \
    -shortest $enc "$f"
  echo "file '$f'" >> "$W/list.txt"
}

card 4 'Every hurricane season we say we will prepare next week.' 'Duppy Storm makes you live the storm night first.'
seg 01-intro-start 0.7 13.5 1 'Haunted intro, all sound synthesised in the browser'
seg 01-intro-start 13.5 37.6 1.5 'Pick your town, a real NOAA storm and your household'
seg 02-long-night 0 43.3 1 'The Long Night - each ghost needs one kit item, drag it in its path'
seg 02-long-night 43.3 50 1 'Landfall - the power is out, your flashlight is all you see'
seg 02-long-night 50 999 2 ''
seg 03-results-plan 0 999 1 'What the storm found missing, then your real household plan'
seg 04-grab 0 9 3 ''
seg 04-grab 9 25 1 'Grab and Go - must-haves first, the bag is always too small'
seg 04-grab 25 44 3 ''
seg 04-grab 44 999 1 ''
seg 05-flood 0 11.3 3 ''
seg 05-flood 11.3 999 1 'Flood Run - never walk into flood water'
card 7 'Play it free - skywalkers-24.github.io/duppy-storm' 'Built with Kiro for Kiroween 2026 - offline, 4 languages, Gentle mode'

ffmpeg -v error -y -f concat -safe 0 -i "$W/list.txt" -c copy "$W/joined.mp4"
ffmpeg -v error -y -i "$W/joined.mp4" -c:v copy -af loudnorm=I=-16:TP=-1.5:LRA=11 -c:a aac -b:a 192k -ar 48000 -movflags +faststart "$OUT/duppy-storm-demo.mp4"
ffprobe -v error -show_entries format=duration -of default=nw=1 "$OUT/duppy-storm-demo.mp4"
