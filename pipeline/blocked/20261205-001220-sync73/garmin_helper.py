#!/usr/bin/env python3
"""Garmin Connect Personal API helper.

Auth flow (official Garmin Personal API):
  1. Exchange the long-lived Personal API Key for a 24h access token:
     POST https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token
     Header: Authorization: ApiKey <key>
     Response is a plain-text JWT (not JSON).
  2. Call data endpoints on the same host with:
     Authorization: Bearer <token>

The Personal API Key itself is never read directly. It is obtained as an
hsurr: surrogate via dynamic_credentials.py and Muse swaps in the real
key only on egress to personal.connectapi.garmin.com.

Step 0.3 additions:
- Error handling: HTTP 401/403/429/5xx produce clear Indonesian messages;
  429/5xx/network errors are retried at most 2 times with growing delays
  (2s, 5s). A 401 on a data call triggers exactly one fresh token exchange
  and one retry before failing.
- Raw capture (opt-in): when the GARMIN_RAW_DIR environment variable is
  set, every DATA endpoint response is recorded there: an index.jsonl line
  with endpoint, params, data date range, fetch time (Asia/Jakarta),
  HTTP status, size and SHA-256 of the body; successful bodies are stored
  content-addressed under files/<sha256>.json (each distinct version kept
  exactly once). Error bodies are hashed and measured but NOT stored.
  The token exchange never passes through api_get and is never recorded.
- GARMIN_API_BASE overrides the API base URL (used by offline error
  simulations in tests; default is the real Garmin host).
"""
import argparse
import base64
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request, read_response_body

BASE = os.environ.get("GARMIN_API_BASE", "https://personal.connectapi.garmin.com").rstrip("/")
_HOST = urllib.parse.urlparse(BASE).hostname or "personal.connectapi.garmin.com"
HOSTS = list({"personal.connectapi.garmin.com", _HOST})
CREDENTIAL = "custom.garmin-personal"
TOKEN_PATH = "/personalapitoken-service/personal-api/personal-api-key/token"
RETRY_DELAYS = (2, 5)  # seconds before retry 1 and retry 2 (max 2 retries)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise RuntimeError("redirect refused, verify the endpoint")


# --- D25 (Step 0.5b): redaksi terpusat untuk semua pesan keluar helper ---
_REDACT_PATTERNS = [
    (re.compile(r"eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}"),
     "[JWT]"),
    (re.compile(r"ApiKey\s+\S+"), "ApiKey [REDACTED]"),
    (re.compile(r"Bearer\s+[A-Za-z0-9._-]+"), "Bearer [REDACTED]"),
    (re.compile(r"hsurr:\S+"), "[SURROGATE]"),
]


def redact(text, extra_secrets=()):
    """Samarkan pola kredensial + nilai literal yang diberikan (di memori
    saja) dari sebuah teks. Dipakai semua pesan error helper, termasuk
    teks yang berasal dari server Garmin."""
    out = str(text)
    for value in extra_secrets:
        if value and len(value) >= 8:
            out = out.replace(value, "[REDACTED]")
    for pat, repl in _REDACT_PATTERNS:
        out = pat.sub(repl, out)
    return out


