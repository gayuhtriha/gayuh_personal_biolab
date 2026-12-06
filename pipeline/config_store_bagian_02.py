# Bagian 02 dari modul config_store - penguraian batas baris
# R-DEV-02 (WP-5). Berkas ini BUKAN modul mandiri: seluruh isinya
# dimuat berurutan oleh facade config_store.py ke dalam ruang nama modul
# config_store, persis seperti sebelum penguraian. Jangan diimpor langsung.


def _record_history(cfg, changes, db_path):
    db_path = Path(db_path)
    conn = sqlite3.connect(db_path)
    try:
        conn.execute(
            """CREATE TABLE IF NOT EXISTS config_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                version INTEGER, changed_at TEXT, source TEXT,
                reason TEXT, changes_json TEXT, snapshot_json TEXT)""")
        conn.execute(
            "INSERT INTO config_history (version, changed_at, source,"
            " reason, changes_json, snapshot_json) VALUES (?, ?, ?, ?, ?, ?)",
            (cfg["meta"]["config_version"], cfg["meta"]["updatedAt"],
             cfg["meta"]["source"], cfg["meta"]["reason"],
             json.dumps(changes, ensure_ascii=False),
             json.dumps(cfg, ensure_ascii=False)))
        conn.commit()
    finally:
        conn.close()


def _commit(cfg, changes, source, reason, path, db_path, new_version):
    """Satu-satunya jalur penulisan berkas config: validasi -> naikkan
    versi + meta -> tulis atomik -> catat riwayat."""
    cfg = copy.deepcopy(cfg)
    cfg["meta"] = {"config_version": new_version,
                   "updatedAt": datetime.now(JKT).isoformat(),
                   "source": source, "reason": reason}
    validate_config(cfg)
    path = Path(path)
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(cfg, indent=2, ensure_ascii=False) + "\n",
                   encoding="utf-8")
    os.replace(tmp, path)
    _record_history(cfg, changes, db_path or _db_for(path))
    return cfg


# ---------------- baca + migrasi ----------------

def _is_legacy(cfg):
    return isinstance(cfg, dict) and "siang_standar_jam" in cfg


def _migrate_legacy(old):
    """Bentuk datar pra-0.6a -> bersarang. SEMUA nilai lama dipertahankan
    persis (ambang dari config datar, keyExpiryDate tetap di tingkat
    atas); bagian baru diisi bawaan pabrik."""
    cfg = copy.deepcopy(FACTORY_DEFAULTS)
    for k in _KELENGKAPAN_KEYS:
        if k in old:
            cfg["kelengkapan"][k] = old[k]
    cfg["kelengkapan"]["jendela_profil_hari"] = int(
        cfg["kelengkapan"]["jendela_profil_hari"])
    if old.get("keyExpiryDate"):
        cfg["keyExpiryDate"] = old["keyExpiryDate"]
    return cfg


def read_config(path=None, db_path=None, write_migration=True):
    """Baca config (skema bersarang). Bentuk datar lama dimigrasikan
    otomatis saat dibaca dan ditulis kembali lewat jalur terpusat
    (source 'default', tercatat di config_history sebagai versi 1).
    Berkas belum ada: kembalikan bawaan pabrik; penulisan inisialisasi
    hanya untuk path bawaan modul (home pipeline), bukan path asing."""
    path = Path(path) if path else CONFIG_PATH
    if not path.exists():
        cfg = copy.deepcopy(FACTORY_DEFAULTS)
        if path == CONFIG_PATH and write_migration:
            return _commit(cfg, {"__init__": True}, "default",
                           "inisialisasi config.json (Step 0.6a)",
                           path, db_path, new_version=1)
        return cfg
    cfg = json.loads(path.read_text(encoding="utf-8"))
    if _is_legacy(cfg):
        migrated = _migrate_legacy(cfg)
        if write_migration:
            return _commit(
                migrated, {"__migrasi__": "datar -> bersarang"},
                "default",
                "migrasi skema datar ke bersarang (Step 0.6a); "
                "semua nilai lama dipertahankan",
                path, db_path, new_version=1)
        migrated["meta"] = dict(FACTORY_DEFAULTS["meta"])
        return migrated
    # Bersarang: lengkapi bagian yang hilang dari bawaan (toleran baca).
    full = copy.deepcopy(FACTORY_DEFAULTS)
    for sec, val in cfg.items():
        if isinstance(val, dict) and isinstance(full.get(sec), dict):
            full[sec] = {**full[sec], **val}
        else:
            full[sec] = val
    return full


