# Bagian 11 dari modul tests_hermetik - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade tests_hermetik.py ke dalam ruang
# nama modul tests_hermetik, persis seperti sebelum penguraian.
# Jangan diimpor langsung.
#
# D191-G Bagian 4 (keputusan user): tes hermetik cadangan GitHub
# (github_backup.py) terhadap bare repo Git lokal sementara —
# membuktikan (a) kode masuk ke cabang main, (b) state-lengkap
# tetap tepat 1 komit pada dorong ke-2, (c) pulihkan_penuh.sh
# memulihkan ketiga basis data dengan integrity_check = ok,
# (d) suntikan token GitHub ditolak SEBELUM komit. Folder
# sementara berawalan "tests-hermetik-": CATATAN JUJUR ruang —
# /tmp proyek adalah tmpfs 512 MB sedangkan satu mirror penuh
# ±380 MB + bare + klon pulih tidak muat bersamaan di sana
# (terbukti ENOSPC pada jalan pertama H73), jadi akar sementara
# ditaruh di disk workspace (induk folder proyek, awalan sama)
# dan tes membersihkan akarnya sendiri pada blok finally;
# pembersih resmi bersihkan-tmp tetap dipakai untuk /tmp.
# TIDAK ada dorong nyata ke github.com: remote selalu bare lokal.

import subprocess as _sub11
import sqlite3 as _sq11


def _git11(args, cwd):
    return _sub11.run(["git"] + args, cwd=str(cwd),
                      capture_output=True, text=True, timeout=300)


def _jalan_backup11(mirror, bare):
    return _sub11.run(
        [sys.executable, str(HERE / "github_backup.py"),
         "--mirror", str(mirror), "--remote", str(bare)],
        cwd=str(HERE), capture_output=True, text=True,
        timeout=1800)


def _integritas11(jalur):
    conn = _sq11.connect("file:" + str(jalur) + "?mode=ro",
                         uri=True)
    try:
        return conn.execute(
            "PRAGMA integrity_check").fetchone()[0]
    finally:
        conn.close()


def test_h73():
    """D191-G: cadangan GitHub dua cabang ke bare repo lokal."""
    t = time.time()
    akar = Path(tempfile.mkdtemp(prefix="tests-hermetik-",
                                  dir=str(HERE.parent)))
    try:
        return _h73_inti(akar, t)
    finally:
        shutil.rmtree(akar, ignore_errors=True)


def _h73_inti(akar, t):
    bare = akar / "bare.git"
    mirror = akar / "mirror"
    _git11(["init", "--bare", str(bare)], akar)
    r1 = _jalan_backup11(mirror, bare)
    def _hash(cabang):
        return _git11(["--git-dir", str(bare), "rev-parse",
                       cabang], akar).stdout.strip()
    def _hitung(cabang):
        out = _git11(["--git-dir", str(bare), "rev-list",
                      "--count", cabang], akar).stdout.strip()
        return int(out) if out.isdigit() else -1
    isi_main = _git11(["--git-dir", str(bare), "ls-tree", "-r",
                       "--name-only", "main"], akar).stdout
    r2 = _jalan_backup11(mirror, bare)
    n_state_sesudah2 = _hitung("state-lengkap")
    # (c) pulihkan dari klon kedua cabang bare lokal. Klon
    # ditaruh di /tmp (berbagi objek git, --shared) karena
    # berkas hasil klon di disk workspace membawa grup warisan
    # yang membuat penyalinan -a skrip pulih gagal mempertahankan
    # kepemilikan (temuan lingkungan H73, dinyatakan terbuka).
    akar_klon = Path(tempfile.mkdtemp(prefix="tests-hermetik-"))
    klon_main = akar_klon / "klon_main"
    klon_state = akar_klon / "klon_state"
    _git11(["clone", "--shared", "-q", "-b", "main", str(bare),
            str(klon_main)], akar)
    _git11(["clone", "--shared", "-q", "-b", "state-lengkap",
            str(bare), str(klon_state)], akar)
    target = akar / "pulih"
    rp = _sub11.run(["sh", str(klon_state / "pulihkan_penuh.sh"),
                     str(target), str(klon_main)],
                    capture_output=True, text=True, timeout=600)
    shutil.rmtree(akar_klon, ignore_errors=True)
    pipe = target / "garmin_base_graph"
    spc = target / "ts-spaces" / "gayuh-biolab-graph"
    hasil_db = {}
    for nama, jalur in (("history.db", pipe / "history.db"),
                        ("series.db", pipe / "series.db"),
                        ("app.db", spc / "app.db")):
        hasil_db[nama] = (_integritas11(jalur)
                          if jalur.exists() else "hilang")
    # (d) suntikan token: berkas sementara di sumber pipeline,
    # wajib ditolak sebelum komit; selalu dibersihkan.
    hash_main_sebelum = _hash("main")
    suntik = HERE / "suntikan_h73_sementara.txt"
    nilai = "github" + "_pat_" + "A" * 30
    try:
        suntik.write_text(nilai + "\n", encoding="utf-8")
        r3 = _jalan_backup11(mirror, bare)
    finally:
        suntik.unlink(missing_ok=True)
    try:
        status = json.loads((HERE / "status_backup_github.json")
                            .read_text(encoding="utf-8"))
        lolos = status.get("lolosPindaiToken")
    except Exception:
        lolos = None
    checks = [
        _cek("(a) jalan pertama exit 0 dan kode masuk ke main "
             "bare lokal (pipeline/github_backup.py terdaftar)",
             "exit 0 + berkas ada",
             f"exit {r1.returncode}; ada="
             f"{'pipeline/github_backup.py' in isi_main}",
             r1.returncode == 0
             and "pipeline/github_backup.py" in isi_main),
        _cek("(b) dorong ke-2 exit 0 dan state-lengkap tetap "
             "tepat 1 komit (riwayat tidak menumpuk)",
             "exit 0 + 1 komit",
             f"exit {r2.returncode}; komit={n_state_sesudah2}",
             r2.returncode == 0 and n_state_sesudah2 == 1),
        _cek("(c) pulihkan_penuh.sh exit 0 dan ketiga basis data "
             "pulih dengan PRAGMA integrity_check = ok",
             "exit 0 + ok/ok/ok",
             f"exit {rp.returncode}; {hasil_db}",
             rp.returncode == 0
             and all(v == "ok" for v in hasil_db.values())
             and len(hasil_db) == 3),
        _cek("(d) suntikan token GitHub ditolak sebelum komit: "
             "exit non-nol, lolosPindaiToken=false, hash main "
             "bare tidak berubah (tidak ada komit baru)",
             "exit!=0 + false + hash sama",
             f"exit {r3.returncode}; lolos={lolos}; "
             f"sama={_hash('main') == hash_main_sebelum}",
             r3.returncode != 0 and lolos is False
             and _hash("main") == hash_main_sebelum),
    ]
    return _hasil("H73", "D191-G: github_backup dua cabang ke "
                  "bare repo Git lokal sementara — main masuk, "
                  "state-lengkap 1 komit bergulir, pulih penuh "
                  "integrity ok x3, suntikan token ditolak "
                  "sebelum komit", checks, t)


REGISTRI.extend([
    ("H73", test_h73),
])


if __name__ == "__main__":
    sys.exit(main())