def cmd_canary_check():
    """D25 canary: bandingkan NILAI ASLI token (di memori, tidak pernah
    dicetak) dan surrogate key terhadap semua keluaran pipeline di
    GARMIN_HOME: snapshot.json, sync_status.json, data mentah (indeks +
    berkas), dan teks error sync_log. Keluaran hanya status + hitungan.

    Catatan arsitektur: key API yang sebenarnya tidak pernah masuk ke
    proses ini (mekanisme surrogate Muse) — yang bisa dibandingkan
    nilainya adalah token akses 24 jam (rahasia hidup) dan string
    surrogate. Bentuk key asing tetap dijaga pemindaian pola K01."""
    home = Path(os.environ.get("GARMIN_HOME")
                or Path(__file__).resolve().parent)
    token = get_token()
    surrogate = ""
    try:
        from dynamic_credentials import dynamic_credential_entry
        surrogate = dynamic_credential_entry(
            CREDENTIAL, "access_token").get("surrogate", "") or ""
    except Exception:
        surrogate = ""
    texts = {}
    for name in ("snapshot.json", "sync_status.json"):
        p = home / name
        if p.exists():
            texts[name] = p.read_text(encoding="utf-8", errors="replace")
    raw_dir = home / "raw"
    if raw_dir.exists():
        idx = raw_dir / "index.jsonl"
        if idx.exists():
            texts["raw/index.jsonl"] = idx.read_text(
                encoding="utf-8", errors="replace")
        files_dir = raw_dir / "files"
        if files_dir.exists():
            for f in sorted(files_dir.iterdir()):
                if f.is_file():
                    texts[f"raw/files/{f.name}"] = f.read_text(
                        encoding="utf-8", errors="replace")
    db_path = home / "history.db"
    if db_path.exists():
        import sqlite3
        try:
            conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
            try:
                rows = conn.execute(
                    "SELECT error FROM sync_log WHERE error IS NOT NULL"
                ).fetchall()
                texts["sync_log.error"] = "\n".join(r[0] or "" for r in rows)
            finally:
                conn.close()
        except Exception:
            pass
    temuan = {}
    for kind, value in (("token", token), ("surrogate", surrogate)):
        n = 0
        if value and len(value) >= 20:
            n = sum(t.count(value) for t in texts.values())
        temuan[kind] = n
    status = "PASS" if all(v == 0 for v in temuan.values()) else "FAIL"
    print(json.dumps({
        "status": status,
        "temuanToken": temuan["token"],
        "temuanSurrogate": temuan["surrogate"],
        "sumberDiperiksa": len(texts),
    }))
    return 0 if status == "PASS" else 1


def _open(request, timeout=30):
    opener = urllib.request.build_opener(NoRedirect())
    return opener.open(request, timeout=timeout)


def _pesan_http(code, konteks):
    """Clear Indonesian message per HTTP status class."""
    if code == 401:
        return (f"HTTP 401 — Kunci API Garmin ditolak server saat {konteks}. "
                "Periksa apakah key masih aktif dan belum kedaluwarsa di Garmin Connect; "
                "bila perlu, hapus key lama dan buat key baru.")
    if code == 403:
        return (f"HTTP 403 — Akses ditolak server Garmin saat {konteks}. "
                "Key tidak memiliki izin untuk permintaan ini atau akun sedang dibatasi.")
    if code == 429:
        return (f"HTTP 429 — Terlalu banyak permintaan ke Garmin (rate limit) saat {konteks}. "
                "Sudah dicoba ulang 2 kali; tunggu beberapa menit lalu coba lagi.")
    if 500 <= code <= 599:
        return (f"HTTP {code} — Server Garmin sedang bermasalah saat {konteks}. "
                "Ini gangguan di sisi Garmin, bukan kesalahan data atau key Anda.")
    return f"HTTP {code} — Permintaan ke Garmin gagal saat {konteks}."


def get_token():
    # The stored credential is the full Authorization header value Garmin
    # expects, namely "ApiKey <personal-api-key>". Muse's custom_header
    # placement swaps the whole header value, so the surrogate must be the
    # entire header value, with no prefix added in code. See CONNECTOR.md.
    # A fresh token is requested on every invocation (tokens live 24h and
    # there are no refresh tokens in the Personal API).
    last_err = None
    for attempt in range(len(RETRY_DELAYS) + 1):
        req = urllib.request.Request(BASE + TOKEN_PATH, method="POST")
        add_surrogate_to_request(req, CREDENTIAL, allowed_hosts=HOSTS)
        req.add_header("Accept", "text/plain, application/json")
        try:
            with _open(req) as resp:
                body = read_response_body(resp).decode("utf-8", errors="replace").strip()
            break
        except urllib.error.HTTPError as e:
            e.read()
            if e.code in (429,) or 500 <= e.code <= 599:
                last_err = RuntimeError(_pesan_http(e.code, "meminta token akses"))
                if attempt < len(RETRY_DELAYS):
                    time.sleep(RETRY_DELAYS[attempt])
                    continue
                raise last_err from e
            raise RuntimeError(_pesan_http(e.code, "meminta token akses")) from e
        except urllib.error.URLError as e:
            last_err = RuntimeError(
                f"Koneksi ke Garmin gagal saat meminta token akses ({e.reason}). "
                "Periksa koneksi internet lalu coba lagi.")
            if attempt < len(RETRY_DELAYS):
                time.sleep(RETRY_DELAYS[attempt])
                continue
            raise last_err from e
    # Response may be plain JWT or JSON wrapping it.
    token = body
    if body.startswith("{"):
        try:
            data = json.loads(body)
            token = (
                data.get("access_token")
                or data.get("token")
                or data.get("value")
                or body
            )
        except json.JSONDecodeError:
            token = body
    token = str(token).strip().strip('"')
    if not token or len(token) < 20:
        raise RuntimeError(f"token exchange returned unexpected body (len={len(token)})")
    return token