# ---------------- tulis ----------------

def _flatten_changes(changes):
    """Terima {'a.b': v} atau {'a': {'b': v}} -> {'a.b': v}."""
    out = {}

    def walk(prefix, val):
        if isinstance(val, dict):
            for k, v in val.items():
                walk(f"{prefix}.{k}" if prefix else str(k), v)
        else:
            out[prefix] = val

    for k, v in (changes or {}).items():
        walk(str(k), v)
    return out


def _set_dotted(cfg, dotted, value):
    parts = dotted.split(".")
    node = cfg
    for p in parts[:-1]:
        if not isinstance(node.get(p), dict):
            raise ConfigValidationError(
                f"jalur config tidak sah: {dotted}")
        node = node[p]
    leaf = parts[-1]
    if leaf not in node:
        raise ConfigValidationError(
            f"kunci config tidak dikenal: {dotted}")
    node[leaf] = value


def update_config(changes, expected_version, source, reason,
                  path=None, db_path=None):
    """Terapkan perubahan lewat gerbang versi (D26a). Menolak bila
    expected_version != config_version saat ini; menaikkan versi;
    kunci lain dijamin utuh karena perubahan diterapkan di atas salinan
    config saat ini dan divalidasi menyeluruh sebelum ditulis."""
    if source not in SOURCES:
        raise ConfigValidationError(
            f"source harus salah satu dari {SOURCES}, bukan {source!r}")
    if not str(reason or "").strip():
        raise ConfigValidationError("reason wajib diisi")
    path = Path(path) if path else CONFIG_PATH
    cur = read_config(path, db_path=db_path)
    cur_version = cur["meta"]["config_version"]
    if expected_version != cur_version:
        raise ConfigVersionError(
            f"versi config basi: expected_version={expected_version}, "
            f"versi saat ini={cur_version}. Muat ulang Pengaturan lalu "
            "coba lagi — tidak ada yang ditulis.")
    flat = _flatten_changes(changes)
    if not flat:
        raise ConfigValidationError("tidak ada perubahan yang diberikan")
    for dotted in flat:
        if dotted.startswith("meta"):
            raise ConfigValidationError(
                "meta config dikelola penulis terpusat, tidak bisa "
                f"diubah langsung: {dotted}")
    new = copy.deepcopy(cur)
    for dotted, val in flat.items():
        _set_dotted(new, dotted, val)
    return _commit(new, flat, source, reason, path, db_path,
                   new_version=cur_version + 1)


