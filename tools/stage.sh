#!/bin/sh
# Copy exactly what the page needs into a clean folder: tools/stage.sh /tmp/pub
cd "$(dirname "$0")/.." && rm -rf "$1" && mkdir -p "$1" && cp -r index.html css fonts js vendor "$1"/ && find "$1" -type f | wc -l && du -sh "$1" | cut -f1