def jwt_info(token):
    info = {"length": len(token), "is_jwt": token.count(".") == 2}
    if info["is_jwt"]:
        try:
            payload_b64 = token.split(".")[1]
            payload_b64 += "=" * (-len(payload_b64) % 4)
            payload = json.loads(base64.urlsafe_b64decode(payload_b64))
            # Keep only non-sensitive claims useful for debugging.
            for k in ("exp", "iat", "iss"):
                if k in payload:
                    info[k] = payload[k]
            if "sub" in payload:
                info["sub"] = "present"
        except Exception:
            pass
    return info


def _data_range(path, params):
    """Best-effort (data_start, data_end) for a call, for the raw index."""
    params = params or {}
    if params.get("startDate") or params.get("endDate"):
        return params.get("startDate"), params.get("endDate")
    single = params.get("calendarDate") or params.get("date")
    if single:
        return single, single
    parts = [p for p in path.split("/") if p]
    # /hrv-service/hrv/daily/{start}/{end} and /usersummary-service/stats/steps/daily/{start}/{end}
    if len(parts) >= 2 and parts[-2] != "daily" and "-" in parts[-1] and "-" in parts[-2]:
        return parts[-2], parts[-1]
    if parts and "-" in parts[-1] and len(parts[-1]) == 10:
        return parts[-1], parts[-1]
    return None, None


def _record_raw(path, params, status, body):
    """Append one raw-capture record when GARMIN_RAW_DIR is set.

    Only data endpoints reach this function; the token exchange is never
    recorded. Successful bodies are stored content-addressed; error
    bodies are measured and hashed but discarded.
    """
    raw_dir = os.environ.get("GARMIN_RAW_DIR")
    if not raw_dir or path == TOKEN_PATH:
        return
    try:
        body = body or b""
        digest = hashlib.sha256(body).hexdigest()
        rel_file = None
        if 200 <= status <= 299 and body:
            files_dir = os.path.join(raw_dir, "files")
            os.makedirs(files_dir, exist_ok=True)
            fname = digest + ".json"
            fpath = os.path.join(files_dir, fname)
            if not os.path.exists(fpath):
                with open(fpath, "wb") as f:
                    f.write(body)
            rel_file = "files/" + fname
        dstart, dend = _data_range(path, params)
        rec = {
            "endpoint": path,
            "params": params or {},
            "data_start": dstart,
            "data_end": dend,
            "fetched_at": datetime.now(ZoneInfo("Asia/Jakarta")).isoformat(),
            "http_status": status,
            "size_bytes": len(body),
            "sha256": digest,
            "file": rel_file,
        }
        os.makedirs(raw_dir, exist_ok=True)
        with open(os.path.join(raw_dir, "index.jsonl"), "a", encoding="utf-8") as f:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    except Exception:
        # Raw capture must never break the actual data call.
        pass


def api_get(token, path, params=None):
    url = BASE + path
    if params:
        url += "?" + urllib.parse.urlencode(params)
    refreshed = False
    retries = 0
    while True:
        req = urllib.request.Request(url, method="GET")
        req.add_header("Authorization", f"Bearer {token}")
        req.add_header("Accept", "application/json")
        try:
            with _open(req) as resp:
                body = read_response_body(resp)
                status = resp.status
                ctype = resp.headers.get("Content-Type", "")
            _record_raw(path, params, status, body)
            if "json" in ctype or body[:1] in (b"{", b"["):
                return json.loads(body.decode("utf-8"))
            return {"content_type": ctype, "text": body.decode("utf-8", errors="replace")[:2000]}
        except urllib.error.HTTPError as e:
            body = e.read()
            _record_raw(path, params, e.code, body)
            if e.code == 401 and not refreshed:
                # Token may have expired mid-session: exchange once, retry once.
                token = get_token()
                refreshed = True
                continue
            if (e.code == 429 or 500 <= e.code <= 599) and retries < len(RETRY_DELAYS):
                time.sleep(RETRY_DELAYS[retries])
                retries += 1
                continue
            raise RuntimeError(_pesan_http(e.code, f"memanggil {path}")) from e
        except urllib.error.URLError as e:
            if retries < len(RETRY_DELAYS):
                time.sleep(RETRY_DELAYS[retries])
                retries += 1
                continue
            raise RuntimeError(
                f"Koneksi ke Garmin gagal saat memanggil {path} ({e.reason}). "
                "Periksa koneksi internet lalu coba lagi.") from e


