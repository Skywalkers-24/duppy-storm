#!/bin/sh
# Devpost gallery images (1500x1000, 3:2) from the raw clips, with a title bar. Raw clips are only read.
set -e
R=/app/demo-video/raw
O=/app/demo-video/devpost
mkdir -p "$O" /tmp/st
FONT=$(fc-match -f '%{file}' 'DejaVu Sans:bold')
FONT2=$(fc-match -f '%{file}' 'DejaVu Sans')
n=0
# still CLIP SECONDS NAME TITLE SUBTITLE
still() {
  n=$((n + 1))
  printf '%s' "$4" > /tmp/st/t$n; printf '%s' "$5" > /tmp/st/s$n
  ffmpeg -v error -y -ss "$2" -i "$R/$1.mkv" -frames:v 1 -vf "scale=1500:844,pad=1500:1000:0:156:color=0x0b1416,drawtext=fontfile=$FONT:textfile=/tmp/st/t$n:x=40:y=26:fontsize=52:fontcolor=0xf4ecd9,drawtext=fontfile=$FONT2:textfile=/tmp/st/s$n:x=42:y=96:fontsize=30:fontcolor=0xbfe6d8" -q:v 2 "$O/$(printf '%02d' $n)-$3.jpg"
}
still 01-intro-start 6 intro 'The haunted intro' 'In Caribbean folklore a duppy is a ghost. This one is a hurricane.'
still 01-intro-start 16 start 'Pick your town and a real storm' 'Five NOAA hurricanes, moved to where you live'
still 01-intro-start 30 household 'Who lives with you?' 'One screen sets the amounts in your plan'
still 02-long-night 14 long-night 'The Long Night' 'Each ghost needs one kit item. Drag it into its path.'
still 02-long-night 40 terror 'Dread rises with the storm' 'Rain, lightning, cracks and a heartbeat, all pointing at what is missing'
still 02-long-night 46 landfall 'Landfall' 'The power is out. Your flashlight is all you see.'
still 03-results-plan 2 results 'What the storm found' 'Storm score, dread curve and the items you missed'
still 03-results-plan 12 plan 'Your real plan' 'Kit amounts, a 72-hour timeline and a family emergency card'
still 04-grab 20 grab-and-go 'Grab and Go' 'Must-haves first. The bag is always too small.'
still 05-flood 16 flood-run 'Flood Run' 'Lead your family to the shelter on dry roads'
ffmpeg -v error -y -pattern_type glob -i "$O/*.jpg" -vf "scale=500:-1,tile=5x2" -frames:v 1 /tmp/sheet.jpg
cp /tmp/sheet.jpg /app/demo-video/.sheet.jpg
for f in "$R"/0[1-5]*.mkv; do printf '%s ' "$(basename "$f")"; ffprobe -v error -show_entries format=duration -of csv=p=0 "$f"; done
