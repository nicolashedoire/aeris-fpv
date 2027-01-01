#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p .local
cc -std=c11 -O2 -Wall -Wextra tests/telemetry.c -o .local/test-osd
.local/test-osd
if ! command -v pkg-config >/dev/null || ! pkg-config --exists libusb-1.0; then
  echo 'libusb et pkg-config sont nécessaires pour la réception USB.' >&2
  exit 1
fi
cc -std=c11 -O2 -Wall -Wextra native/listen.c $(pkg-config --cflags --libs libusb-1.0) -o .local/receive
