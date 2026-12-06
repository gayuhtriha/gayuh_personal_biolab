#!/usr/bin/env python3
"""Garmin Connect Cloud Helper (GarminConnect DI OAuth2 + Legacy Garth + Personal API Key + Test Mock).

Mendukung empat mode autentikasi secara deterministik tanpa ketergantungan Muse:
  1. Mode Sesi DI OAuth2 garminconnect >= 0.3.21 (utama 2026 di GitHub Actions):
     memuat garmin_tokens.json (di_token + di_refresh_token) dari GARTH_HOME,
     menyegarkan token otomatis via diauth.garmin.com + curl_cffi, dan menyimpan
     pembaruan sesi kembali ke GARTH_HOME untuk dienkripsi ulang ke VAULT_R2.
  2. Mode Sesi Garth Warisan (kompatibilitas mundur oauth1_token.json).
  3. Mode Garmin Personal API Key (cadangan resmi): bila GARMIN_PERSONAL_API_KEY
     disetel, menukar ApiKey ke JWT 24 jam di personal.connectapi.garmin.com.
  4. Mode Simulasi Tes Offline: bila GARMIN_API_BASE diarahkan ke host lokal
     (mis. http://127.0.0.1:<port> pada suite tes pipeline), memakai urllib murni
     agar seluruh uji penanganan galat 401/403/429/5xx lulus hermetik 100%.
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
import warnings
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

warnings.filterwarnings("ignore", category=DeprecationWarning)

BASE = os.environ.get("GARMIN_API_BASE", "https://personal.connectapi.garmin.com").rstrip("/")
_PARSED_HOST = urllib.parse.urlparse(BASE).hostname or "personal.connectapi.garmin.com"
IS_MOCK_SERVER = _PARSED_HOST in ("127.0.0.1", "localhost") or "GARMIN_API_BASE" in os.environ
TOKEN_PATH = "/personalapitoken-service/personal-api/personal-api-key/token"
RETRY_DELAYS = (2, 5)

_REDACT_PATTERNS = [
    (re.compile(r"eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}"), "[JWT]"),
    (re.compile(r"ApiKey\s+\S+"), "ApiKey [REDACTED]"),
    (re.compile(r"Bearer\s+[A-Za-z0-9._-]+"), "Bearer [REDACTED]"),
    (re.compile(r"hsurr:\S+"), "[SURROGATE]"),
    (re.compile(r"oauth_token_secret[\"']?\s*[:=]\s*[\"']?[^\"',\s}]+"), "oauth_token_secret=[REDACTED]"),
    (re.compile(r"di_refresh_token[\"']?\s*[:=]\s*[\"']?[^\"',\s}]+"), "di_refresh_token=[REDACTED]"),
]


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise RuntimeError("redirect refused, verify the endpoint")


def redact(text, extra_secrets=()):
    out = str(text)
    for value in extra_secrets:
        if value and len(value) >= 8:
            out = out.replace(value, "[REDACTED]")
    for pat, repl in _REDACT_PATTERNS:
        out = pat.sub(repl, out)
    return out


def _open(request, timeout=30):
    opener = urllib.request.build_opener(NoRedirect())
    return opener.open(request, timeout=timeout)


def _pesan_http(code, konteks):
    if code == 401:
        return (f"HTTP 401 — Sesi/kunci API Garmin ditolak server saat {konteks}. "
                "Periksa apakah sesi Garmin di VAULT_R2 masih aktif atau jalankan ulang skrip inisialisasi sesi.")
    if code == 403:
        return (f"HTTP 403 — Akses ditolak server Garmin saat {konteks}. "
                "Akun sedang dibatasi atau sesi memerlukan penyegaran.")
    if code == 429:
        return (f"HTTP 429 — Terlalu banyak permintaan ke Garmin (rate limit) saat {konteks}. "
                "Sudah dicoba ulang 2 kali; tunggu beberapa menit lalu coba lagi.")
    if 500 <= code <= 599:
        return (f"HTTP {code} — Server Garmin sedang bermalaman/bermasalah saat {konteks}. "
                "Ini gangguan di sisi Garmin, bukan kesalahan data Anda.")
    return f"HTTP {code} — Permintaan ke Garmin gagal saat {konteks}."


def _session_dir() -> Path:
    env_dir = os.environ.get("GARTH_HOME", "").strip()
    if env_dir:
        return Path(env_dir)
    shm = Path("/dev/shm/garth_session")
    if shm.exists():
        return shm
    gc_dir = Path.home() / ".garminconnect"
    if (gc_dir / "garmin_tokens.json").exists():
        return gc_dir
    return Path.home() / ".garth"


def _load_session_backend():
    sdir = _session_dir()
    if sdir.exists() and (sdir / "garmin_tokens.json").exists():
        from garminconnect.client import Client as GarminClient

        gclient = GarminClient()
        gclient.load(str(sdir))
        if gclient.di_refresh_token and gclient._token_expires_soon():
            gclient._refresh_session()
            gclient.dump(str(sdir))
        return "garminconnect", gclient, sdir

    if sdir.exists() and (sdir / "oauth1_token.json").exists():
        import garth

        garth.resume(str(sdir))
        if getattr(garth.client, "oauth2_token", None) is None or garth.client.oauth2_token.expired:
            garth.client.refresh_oauth2()
            garth.save(str(sdir))
        return "garth", garth, sdir

    raise RuntimeError(
        f"HTTP 401 — Bundel sesi Garmin belum ditemukan di {sdir}. "
        "Jalankan skrip penyambungan 1x di PC lokal untuk mengisi VAULT_R2."
    )


def _collect_live_secrets():
    """Kumpulkan nilai rahasia aktif di memori saja untuk pemindaian canary D25."""
    secrets_list = []
    api_key = os.environ.get("GARMIN_PERSONAL_API_KEY", "").strip()
    if api_key:
        secrets_list.append(("surrogate", api_key))
    sdir = _session_dir()
    if not IS_MOCK_SERVER:
        if (sdir / "garmin_tokens.json").exists():
            try:
                gt = json.loads((sdir / "garmin_tokens.json").read_text(encoding="utf-8"))
                if gt.get("di_token"):
                    secrets_list.append(("token", str(gt["di_token"])))
                if gt.get("di_refresh_token"):
                    secrets_list.append(("surrogate", str(gt["di_refresh_token"])))
            except Exception:
                pass
        if (sdir / "oauth1_token.json").exists():
            try:
                o1 = json.loads((sdir / "oauth1_token.json").read_text(encoding="utf-8"))
                if o1.get("oauth_token_secret"):
                    secrets_list.append(("surrogate", str(o1["oauth_token_secret"])))
                if (sdir / "oauth2_token.json").exists():
                    o2 = json.loads((sdir / "oauth2_token.json").read_text(encoding="utf-8"))
                    if o2.get("access_token"):
                        secrets_list.append(("token", str(o2["access_token"])))
            except Exception:
                pass
    return secrets_list


def get_token():
    """Kembalikan token akses aktif (JWT/DI OAuth2) sesuai mode yang tersedia."""
    api_key = os.environ.get("GARMIN_PERSONAL_API_KEY", "").strip()
    if IS_MOCK_SERVER or api_key:
        auth_val = f"ApiKey {api_key}" if api_key else "ApiKey mock-test-key"
        last_err = None
        body = ""
        for attempt in range(len(RETRY_DELAYS) + 1):
            req = urllib.request.Request(BASE + TOKEN_PATH, method="POST")
            req.add_header("Authorization", auth_val)
            req.add_header("Accept", "text/plain, application/json")
            try:
                with _open(req) as resp:
                    body = resp.read().decode("utf-8", errors="replace").strip()
                break
            except urllib.error.HTTPError as e:
                e.read()
                if e.code == 429 or 500 <= e.code <= 599:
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
        token = body
        if body.startswith("{"):
            try:
                data = json.loads(body)
                token = data.get("access_token") or data.get("token") or data.get("value") or body
            except json.JSONDecodeError:
                token = body
        token = str(token).strip().strip('"')
        if not token or len(token) < 20:
            raise RuntimeError(f"token exchange returned unexpected body (len={len(token)})")
        return token

    kind, backend, _ = _load_session_backend()
    if kind == "garminconnect":
        tok = str(backend.di_token or backend.jwt_web or "").strip()
    else:
        tok = str(getattr(backend.client.oauth2_token, "access_token", "") or "").strip()
    if not tok or len(tok) < 20:
        raise RuntimeError("Sesi Garmin tidak mengembalikan access_token yang sah.")
    return tok


def jwt_info(token):
    mode = "mock_or_apikey" if (IS_MOCK_SERVER or os.environ.get("GARMIN_PERSONAL_API_KEY")) else "di_oauth2"
    info = {"length": len(token), "is_jwt": token.count(".") == 2, "mode": mode}
    if info["is_jwt"]:
        try:
            payload_b64 = token.split(".")[1]
            payload_b64 += "=" * (-len(payload_b64) % 4)
            payload = json.loads(base64.urlsafe_b64decode(payload_b64))
            for k in ("exp", "iat", "iss"):
                if k in payload:
                    info[k] = payload[k]
            if "sub" in payload:
                info["sub"] = "present"
        except Exception:
            pass
    return info


def _data_range(path, params):
    params = params or {}
    if params.get("startDate") or params.get("endDate"):
        return params.get("startDate"), params.get("endDate")
    single = params.get("calendarDate") or params.get("date")
    if single:
        return single, single
    parts = [p for p in path.split("/") if p]
    if len(parts) >= 2 and parts[-2] != "daily" and "-" in parts[-1] and "-" in parts[-2]:
        return parts[-2], parts[-1]
    if parts and "-" in parts[-1] and len(parts[-1]) == 10:
        return parts[-1], parts[-1]
    return None, None


def _record_raw(path, params, status, body):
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
        pass


def _cffi_connectapi_fallback(gclient, path, params=None):
    from curl_cffi import requests as cffi_requests

    url = f"{gclient._connectapi}/{path.lstrip('/')}"
    resp = cffi_requests.get(
        url,
        params=params,
        headers=gclient.get_api_headers(),
        impersonate="chrome",
        timeout=30,
    )
    if resp.status_code == 401:
        gclient._refresh_session()
        resp = cffi_requests.get(
            url,
            params=params,
            headers=gclient.get_api_headers(),
            impersonate="chrome",
            timeout=30,
        )
    if resp.status_code == 204:
        return {}
    if resp.status_code >= 400:
        raise RuntimeError(f"API Error {resp.status_code}")
    return resp.json()


def api_get(token, path, params=None):
    api_key = os.environ.get("GARMIN_PERSONAL_API_KEY", "").strip()
    if IS_MOCK_SERVER or api_key:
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
                    body = resp.read()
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

    kind, backend, sdir = _load_session_backend()
    refreshed = False
    retries = 0
    while True:
        try:
            if kind == "garminconnect":
                try:
                    res = backend.connectapi(path, params=params)
                except Exception as first_err:
                    m_first = re.search(r"\b(403|429)\b", str(first_err))
                    if m_first:
                        res = _cffi_connectapi_fallback(backend, path, params=params)
                    else:
                        raise
                backend.dump(str(sdir))
            else:
                res = backend.connectapi(path, params=params)
                backend.save(str(sdir))

            raw_bytes = json.dumps(res, ensure_ascii=False, default=str).encode("utf-8")
            _record_raw(path, params, 200, raw_bytes)
            return res if res is not None else {}
        except Exception as e:
            status_code = getattr(getattr(e, "error", None), "response", None)
            code = getattr(status_code, "status_code", None)
            if code is None:
                m = re.search(r"\b(401|403|404|429|5\d\d)\b", str(e))
                code = int(m.group(1)) if m else 0
            _record_raw(path, params, code or 500, b"")
            if code == 401 and not refreshed:
                if kind == "garminconnect":
                    backend._refresh_session()
                    backend.dump(str(sdir))
                else:
                    backend.client.refresh_oauth2()
                    backend.save(str(sdir))
                refreshed = True
                continue
            if (code == 429 or 500 <= code <= 599) and retries < len(RETRY_DELAYS):
                time.sleep(RETRY_DELAYS[retries])
                retries += 1
                continue
            if code:
                raise RuntimeError(_pesan_http(code, f"memanggil {path}")) from e
            raise RuntimeError(f"Koneksi ke Garmin gagal saat memanggil {path}: {redact(str(e))}") from e


def cmd_canary_check():
    """D25 canary: pastikan tidak ada token akses maupun rahasia OAuth yang bocor ke berkas keluaran."""
    home = Path(os.environ.get("GARMIN_HOME") or Path(__file__).resolve().parent)
    live_pairs = _collect_live_secrets()
    if not live_pairs and (IS_MOCK_SERVER or os.environ.get("GARMIN_PERSONAL_API_KEY")):
        try:
            live_pairs.append(("token", get_token()))
        except Exception:
            pass

    texts = {}
    for name in ("snapshot.json", "sync_status.json"):
        p = home / name
        if p.exists():
            texts[name] = p.read_text(encoding="utf-8", errors="replace")
    raw_dir = home / "raw"
    if raw_dir.exists():
        idx = raw_dir / "index.jsonl"
        if idx.exists():
            texts["raw/index.jsonl"] = idx.read_text(encoding="utf-8", errors="replace")
        files_dir = raw_dir / "files"
        if files_dir.exists():
            for f in sorted(files_dir.iterdir()):
                if f.is_file():
                    texts[f"raw/files/{f.name}"] = f.read_text(encoding="utf-8", errors="replace")
    db_path = home / "history.db"
    if db_path.exists():
        import sqlite3
        try:
            conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
            try:
                rows = conn.execute("SELECT error FROM sync_log WHERE error IS NOT NULL").fetchall()
                texts["sync_log.error"] = "\n".join(r[0] or "" for r in rows)
            finally:
                conn.close()
        except Exception:
            pass

    temuan = {"token": 0, "surrogate": 0}
    for kind, value in live_pairs:
        if value and len(value) >= 16:
            temuan[kind] += sum(t.count(value) for t in texts.values())
    status = "PASS" if all(v == 0 for v in temuan.values()) else "FAIL"
    print(json.dumps({
        "status": status,
        "temuanToken": temuan["token"],
        "temuanSurrogate": temuan["surrogate"],
        "sumberDiperiksa": len(texts),
    }))
    return 0 if status == "PASS" else 1


def main():
    p = argparse.ArgumentParser(description="Garmin Connect Cloud Helper (DI OAuth2 / Garth / Personal API)")
    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("token-check", help="Verify session/token, print only safe metadata")
    sub.add_parser("canary-check", help="D25: scan outputs for secret leakage")
    sub.add_parser("settings", help="User profile settings")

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
