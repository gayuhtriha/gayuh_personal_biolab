# PESAN AGEN — D191-G Bagian 1 + Modul Bagian 2 (Data Ingestion)

```text
PESAN AGEN | ID: MSG-GBG-20261206-011 | REF: D191-G (DECISIONS.md) + Entri 138-G (CHANGELOG.md)
DARI: data-ingestion
KE: koordinator pelaksana ronde D191-G
JENIS: LAPORAN_HASIL
TOPIK: d191g-bagian1-mirror-dua-cabang-state-lengkap + modul-bagian2-gerbang-pindai-token
PRIORITAS: normal
ISI: Bagian 1 SELESAI + modul Bagian 2 DIBANGUN mengikuti syarat
  gerbang Verification Gate. Modul baru github_backup.py (modul
  cadangan GitHub; 398 baris, batas <= 400) mengunci eksklusif
  lewat .github_backup.lock (kunci berkas di folder mirror, tidak
  ikut terkomit), mencerminkan pipeline/ + space/ ke cabang main
  mirror ~/workspace/github_mirror_biolab/ (komit hanya bila ada
  perubahan; pesan memuat D-seri terakhir: "backup main D191-G"),
  dan merakit cabang state-lengkap (cadangan penuh siap deploy
  ulang) sebagai komit yatim tunggal bergulir: 3 basis data
  disalin konsisten lewat API backup SQLite (bukan cp), config +
  snapshot + tanda terima + penunjuk & 3 PDF laporan terbaru,
  .vault_key + set vault terbaru set-20261205-024400, arsip
  raw_archive.tar.gz (mekanisme pecah < 90 MB terbukti pada uji
  satuan), pulihkan_penuh.sh + CARA_DEPLOY_ULANG.md. Gerbang
  pra-push fail-closed (gagal = batal total): pola token GitHub
  (awalan + >= 20 karakter token sah), AIza (>= 10), sk- (>= 16),
  nama berkas token OAuth Garmin — penyebutan awalan polos TIDAK
  memicu (uji satuan bersih, modul lolos pindai dirinya sendiri).
  Pembuktian HANYA ke bare repo Git lokal sementara (awalan
  tests-hermetik-): jalan 1 main e0a3616f / state 2f29b886;
  jalan 2 main IDENTIK (tanpa komit baru) + state tetap tepat
  1 komit; suntikan github_pat_ DITOLAK exit 4 (status
  lolosPindaiToken=false, tanpa komit); jalur tanpa token ke
  remote GitHub = status "belum-terkonfigurasi" bersih exit 0;
  pulihkan_penuh.sh memulihkan ketiga basis data dengan
  integrity_check = ok. TIDAK ada push nyata ke github.com dan
  TIDAK ada token di mana pun; origin mirror = URL polos tanpa
  kredensial; pembantu GIT_ASKPASS dibangun di
  ~/.config/biolab_github/ (0700), berkas token TIDAK ada.
  Manifes: write-manifest resmi dijalankan, check-manifest
  exit 0, manifes tetap 193 berkas — entri CODE_FILES untuk
  github_backup.py BELUM ditambahkan karena deploy_tools.py
  berada di luar wewenang bagian ini (milik Orchestrator /
  Verification Gate ronde ini); perlu tindak lanjut pemiliknya.
BUKTI: hidden_files/d191g_bukti_jalan.log (hash 3 jalan +
  suntikan + belum-terkonfigurasi); hidden_files/
  d191g_bukti_pulih.log (integrity_check 3 basis data ok, raw
  1.305 berkas pulih, config identik); status_backup_github.json
  akhir {status: sukses, hashMain 87709411..., hashStateLengkap
  edf6e64f..., jumlahBerkas 2032, lolosPindaiToken: true,
  waktuPush 2026-12-06T15:25:44+07:00 ke bare lokal};
  mirror 380 MB (pipeline 23 MB + space 187 MB + .git 162 MB);
  produksi IDENTIK baseline Entri 138-G (4 SHA cocok).
TINDAK LANJUT: koordinator pelaksana -> (1) Verification Gate:
  tes hermetik Bagian 4 + penambahan pola pemindai di
  close_round_gate.py (jatahnya); (2) Orchestrator: kait Bagian 3
  + entri CODE_FILES github_backup.py di deploy_tools.py agar
  manifes menjadi 194 berkas; (3) temuan terbuka: folder audits/
  Space (tangkapan layar audit ±187 MB) ikut tercermin di main
  karena tidak ada di daftar pengecualian D191-G — keputusan
  mengecualikannya = keputusan user/pemilik.
BATAS TANGGAPAN: siklus kerja berikutnya koordinator
```

