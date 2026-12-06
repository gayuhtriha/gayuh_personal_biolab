# Tindak Lanjut SI-29 — Blok Tes Keluar dari Snapshot (D143-G)

Rantai terakhir bundel D142-G. Pemilik: **Orchestrator + Data Ingestion**;
pelaksana: koordinator pelaksana di bawah piagamnya; koordinator akhir:
Muse agen induk (D133-G). Prasyarat terpenuhi: tahap Space selesai dan
peralihan Diagnostik ke berkas pendamping terverifikasi aktif (AG79 5/5 —
pendamping nyata terbaca, keadaan tersimpan bersumber "pendamping" secara
konsisten; fallback jujur ke blok snapshot tetap ada di Space). Cadangan
pra-ronde: `garmin_base_graph_backup_si29_pre/` (1.411 berkas, SHA256SUMS
terverifikasi OK). Produksi tidak disentuh; tanpa sinkron; snapshot
tersimpan TIDAK dibangun ulang — perubahan berlaku mulai pembangunan
snapshot resmi berikutnya.

## 1. Inventaris konsumen blok `pipelineTests` (per kunci)

Blok di snapshot #62: 296.773 byte sebagai berkas payload; 286.909 byte
terserialisasi di dalam snapshot (sesudah kamus endpoints D31). Isi blok
terbukti identik (`==`) dengan berkas pendamping `tests_payload.json`.

| Kunci | Byte* | Konsumen | Sumber pengganti (bukti) |
|---|---|---|---|
| `results` | 269.949 | Diagnostik Space; `learning_cycle.catat_run_sinkron` (hitungan PASS/FAIL RUN_LOG) | Pendamping (identik); Diagnostik sudah membaca pendamping (AG79); learning_cycle dialihkan ke pendamping ronde ini |
| `historyDigest` | 2.027 | Diagnostik Space (cek silang layers) | Pendamping (identik) |
| `completenessDigest` | 951 | Diagnostik Space | Pendamping (identik) |
| `monthlyAggregates` | 543 | Diagnostik Space (cek silang) | Pendamping (identik) |
| `allTimeRecords` | 1.081 | Diagnostik Space | Pendamping (identik); `layers.allTimeRecords` di snapshot juga identik |
| `historyRange` | 129 | Diagnostik Space | Pendamping (identik); `layers.historyRange` di snapshot juga identik |
| `completenessSummary` | 4.375 | Space: sumber cadangan Diagnostik (actions.ts:9460, analisis SI-28(e)) | Kunci top-level `completenessSummary` di snapshot yang sama IDENTIK (`==`) + pendamping |
| `keyInfo` | 47 | Diagnostik | Kunci top-level `keyInfo` identik (`==`, disuntikkan sync.py dari payload yang sama) + pendamping |
| `syncGate` | 4 (null) | — (payload dibangun sebelum vonis gerbang) | Vonis resmi: top-level `syncGate` di snapshot + `sync_status.json` |
| `ranAt`/`runner`/`referenceDate`/`durationMs` | ±90 | Metadata Diagnostik | Pendamping (identik) |
| **`syncLog`** | **7.196** | **Space jalur muat-hasil (actions.ts 8673, 10859, 11283 — domain E-21)** | Pendamping memuatnya verbatim; top-level `syncLog` memuat 20 baris yang sama dalam keadaan FINAL (blok justru basi: entri run berjalan masih "berjalan"). **Namun** pembacaan persis pada jalur kunci `pipelineTests.syncLog` oleh jalur muat-hasil tidak terverifikasi pasca-tahap-Space → **DIPERTAHANKAN** (lihat §2) |

*Byte = serialisasi JSON ringkas per kunci di dalam snapshot #62.

Konsumen internal pipeline (semua terinventaris, tidak ada yang putus):

- **Gerbang sync.py** membaca `payload["results"]` langsung dari berkas
  payload fase tes (bukan dari blok snapshot) — tidak pernah bergantung
  pada blok; tidak berubah.
- **`schema_contract.validate_snapshot`**: dua titik kondisional
  (salinan syncLog untuk cek kamus endpoints; cek tipe `results`) —
  keduanya `if isinstance(...)`; absen/ramping/warisan semuanya sah
  (terbukti §4). Hanya komentar penjelas yang ditambah.
- **`build_snapshot.apply_endpoint_dictionary`**: kondisional atas
  `pipelineTests.syncLog` — tetap bekerja pada bentuk ramping (dikunci
  T129(c)).
- **`learning_cycle.catat_run_sinkron`** (SI-11): membaca
  `snapshot.pipelineTests.results` → dialihkan ke helper
  `_hasil_tes_untuk_log()` (pendamping dulu, fallback blok warisan).
- **`tests_pipeline.py --write-snapshot`** (jalur manual operator):
  dulu menanam payload utuh ke snapshot tersimpan → kini menerbitkan
  payload ke berkas pendamping (nama bendera dipertahankan).

## 2. Yang dikeluarkan vs yang dipertahankan

