#!/bin/sh
# Runs inside the duppy-storm:demo image (make demo-record). Builds the app, serves it, starts a virtual
# Full HD screen (Xvfb) and a virtual sound card (PulseAudio), then records the demo flows with ffmpeg.
set -e
cd /app
npm run build > /tmp/build.log 2>&1
npx vite preview --host 127.0.0.1 --port 4173 --strictPort > /tmp/preview.log 2>&1 &
Xvfb :99 -screen 0 1921x1081x24 -nolisten tcp > /tmp/xvfb.log 2>&1 &
export DISPLAY=:99
pulseaudio -D --exit-idle-time=-1 -n \
  --load="module-null-sink sink_name=rec sink_properties=device.description=rec" \
  --load="module-native-protocol-unix socket=/tmp/pulse.sock auth-anonymous=1" > /tmp/pulse.log 2>&1 || true
export PULSE_SERVER=unix:/tmp/pulse.sock
sleep 1
pactl set-default-sink rec
node scripts/demo/record.mjs "$@"
