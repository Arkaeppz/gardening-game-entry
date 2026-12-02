#!/usr/bin/env bash
# Capture Bloomkeeper's 4 staged shots at 1280x720 with the headless shell, then convert
# to JPEG quality 84 (each must stay <= 256 KiB). Usage: ./capture.sh [port]
set -e
cd "$(dirname "$0")"
PORT="${1:-8123}"
CHROME="$HOME/.cache/puppeteer/chrome-headless-shell/linux-157.0.8103.78/chrome-headless-shell-linux64/chrome-headless-shell"
mkdir -p screenshots /tmp/bloom-shots
python3 -m http.server "$PORT" --directory game >/tmp/bloom-shots/server.log 2>&1 &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null || true' EXIT
sleep 1
for spec in "1-cover.jpg|cover" "2-pests.jpg|pests" "3-craft.jpg|craft" "4-festival.jpg|festival"; do
  name="${spec%%|*}"
  shot="${spec##*|}"
  "$CHROME" --headless --disable-gpu --no-sandbox --hide-scrollbars \
    --window-size=1280,720 --virtual-time-budget=12000 \
    --screenshot="/tmp/bloom-shots/${shot}.png" \
    "http://127.0.0.1:${PORT}/index.html?shot=${shot}&seed=7" 2>/tmp/bloom-shots/chrome-${shot}.log
  python3 - "$shot" "$name" <<'EOF'
import sys
from PIL import Image
shot, name = sys.argv[1], sys.argv[2]
im = Image.open(f"/tmp/bloom-shots/{shot}.png").convert("RGB")
assert im.size == (1280, 720), f"{shot}: {im.size}"
im.save(f"screenshots/{name}", "JPEG", quality=84)
import os
print(f"{name}: {os.path.getsize(f'screenshots/{name}')} bytes")
EOF
done
echo "capture done"
