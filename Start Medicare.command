#!/bin/bash
# Double-click this file to start Medicare (no Claude Code needed).
# Close the Terminal window (or press Ctrl+C) to stop it.

cd "$(dirname "$0")" || exit 1
clear
echo "=========================================="
echo "   MEDICARE  -  starting..."
echo "=========================================="

# 1) The AI (Qwen) runs through Ollama - start it if it is not already running
if ! curl -s -m 2 http://localhost:11434 >/dev/null 2>&1; then
  echo "Starting Ollama (the AI)..."
  (ollama serve >/dev/null 2>&1 &)
  sleep 3
fi

# 2) Keep this Mac awake while Medicare runs, so iPads and phones can still reach it
caffeinate -d -i -w $$ &

# 3) Open the app in the browser a few seconds from now
(sleep 8; open "http://localhost:3001") &

echo ""
echo "Building and starting the app. The address for iPad / phone is printed below"
echo "(look for: 'Other devices on this network')."
echo ""

# 4) Build the latest version and run it
npm run share
