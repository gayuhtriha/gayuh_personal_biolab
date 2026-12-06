#!/usr/bin/env python3
"""Keputusan sinkron susulan pagi (D26b, Step 0.6a) — fungsi MURNI.

decide_followup(db_state, asOf, config) menilai apakah sinkron susulan
("otomatis-susulan") perlu dijalankan untuk tanggal asOf, berhenti,
atau ditahan. Tidak ada I/O di fungsi keputusan; keadaan DB dikumpulkan
oleh state_from_db() dan diberikan sebagai dict, agar keputusan bisa
diuji penuh di harness jam palsu (F09–F13).

Syarat berhenti eksplisit (D26b), dinilai berurutan:
  0. Gerbang blokir persisten aktif (D22) -> DITAHAN, alasan menyebut
     blokir; susulan tidak berjalan selama blokir.
  a. Tidur DAN HRV tanggal asOf sudah tersedia di history.db -> berhenti.
  b. lastSyncTimestampGMT tanggal asOf sudah melewati batas pagi hari
     ini (tanggal asOf pukul susulan.batasJamPagi) -> berhenti: jam
     sudah mengunggah data pagi tanpa rekaman tidur; ketiadaan tidur
     hari itu dinilai TIDAK_DIPAKAI oleh aturan A6 (last_sync vs akhir
     hari), bukan BELUM_TERSINKRON.
  c. Percobaan susulan hari ini >= susulan.maksPercobaan, ATAU jam asOf
     sudah melewati batasJamPagi (jendela susulan pagi berakhir)
     -> berhenti.
Selain itu: bila susulan terakhir < susulan.intervalMenit yang lalu ->
belum waktunya (tidak perlu, bukan berhenti). Selain itu -> perlu.
"""
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

JKT = ZoneInfo("Asia/Jakarta")


def _batas_dt(asof, batas_str):
    hh, mm = str(batas_str).split(":")
    return datetime.combine(asof.date(), time(int(hh), int(mm)),
                            tzinfo=JKT)


def decide_followup(db_state, asOf, config):
    """db_state: {sleep_today, hrv_today, last_sync_today (datetime|None),
    attempts_today (int), last_followup_at (datetime|None),
    blocked (None|{testId, since, ...})}.
    config: config utuh (memakai bagian 'susulan').
    Kembali {perlu, berhenti, ditahan, alasan}."""
    sus = (config or {}).get("susulan") or {}
    batas_str = sus.get("batasJamPagi", "10:00")
    interval = int(sus.get("intervalMenit", 30))
    maks = int(sus.get("maksPercobaan", 4))
    asOf = asOf if asOf.tzinfo else asOf.replace(tzinfo=JKT)
    batas = _batas_dt(asOf, batas_str)

    blocked = db_state.get("blocked")
    if blocked:
        return {"perlu": False, "berhenti": False, "ditahan": True,
                "alasan": ("ditahan: gerbang blokir persisten aktif "
                           f"({blocked.get('testId', '?')} sejak "
                           f"{blocked.get('since', '?')}) — sinkron "
                           "susulan ditahan sesuai D22")}
    if db_state.get("sleep_today") and db_state.get("hrv_today"):
        return {"perlu": False, "berhenti": True, "ditahan": False,
                "alasan": "tidur dan HRV hari ini sudah tersedia di "
                          "history.db"}
    ls = db_state.get("last_sync_today")
    if ls is not None:
        ls = ls if ls.tzinfo else ls.replace(tzinfo=JKT)
        if ls > batas:
            return {"perlu": False, "berhenti": True, "ditahan": False,
                    "alasan": ("lastSyncTimestampGMT "
                               f"{ls.astimezone(JKT).isoformat()} sudah "
                               f"melewati batas pagi {batas_str} tanpa "
                               "rekaman tidur — jam sudah mengunggah data "
                               "pagi; ketiadaan tidur dinilai TIDAK_DIPAKAI")}
    attempts = int(db_state.get("attempts_today") or 0)
    if attempts >= maks:
        return {"perlu": False, "berhenti": True, "ditahan": False,
                "alasan": f"batas percobaan susulan tercapai "
                          f"({attempts}/{maks}) untuk hari ini"}
    if asOf >= batas:
        return {"perlu": False, "berhenti": True, "ditahan": False,
                "alasan": f"jendela susulan pagi berakhir pada "
                          f"{batas_str}; sekarang {asOf.strftime('%H:%M')}"}
    last = db_state.get("last_followup_at")
    if last is not None:
        last = last if last.tzinfo else last.replace(tzinfo=JKT)
        if asOf - last < timedelta(minutes=interval):
            return {"perlu": False, "berhenti": False, "ditahan": False,
                    "alasan": f"menunggu interval {interval} menit sejak "
                              f"susulan terakhir ({last.strftime('%H:%M')})"}
    return {"perlu": True, "berhenti": False, "ditahan": False,
            "alasan": "tidur/HRV hari ini belum masuk dan "
                      "lastSyncTimestampGMT belum melewati batas pagi "
                      f"{batas_str}"}


def state_from_db(conn, date_str):
    """Kumpulkan keadaan DB untuk tanggal date_str (tanpa 'blocked' —
    pemanggil mengisinya dari keadaan gerbang yang diketahuinya)."""
    row = conn.execute(
        "SELECT sleep_seconds, hrv_last_night FROM daily WHERE date = ?",
        (date_str,)).fetchone()
    sleep_today = bool(row and row[0] is not None)
    hrv_today = bool(row and row[1] is not None)
    last_sync = None
    try:
        from history_store import last_sync_map
        last_sync = last_sync_map(conn).get(date_str)
    except Exception:
        last_sync = None
    attempts = 0
    last_followup_at = None
    try:
        rows = conn.execute(
            "SELECT started_at FROM sync_log WHERE trigger_source ="
            " 'otomatis-susulan' AND substr(started_at, 1, 10) = ?"
            " ORDER BY started_at", (date_str,)).fetchall()
        attempts = len(rows)
        if rows:
            last_followup_at = datetime.fromisoformat(rows[-1][0])
    except Exception:
        pass
    return {"sleep_today": sleep_today, "hrv_today": hrv_today,
            "last_sync_today": last_sync, "attempts_today": attempts,
            "last_followup_at": last_followup_at, "blocked": None}