def reset_defaults(expected_version, source="rollback", reason="",
                   force=False, path=None, db_path=None):
    """Pulihkan bawaan pabrik LEWAT gerbang versi yang sama.

    Pengaman kalibrasi (keputusan desain Step 0.6a): blok kelengkapan
    yang sedang aktif DIPERTAHANKAN (dicatat di changes_json sebagai
    __dipertahankan__) kecuali force=True; keyExpiryDate selalu
    dipertahankan. Tanpa force, reset TIDAK PERNAH mengembalikan
    siang_standar_jam 7,0 -> 8,0 secara diam-diam."""
    if source not in SOURCES:
        raise ConfigValidationError(
            f"source harus salah satu dari {SOURCES}, bukan {source!r}")
    path = Path(path) if path else CONFIG_PATH
    cur = read_config(path, db_path=db_path)
    cur_version = cur["meta"]["config_version"]
    if expected_version != cur_version:
        raise ConfigVersionError(
            f"versi config basi: expected_version={expected_version}, "
            f"versi saat ini={cur_version}. Tidak ada yang ditulis.")
    new = copy.deepcopy(FACTORY_DEFAULTS)
    preserved = ["keyExpiryDate"]
    new["keyExpiryDate"] = cur["keyExpiryDate"]
    if not force:
        new["kelengkapan"] = copy.deepcopy(cur["kelengkapan"])
        preserved.append("kelengkapan.* (ambang kalibrasi aktif)")
    changes = {"__reset__": True, "__force__": bool(force),
               "__dipertahankan__": preserved}
    return _commit(new, changes, source,
                   reason or "kembalikan default (rollback)",
                   path, db_path, new_version=cur_version + 1)


# ---------------- helper label (D5 v2) ----------------

def stress_category(value, cfg=None):
    """Kategori stres Garmin dari config label.stres (satu-satunya
    pemetaan ambang->label di pipeline; dipakai snapshot & konteks AI).

    Konvensi klasifikasi rata-rata pecahan (D136-G — persetujuan user
    2026-12-03 atas bundel MSG-GBG-20261203-003 butir 2, sisa E-16;
    rumusan SI-08): label dipilih dari pita dengan batas bawah (min)
    terbesar yang <= nilai — setiap pita berlaku kontinu dari min-nya
    sampai min pita berikutnya — sehingga rata-rata pecahan yang
    jatuh di celah antar pita bilangan bulat (mis. 25,8 di antara
    Rest <=25 dan Low >=26) berlabel pita di bawah celah itu (Rest),
    tidak lagi kosong. Nilai di dalam pita tidak berubah labelnya;
    None hanya untuk nilai kosong atau di bawah min pita pertama.
    Zona, batas, dan label tetap persis dari config — yang berubah
    hanya pencarian labelnya, bukan ambang config."""
    if value is None:
        return None
    cfg = cfg or read_config()
    terpilih = None
    for item in cfg["label"]["stres"]:
        if item["min"] <= value and (
                terpilih is None or item["min"] > terpilih["min"]):
            terpilih = item
    return terpilih["label"] if terpilih else None


def public_config(cfg=None):
    """Blok `config` untuk snapshot: diterbitkan ke Space & konteks AI
    (D5 v2/D26a) — meta versi + seluruh kamus & ambang."""
    cfg = cfg or read_config()
    return {
        "version": cfg["meta"]["config_version"],
        "updatedAt": cfg["meta"]["updatedAt"],
        "source": cfg["meta"]["source"],
        "reason": cfg["meta"]["reason"],
        "label": cfg["label"],
        "kelengkapan": cfg["kelengkapan"],
        "kesegaran": cfg["kesegaran"],
        "pribadi": cfg["pribadi"],
        # Step 0.7 (D28): hanya id+label kategori yang diterbitkan —
        # types/tampilan TIDAK ikut; Space menerima `tampilan` per
        # aktivitas dari pipeline (build_snapshot), bukan dari blok ini.
        "olahraga": {"kategori": [
            {"id": k.get("id"), "label": k.get("label")}
            for k in (cfg.get("olahraga") or {}).get("kategori") or []]},
        # Step 0.8 (D32): parameter + label baseline diterbitkan utuh
        # agar Space & konteks AI memakai label yang sama dengan yang
        # dipakai pipeline saat mengisi blok `baselines` snapshot.
        "baseline": cfg.get("baseline"),
        # Step 0.9 (D36): preset tag life_events diterbitkan agar UI
        # Jurnal memakai daftar yang sama dengan validasi CLI.
        "lifeEvents": cfg.get("lifeEvents"),
        # Gelombang 1 Graph (D61-G): parameter F03 diterbitkan agar
        # Space menampilkan angka dari config yang sama.
        "gelombang1": cfg.get("gelombang1"),
        # Gelombang 3 Graph (D72-G): angka batas Beban di luar
        # olahraga diterbitkan agar tampilan memakai angka yang sama.
        "bebanLuarOlahraga": cfg.get("bebanLuarOlahraga"),
        # D185-G Bagian 3a: profil perangkat dicatat pengguna
        # diterbitkan agar form Pengaturan menampilkan kembali
        # nilai yang sudah disimpan (tanpa ini isian kembali
        # kosong sesudah sinkron).
        "profil_perangkat": cfg.get("profil_perangkat"),
        "susulan": cfg["susulan"],
        "format": cfg["format"],
        "keyExpiryDate": cfg["keyExpiryDate"],
    }