def main():
    p = argparse.ArgumentParser(description="Garmin Personal API")
    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("token-check", help="Exchange key for token, print only token metadata")
    sub.add_parser("canary-check", help="D25: bandingkan nilai token asli (di memori) dengan semua keluaran; hanya status + hitungan yang dicetak")

    s = sub.add_parser("settings", help="User profile settings")
    s = sub.add_parser("daily-summary", help="Daily summary for a date")
    s.add_argument("--date", default=date.today().isoformat())

    sl = sub.add_parser("sleep", help="Sleep for a date")
    sl.add_argument("--date", default=date.today().isoformat())

    st = sub.add_parser("steps", help="Daily steps for a range (max 28 days)")
    st.add_argument("--start", required=True)
    st.add_argument("--end", required=True)

    hr = sub.add_parser("hrv", help="HRV for a date")
    hr.add_argument("--date", default=date.today().isoformat())

    ac = sub.add_parser("activities", help="Recent activities search")
    ac.add_argument("--limit", type=int, default=5)
    ac.add_argument("--start", type=int, default=0)

    td = sub.add_parser("today", help="Composite for a date: summary, sleep, HRV, heart rate")
    td.add_argument("--date", default=date.today().isoformat())

    raw = sub.add_parser("raw", help="Raw GET path (must start with /)")
    raw.add_argument("path")
    raw.add_argument("--param", action="append", default=[], help="key=value")

    args = p.parse_args()
    try:
        if args.cmd == "canary-check":
            sys.exit(cmd_canary_check())
        token = get_token()

        if args.cmd == "token-check":
            print(json.dumps({"ok": True, "token": jwt_info(token)}, indent=2))
            return

        if args.cmd == "settings":
            out = api_get(token, "/userprofile-service/userprofile/settings")
        elif args.cmd == "daily-summary":
            out = api_get(token, "/usersummary-service/usersummary/daily", {"calendarDate": args.date})
        elif args.cmd == "sleep":
            out = api_get(token, "/sleep-service/sleep/dailySleep", {"date": args.date})
        elif args.cmd == "steps":
            out = api_get(token, f"/usersummary-service/stats/steps/daily/{args.start}/{args.end}")
        elif args.cmd == "hrv":
            out = api_get(token, f"/hrv-service/hrv/{args.date}")
        elif args.cmd == "activities":
            out = api_get(token, "/activitylist-service/activities/search/activities", {"start": args.start, "limit": args.limit})
        elif args.cmd == "today":
            out = {}
            for name, fn in [
                ("daily_summary", lambda: api_get(token, "/usersummary-service/usersummary/daily", {"calendarDate": args.date})),
                ("sleep", lambda: api_get(token, "/sleep-service/sleep/dailySleep", {"date": args.date})),
                ("hrv", lambda: api_get(token, f"/hrv-service/hrv/{args.date}")),
                ("heart_rate", lambda: api_get(token, "/wellness-service/wellness/dailyHeartRate", {"date": args.date})),
            ]:
                try:
                    out[name] = fn()
                except Exception as e:
                    out[name] = {"error": str(e)}
        elif args.cmd == "raw":
            if not args.path.startswith("/"):
                raise SystemExit("path must start with /")
            params = {}
            for kv in args.param:
                if "=" in kv:
                    k, v = kv.split("=", 1)
                    params[k] = v
            out = api_get(token, args.path, params or None)
        else:
            raise SystemExit(f"unknown command {args.cmd}")
    except RuntimeError as e:
        print(f"ERROR: {redact(str(e))}", file=sys.stderr)
        sys.exit(1)

    print(json.dumps(out, indent=2, ensure_ascii=False, default=str))


if __name__ == "__main__":
    main()