- **Dikeluarkan** dari snapshot terbit: seluruh muatan hasil tes
  (semua kunci pada tabel §1 kecuali `syncLog`). `sync.py` tetap
  menjalankan tes + gerbang persis seperti sekarang — yang berhenti
  hanya PENANAMAN hasilnya ke snapshot. `tests_payload.json` tetap
  terbit pada langkah promosi yang sama sebagai satu-satunya sumber
  hasil tes.
- **Dipertahankan**: blok ramping `pipelineTests = {"syncLog": [...]}`
  (7.208 byte terserialisasi, 2,5% dari blok lama). Alasan: jalur
  muat-hasil Space (domain E-21, penjaga insiden W-02/D132-G) membaca
  `pipelineTests.syncLog` pada jalur kunci persis itu; tahap Space
  memverifikasi peralihan Diagnostik, bukan jalur muat-hasil — memutus
  jalur yang terbukti menyelamatkan sinkron #60/#61 demi ±7 KB tidak
  sebanding. Bentuk ramping disuntikkan konsisten oleh kedua jalur
  bangun (inject sync.py + jalur mandiri build_snapshot.py).

## 3. Perubahan kode

- `sync.py`: inject `pipelineTests` → `{"syncLog": payload.syncLog}`;
  komentar SI-29 diperbarui (pendamping = satu-satunya sumber);
  `berkasPendampingTes.sumber` diperbarui.
- `build_snapshot.py`: jalur mandiri menanam bentuk ramping yang sama.
- `learning_cycle.py`: konstanta `PENDAMPING_TES` + helper
  `_hasil_tes_untuk_log()`; `catat_run_sinkron` memakainya.
- `tests_pipeline.py`: `--write-snapshot` → tulis pendamping;
  T128(b) direvisi mengunci keadaan akhir D143-G (penyelarasan
  tercatat, gigi dipertahankan: konsistensi pendamping↔snapshot
  mengikuti bentuk blok); **T129 baru** mengunci validasi tiga
  bentuk + gerbang-dari-payload + promosi ramping + konsumen +
  susut ukuran.
- `schema_contract.py`: tanpa perubahan fungsional (sudah
  kondisional); komentar penjelas D143-G di dua titik.
- Manifes kode ditulis ulang + check OK (53 berkas).

## 4. Bukti ukuran (snapshot pembanding setara #62, di luar jalur resmi)

Dibangun dari salinan snapshot #62 di direktori temp; snapshot
tersimpan tidak disentuh (terverifikasi utuh 751.698 byte sesudahnya):

| Tahap | Ukuran |
|---|---|
| #62 tersimpan apa adanya | 751.698 byte |
| + SI-30 seri per-aktivitas (sudah di kode sejak D142-G) | 565.262 byte |
| + D143-G blok tes ramping (ronde ini) | **285.561 byte** |

Blok `pipelineTests` sendiri: 286.909 → 7.208 byte (−279.701; −97,5%).
Total dari #62: −466.137 byte (−62,0%). Snapshot pembanding lolos
validasi kontrak penuh: 0 pelanggaran.

## 5. Verifikasi

- Suite keadaan: **162/162 PASS** (161 lama + T129; T128 hasil revisi
  PASS), 0 FAIL, 0 WARN.
- Hermetik: **6/6 PASS**. Laporan: **15/15 PASS** (python sistem +
  venv laporan).
- py_compile bersih pada 5 berkas suntingan; manifes 53 berkas OK.
- Gerbang sinkron tetap menilai dari payload fase tes (dikunci
  T129(b) termasuk simulasi `decide_and_promote`).

## Arsip pesan MSG-GBG

### MSG-GBG-20261203-042
- DARI: Orchestrator + Data Ingestion · KE: semua agen · JENIS: LEARNING_SHARE
- TOPIK: SI-29 SELESAI PENUH — blok tes keluar dari snapshot (D143-G)
- ISI: Inventaris konsumen per kunci selesai: seluruh muatan hasil tes
  keluar dari snapshot terbit; satu-satunya sumber hasil tes kini
  tests_payload.json (Diagnostik Space sudah membacanya — AG79).
  Dipertahankan blok ramping pipelineTests {syncLog} (7.208 byte)
  untuk jalur muat-hasil Space (E-21) yang membaca jalur kunci itu —
  peralihannya tidak terverifikasi, jangan putus demi ukuran.
  learning_cycle dialihkan ke pendamping (fallback blok warisan);
  --write-snapshot menerbitkan pendamping. Bukti pembanding setara
  #62: 565.262 → 285.561 byte; blok 286.909 → 7.208 byte; validasi
  0 pelanggaran pada tiga bentuk (penuh/tanpa/ramping).
- BUKTI: dokumen ini §1–5; T128(b) revisi + T129 PASS; suite
  162/162, hermetik 6/6, laporan 15/15; manifes OK.
- TINDAK LANJUT: bentuk ramping tiba di snapshot tersimpan lewat
  sinkron resmi berikutnya; peninjauan ulang kebutuhan {syncLog}
  hanya bila jalur muat-hasil Space terverifikasi membaca sumber
  lain (keputusan ronde Space tersendiri).
