#!/bin/sh
# pulihkan_penuh.sh - pulihkan kode main + data state-lengkap.
# Pakai: pulihkan_penuh.sh TARGET [DIR_MAIN] [DIR_STATE]
set -e
TARGET="$1"
STATE_DIR="${3:-$(cd "$(dirname "$0")" && pwd)}"
MAIN_DIR="$2"
if [ -z "$MAIN_DIR" ]; then
  if [ -d "$STATE_DIR/pipeline" ]; then MAIN_DIR="$STATE_DIR";
  elif [ -d "$STATE_DIR/main/pipeline" ]; then MAIN_DIR="$STATE_DIR/main"; fi
fi
PIPE="$TARGET/garmin_base_graph"
SPC="$TARGET/ts-spaces/gayuh-biolab-graph"
mkdir -p "$PIPE/docs/laporan_contoh" "$PIPE/vault" "$SPC"
if [ -n "$MAIN_DIR" ] && [ -d "$MAIN_DIR/pipeline" ]; then
  cp -a "$MAIN_DIR/pipeline/." "$PIPE/"
  cp -a "$MAIN_DIR/space/." "$SPC/"
fi
cp "$STATE_DIR/history.db" "$STATE_DIR/series.db" "$PIPE/"
cp "$STATE_DIR/app.db" "$SPC/app.db"
cp "$STATE_DIR/config.json" "$STATE_DIR/snapshot.json" "$PIPE/"
cp "$STATE_DIR/tanda_terima_muat.json" "$PIPE/"
cp "$STATE_DIR/laporan/"* "$PIPE/docs/laporan_contoh/"
cp "$STATE_DIR/.vault_key" "$PIPE/.vault_key"
cp -a "$STATE_DIR/vault_terbaru/"* "$PIPE/vault/" 2>/dev/null || true
if [ -f "$STATE_DIR/raw_archive.tar.gz" ]; then
  tar -xzf "$STATE_DIR/raw_archive.tar.gz" -C "$PIPE"
else
  cat "$STATE_DIR/raw_archive.tar.gz.part"* > /tmp/raw_gabungan.tar.gz
  tar -xzf /tmp/raw_gabungan.tar.gz -C "$PIPE"
fi
echo "Pulih selesai ke: $TARGET"
