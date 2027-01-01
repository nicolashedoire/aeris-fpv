#!/bin/zsh
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node > /dev/null; then
  echo 'AERIS requiert Node.js 22 ou plus récent.'
  exit 1
fi
export PORT=4287
if ! curl --noproxy '*' -sf --max-time 1 "http://127.0.0.1:$PORT/" | grep -q '<title>Aeris FPV'; then
  node server/index.mjs &
  server=$!
  trap 'kill "$server" 2>/dev/null' EXIT
  for i in {1..50}; do
    kill -0 "$server" 2>/dev/null || exit 1
    if curl --noproxy '*' -sf --max-time 1 "http://127.0.0.1:$PORT/" | grep -q '<title>Aeris FPV'; then break; fi
    sleep 0.1
  done
fi
open "http://127.0.0.1:$PORT/"
if [[ -n "$server" ]]; then wait "$server"; fi