## 0. Rantai delegasi

- **Penanggung jawab: Data Ingestion** (agen penarik/penyimpan data — pemilik tarikan Garmin, state, dan basis data salinan; piagam `agents/data-ingestion.md`).
- **Pelaksana: saya, pelaksana teknis di bawah piagam Data Ingestion.**
- **Didelegasikan oleh: koordinator pelaksana ronde D191-G**, atas mandat koordinator utama, atas keputusan user TRI D191-G (2026-12-06 15:09 WIB, DECISIONS.md + Entri 138-G).
- **Wilayah kerja:** salinan `~/workspace/garmin_base_graph/` + mirror baru `~/workspace/github_mirror_biolab/` + pembacaan sumber Space salinan `~/workspace/ts-spaces/gayuh-biolab-graph/` (TIDAK ada tulisan apa pun ke folder Space; `app.db` hanya dibaca lewat API backup SQLite mode baca-saja sesuai otorisasi eksplisit D191-G). Produksi `~/workspace/garmin_base/` TIDAK disentuh (bukti SHA di Bagian 5).

Arti istilah saat pertama disebut: **mirror** = repo git lokal cerminan proyek; **bare repo** = repo git tanpa folder kerja, dipakai sebagai tujuan dorong (push) pembuktian lokal; **komit yatim (orphan)** = komit tanpa induk sehingga cabangnya selalu berisi tepat 1 komit; **fail-closed** = bila pemeriksaan gagal, seluruh proses dibatalkan (bukan diteruskan); **GIT_ASKPASS** = mekanisme git meminta sandi/token ke skrip pembantu, bukan dari URL atau kode; **integrity_check** = pemeriksaan keutuhan basis data SQLite oleh SQLite sendiri; **manifes** = `code_manifest.json`, daftar sidik SHA-256 resmi berkas kode.

## 1. Modul `github_backup.py` (398 baris, batas <= 400)

Isi sesuai mandat Bagian 1 + syarat gerbang Bagian 2:

