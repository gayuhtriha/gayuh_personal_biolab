#!/usr/bin/env python3
"""Raw API response store (Step 0.3).

The connector helper (garmin.py) appends one JSON line per data-endpoint
response to GARMIN_HOME/raw/index.jsonl and stores successful bodies
content-addressed under GARMIN_HOME/raw/files/<sha256>.json — but only
when the GARMIN_RAW_DIR environment variable points at that folder (the
pipeline scripts set it; ad-hoc helper calls do not record anything).

This module ingests the JSONL index into the raw_responses table of
history.db (history.db stays the single source of truth, D1) and writes
"tidak ada data" markers for dates that were fetched but returned no
daily summary, so coverage test S02 can account for every date.
"""
import hashlib
import json
from pathlib import Path

from history_store import GARMIN_HOME, ensure_pipeline_tables, insert_raw_entries

RAW_DIR = GARMIN_HOME / "raw"
INDEX_PATH = RAW_DIR / "index.jsonl"
EMPTY_SHA256 = hashlib.sha256(b"").hexdigest()


def ingest(conn):
    """Insert new index.jsonl lines into raw_responses. Returns count."""
    ensure_pipeline_tables(conn)
    if not INDEX_PATH.exists():
        return 0
    row = conn.execute(
        "SELECT value FROM meta WHERE key = 'raw_index_lines'"
    ).fetchone()
    done = int(row[0]) if row else 0
    lines = INDEX_PATH.read_text(encoding="utf-8").splitlines()
    new = []
    for line in lines[done:]:
        line = line.strip()
        if not line:
            continue
        try:
            new.append(json.loads(line))
        except json.JSONDecodeError:
            continue
    if new:
        insert_raw_entries(conn, new)
    conn.execute(
        "INSERT OR REPLACE INTO meta (key, value) VALUES ('raw_index_lines', ?)",
        (str(len(lines)),),
    )
    conn.commit()
    return len(new)


def mark_no_data(conn, dates, fetched_at):
    """Record an explicit 'tidak ada data' raw marker for each date that
    has neither a daily row nor an existing marker. Returns count."""
    ensure_pipeline_tables(conn)
    n = 0
    for d in dates:
        has_row = conn.execute(
            "SELECT 1 FROM daily WHERE date = ?", (d,)
        ).fetchone()
        has_marker = conn.execute(
            "SELECT 1 FROM raw_responses WHERE note = 'tidak ada data' "
            "AND data_start = ? AND data_end = ?",
            (d, d),
        ).fetchone()
        if has_row or has_marker:
            continue
        insert_raw_entries(conn, [{
            "endpoint": "/usersummary-service/v2/dailysummaries",
            "params": {},
            "data_start": d,
            "data_end": d,
            "fetched_at": fetched_at,
            "http_status": 200,
            "size_bytes": 0,
            "sha256": EMPTY_SHA256,
            "file": None,
            "note": "tidak ada data",
        }])
        n += 1
    return n