# ---------------- CLI ----------------

def _parse_value(raw):
    s = raw.strip()
    # Step 0.7: nilai yang diawali [ atau { adalah blok terstruktur
    # (mis. --set olahraga={"kategori": [...]}) dan WAJIB JSON sah —
    # JSON rusak ditolak sebagai error validasi, tidak jatuh diam-diam
    # menjadi string mentah yang akan merusak blok config.
    if s.startswith("[") or s.startswith("{"):
        try:
            return json.loads(s)
        except Exception as e:
            raise ConfigValidationError(
                "nilai diawali [ atau { wajib JSON sah: " + str(e))
    try:
        return json.loads(s)
    except Exception:
        return raw


def main(argv=None):
    ap = argparse.ArgumentParser(description="Config store Garmin Base (D26a)")
    ap.add_argument("--config", default=None,
                    help="path config.json (bawaan: home pipeline)")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("get", help="cetak config saat ini (JSON)")
    p_set = sub.add_parser("set", help="ubah config lewat gerbang versi")
    p_set.add_argument("--expected-version", type=int, required=True)
    p_set.add_argument("--source", required=True)
    p_set.add_argument("--reason", required=True)
    p_set.add_argument("--set", action="append", default=[],
                       dest="sets", help="kunci.nested=nilai (boleh banyak)")
    p_rst = sub.add_parser("reset-defaults",
                           help="pulihkan bawaan pabrik (kalibrasi "
                                "dipertahankan kecuali --force)")
    p_rst.add_argument("--expected-version", type=int, required=True)
    p_rst.add_argument("--source", default="rollback")
    p_rst.add_argument("--reason", required=True)
    p_rst.add_argument("--force", action="store_true")
    args = ap.parse_args(argv)
    path = Path(args.config) if args.config else CONFIG_PATH
    try:
        if args.cmd == "get":
            print(json.dumps(read_config(path), indent=2,
                             ensure_ascii=False))
            return 0
        if args.cmd == "set":
            changes = {}
            for item in args.sets:
                k, sep, v = item.partition("=")
                if not sep:
                    raise ConfigValidationError(
                        f"--set harus berbentuk kunci=nilai: {item}")
                changes[k.strip()] = _parse_value(v.strip())
            cfg = update_config(changes, args.expected_version,
                                args.source, args.reason, path=path)
            print(f"OK: config_version -> {cfg['meta']['config_version']} "
                  f"(source={args.source})")
            return 0
        if args.cmd == "reset-defaults":
            cfg = reset_defaults(args.expected_version, source=args.source,
                                 reason=args.reason, force=args.force,
                                 path=path)
            print(f"OK: config_version -> {cfg['meta']['config_version']} "
                  f"(reset, force={args.force})")
            return 0
    except ConfigVersionError as e:
        print(f"DITOLAK (versi): {e}", file=sys.stderr)
        return 2
    except ConfigValidationError as e:
        print(f"DITOLAK (validasi): {e}", file=sys.stderr)
        return 3
    return 1


if __name__ == "__main__":
    sys.exit(main())