- **Kunci eksklusif:** `.github_backup.lock` di direktori mirror, dikunci `flock` non-blok; proses kedua ditolak bersih (status `gagal`, exit 2; mode fail-soft exit 0). Berkas kunci masuk `.gitignore` mirror dan daftar pengecualian salin — tidak pernah terkomit.
- **Cabang main:** salin `pipeline/` (isi `garmin_base_graph/`) dan `space/` (sumber Space salinan) dengan pengecualian persis daftar D191-G: `node_modules/`, folder `*venv*`, `__pycache__/`, `.tmp*`, `.staging/`, `dist/`, `dist-cvm/`, `.space-build/`, `blobs/`, serta berkas state/biner (`*.db`, `snapshot.json`, `config.json`, `tanda_terima_muat.json`, `laporan_terbaru.json`, `sync_status.json`, `status_backup_github.json`, `chat_context.json`, berkas PDF, `raw/`, `vault/`, `.vault_key`, `code_manifest.json`, `tool_integrity.json`, `.github_backup.lock`). `shared_contracts.json` (kontrak bersama) TETAP masuk. Folder `~/.config` tidak pernah dicerminkan. Dua penyesuaian jujur di dalam kelas yang sama (dilaporkan terbuka): folder cache dependensi `.bun-cache/` dan folder hasil bangun `.space-build-cvm/` (awalan `.space-build*`) ikut dikecualikan — keduanya sekelas `node_modules/`/`.space-build/`; tanpa ini mirror membengkak 463 MB dan dorong lokal gagal kehabisan ruang (lihat Bagian 4). Berkas soket/FIFO runtime Space (`.harness/probe-ui/sock`) dilewati karena bukan berkas sumber dan tidak bisa disalin.
- **Komit main inkremental:** hanya bila ada perubahan ter-stage; pesan `backup main D191-G <tanggal jam> WIB` (label dibaca dari DECISIONS.md; cadangan: sync ID dari `sync_status.json`).
- **Cabang state-lengkap:** dirakit di folder kerja sementara terpisah (indeks git + worktree sementara; worktree main tidak diganggu), lalu `commit-tree` tanpa induk + `update-ref`; dorong `--force` HANYA cabang ini (main tidak pernah force). Isi (a)–(e) terbukti di Bagian 3.
- **Gerbang pindai token fail-closed:** sebelum komit cabang mana pun, semua berkas yang akan masuk komit dipindai: pola `ghp_` dan `github_pat_` (regex menuntut >= 20 karakter token sah sesudah awalan), `AIza` (>= 10), `sk-` (>= 16), serta nama berkas mengandung `garth`/`garmin_token`. Basis data/PDF/`config.json`/`.vault_key` dilewati isinya (diizinkan D191-G) tetapi nama berkas token tetap dilarang. Satu temuan = batal total, status `lolosPindaiToken=false`, exit 4.
- **Status:** `status_backup_github.json` di `garmin_base_graph/` berisi `{waktuPush, hashMain, hashStateLengkap, jumlahBerkas, lolosPindaiToken, status, pesan}` tanpa URL berkredensial — diperlakukan sebagai berkas state runtime sejajar `sync_status.json` (sama-sama tidak terdaftar di manifes kode).
- **Token:** pembantu askpass dibuat di `~/.config/biolab_github/askpass.sh` (folder + berkas 0700, di luar repo/mirror); berkas token `pat_token` TIDAK ada ronde ini. Remote https GitHub tanpa token = status `belum-terkonfigurasi` (bukan error keras; komit lokal tetap jadi). Timeout git internal 120 detik. CLI: `--mirror`, `--remote`, `--tanpa-push`, `--fail-soft`.

## 2. Bukti jalan (bare repo lokal sementara, awalan `tests-hermetik-`)

| Jalan | Hasil |
|---|---|
| Uji satuan pemindai + pecah | awalan polos: 0 temuan; 4 pola penuh + 2 nama OAuth: terdeteksi; modul sendiri: 0 temuan; `config.json` berisi pola pun dilewati (diizinkan); pecah 3 MB pada batas 2,5 MB -> 2 bagian 1.500.000 byte (< batas), gabungan identik SHA-256; berkas kecil tidak dipecah |
| Mirror uji, remote bawaan GitHub, tanpa token | exit 0, status `belum-terkonfigurasi`, komit lokal jadi (main + state), askpass terbuat 0700, `pat_token` tidak ada |
| Jalan 1 (mirror asli -> bare) | exit 0 `OK terkirim`: main `e0a3616f…`, state `2f29b886…`, 2.031 berkas; bare: main 1 komit, state 1 komit |
| Jalan 2 (tanpa perubahan) | exit 0: main **IDENTIK** `e0a3616f…` (tanpa komit baru); state bergulir hash baru, bare state tetap **tepat 1 komit** |
| Suntikan token `github_pat_…` | **exit 4 DIBATALKAN**, status `dibatalkan-pindai-token`, `lolosPindaiToken=false`, mirror uji **tanpa komit apa pun**; berkas suntikan dihapus sesudahnya |
| Jalan 3 (akhir, sesudah berkas bukti ronde dibuat) | exit 0: main `87709411…` (komit baru sah: +1 berkas bukti ronde), state `edf6e64f…`, 2.032 berkas; status akhir `sukses` |

## 3. Isi state-lengkap (dari pohon bare, jalan 2)

`.vault_key`; `CARA_DEPLOY_ULANG.md`; `pulihkan_penuh.sh`; `history.db`, `series.db`, `app.db` (salinan konsisten API backup); `config.json`, `snapshot.json`, `tanda_terima_muat.json`; `laporan/laporan_terbaru.json` + `Laporan_Mingguan_2026-12-06.pdf` (61.479 byte) + `Laporan_Bulanan_2026-12-06.pdf` (69.320) + `Doctor_Brief_2026-12-06.pdf` (52.054) mengikuti penunjuk `docs/laporan_contoh/laporan_terbaru.json`; `vault_terbaru/set-20261205-024400/` (6 berkas .enc + manifest); `raw_archive.tar.gz` satu berkas (raw ±35 MB, di bawah ambang pecah 90 MB sehingga tidak terpecah — logika pecahnya terbukti pada uji satuan).

