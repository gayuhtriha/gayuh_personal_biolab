# METRIK LATENSI PENJEMPUTAN TUGAS AGEN — W-05 (D135-G)

Pemilik: **Data Ingestion** (+ Orchestrator). Lahir dari audit ulang
sistem 2026-12-03 (W-05/E-24): insiden 07.22 membuktikan jeda
penjemputan bisa menjadi akar kegagalan (run manual sehat dibunuh
sweep 10 menit karena batasnya mencakup jeda ini), tetapi jeda itu
tidak pernah diukur. Dokumen ini adalah garis dasar tertulisnya.

## Definisi (dihitung kode, bukan perkiraan)

**Jeda penjemputan** = `sync.py mulai (sync_status.json startedAt)`
− `run dibuat (cap waktu pembuatan catatan run Space)`, dalam
detik. Kedua cap waktu sudah ada; yang baru adalah pencatatannya.

## Garis dasar terukur (2026-12-03)

Sumber: `docs/learning/PENJEMPUTAN.jsonl` (dijumlahkan dari
rekonstruksi inspeksi 7b7d562a — ID run + sync_status.json).

| Run | Dibuat | sync.py mulai | Jeda |
|---|---|---|---|
| sinkron-60 (manual user 07:22) | 07:22:29 | 07:30:13 | **464 detik** |
| sinkron-61 (coba ulang sweep) | 07:38:03 | 07:38:11 | **8 detik** |
| sinkron-62 (manual user 09:24) | 09:24:23 | 09:24:35 | **12 detik** |
| sinkron-63 (manual user 13:09) | 13:09:45 (±) | 13:09:52 | **7 detik** |

- n terukur = **4** (dua entri terakhir dibayar sebagai utang
  pencatatan pada D144-G dari catatan nyata yang ada: #62 dari
  registri run Space via diagnosis kepala-hantu 09:30; #63 dari
  panel user via diagnosis MSG-GBG-20261203-044 — detik persis
  pembuatan #63 tidak tersimpan di pipeline, jeda nyatanya ±8
  detik dari cap fraksional sync_log; keduanya dinyatakan apa
  adanya di field `sumber` PENJEMPUTAN.jsonl). Run #57–#59 tetap
  tidak dapat diukur mundur: cap pembuatan run hidup di catatan
  Space, bukan di pipeline. Garis dasar tumbuh dari pencatatan,
  bukan dikarang.
- Terburuk terukur **464 detik**; terbaik **7 detik** — varians
  besar, sesuai temuan audit.
- **Ambang peringatan: 180 detik** (usulan audit, dari config
  cek-substrat `AMBANG_PENJEMPUTAN_DETIK`). Pada garis dasar ini,
  1 dari 4 run melewatinya (sinkron-60).
- Catatan #63: jeda jemputnya sehat (7 detik) — kegagalannya
  bukan di penjemputan melainkan di langkah muat sesudah terbit
  (run ditutup tanpa muat; E-21 aktif, diagnosis
  MSG-GBG-20261203-044). Penjemputan terukur ≠ run tuntas;
  penutup run kini juga memeriksa tanda terima muat (lihat
  daftar periksa penutup run, SISTEM_MULTIAGEN.md Bagian 2.1).

## Pencatatan ke depan (mekanisme)

1. Agen pelaksana run sinkron (yang memegang kedua cap waktu)
   mencatat setiap run selesai dengan:
   `python3 learning_cycle.py catat-penjemputan --json
   '{"run_id": "sinkron-N", "dibuat_pada": "<ISO pembuatan run>",
   "sync_mulai_pada": "<ISO startedAt sync_status>"}'`
   — jeda dihitung kode dari kedua cap waktu. Pencatatan ini
   adalah **butir 1 daftar periksa penutup run** di
   `docs/SISTEM_MULTIAGEN.md` Bagian 2.1 (D144-G): kewajiban
   terdokumentasi agen pelaksana, bukan mengandalkan ingatan —
   utang #62/#63 terjadi justru karena ia sebelumnya hanya
   berupa mekanisme tanpa daftar periksa.
2. `learning_cycle.py cek-substrat` (dipanggil otomatis di akhir
   run oleh kait SI-11) melaporkan pengukuran terakhir dan
   menembakkan **PERINGATAN PENJEMPUTAN-LAMBAT (W-05)** bila jeda
   terakhir > 180 detik.
3. Penampilan di Diagnostik Space (lewat view-model status yang
   sudah ada) adalah tindak lanjut ronde Space biasa — bukan
   bagian ronde ini.

## Kenapa ini penting (jejak insiden)

Seluruh rantai run Space bergantung pada penjemputan ini:
run dibuat → agen dijemput → sync.py berjalan → hasil dimuat.
Sweep D132-G membuat sistem *toleran* terhadap jeda besar
(run tidak lagi dibunuh saat pipeline terbukti hidup), tetapi
toleran bukan terukur — metrik ini yang membuat jeda terlihat
sebelum menjadi insiden berikutnya.