**Bukti pulih:** ekspor kedua cabang dari bare -> `pulihkan_penuh.sh TARGET DIR_MAIN DIR_STATE` exit 0; `PRAGMA integrity_check` = **ok** untuk `history.db`, `series.db`, dan `app.db` hasil pulih; raw pulih 1.305 berkas; `config.json` pulih identik SHA-256 dengan sumber; 3 PDF + set vault pulih di tempatnya (log `hidden_files/d191g_bukti_pulih.log`).

## 4. Temuan selama pelaksanaan (jujur, tidak ditambal diam-diam)

1. **Soket runtime Space** `.harness/probe-ui/sock` membuat penyalinan gagal total pada jalan uji pertama (Errno 6). Diperbaiki di dalam wewenang modul: berkas soket/FIFO dilewati saat pencerminan (bukan berkas sumber).
2. **Cache `.bun-cache/` + hasil bangun `.space-build-cvm/`** (tidak tertulis eksplisit di daftar D191-G) membuat mirror 463 MB / 9.063 berkas dan dorong ke bare di /tmp gagal `No space left on device` (/tmp 512 MB sempat 100%). Keduanya sekelas pengecualian resmi (`node_modules/`, `.space-build/`), jadi dikecualikan lewat entri `.bun-cache` + awalan `.space-build*`; sesudahnya main = 2.031 berkas. /tmp dibersihkan HANYA lewat `python3 deploy_tools.py bersihkan-tmp` resmi (kembali 1%).
3. **Folder `audits/` Space ±187 MB** (tangkapan layar audit) tetap tercermin di main karena tidak ada di daftar pengecualian D191-G — tidak saya kecualikan diam-diam; keputusan ada di TINDAK LANJUT pesan ini. Akibatnya mirror total 380 MB (worktree ±218 MB + `.git` 162 MB); tidak ada berkas tunggal > 3,1 MB sehingga tidak melanggar batas 100 MB GitHub.
4. **Manifes belum memuat `github_backup.py`:** `write-manifest` resmi dijalankan (exit 0) dan `check-manifest` exit 0 sebelum & sesudah, tetapi manifes tetap 193 berkas karena daftar `CODE_FILES` hidup di `deploy_tools.py` yang dilarang saya ubah ronde ini. Pendaftaran penuh (193 -> 194 + sidik integritas perkakas) adalah tindak lanjut pemilik `deploy_tools.py`.

## 5. Isolasi

- Produksi `~/workspace/garmin_base/`: `snapshot.json 8f646a32…`, `history.db 25523adf…`, `config.json b9f71ac9…`, `code_manifest.json 1396c079…` — **identik baseline Entri 138-G**; hanya dibaca (SHA).
- Salinan: `snapshot.json e5ae9826…` (#87) + `config.json 1179c0e5…` (v12) tidak berubah; tidak ada sinkron ronde ini.
- `~/workspace/ts-spaces/` TIDAK ditulis: pencerminan hanya membaca; `app.db` hanya lewat API backup `mode=ro`.
- Tidak ada push nyata ke github.com; tidak ada token dibuat/diminta/disimpan di mana pun; origin mirror = `https://github.com/gayuhtriha/gayuh_personal_biolab.git` polos tanpa kredensial.
- Berkas Python yang disentuh hanya `github_backup.py` (baru, 398 baris); `deploy_tools.py`/`close_round_gate.py`/`sync.py` TIDAK diubah.

## 6. Pencatatan

- Run bagian ini dicatat ke RUN_LOG lewat `learning_cycle.py append` (run_id `d191g-bagian1-data-ingestion-20261206`, pesan MSG-GBG-20261206-011) diikuti regenerasi indeks pesan (`learning_cycle.py indeks-pesan`), sehingga baris MSG-GBG-20261206-011 tampil di `docs/learning/INDEKS_PESAN.md`.
