# Pesan Protokol D186-G — Diagnostics Supervisor (pelaksana teknis)

PESAN AGEN | ID: MSG-GBG-20261205-010 | REF: MSG-GBG-20261205-008
DARI: diagnostics-supervisor
KE: orchestrator
JENIS: LEARNING_SHARE
TOPIK: diagnostik:probe-runtime-hidup-penutup-e31-d186g
PRIORITAS: tinggi
ISI: E-31 TERTUTUP PENUH dengan pengawal mesin. Keputusan user D186-G (17:37 WIB) MENOLAK Opsi A — tests/spaceSuite.ts 9.267 baris tetap di luar bundel produksi — dan memilih jalan ketiga: probe runtime hidup yang ramping + kejujuran Diagnostik. Perilaku palsu runSpaceTests dihapus (tidak ada lagi run kosong karangan bercap waktu baru; bila kosong, run null + catatan jujur; bila ada arsip, dikembalikan apa adanya dengan label arsip). Modul probe hidup server/src/domains/liveRuntimeProbe.ts (237 baris) memeriksa 4 hal segar di runtime Space — basis data, snapshot v9, ketiga PDF laporan, kontrak bersama — dan action baru runLiveRuntimeProbe ({}) menyimpan hasil + ranAt nyata ke Diagnostik di bawah field baru liveProbe, tanpa menimpa spaceRun arsip. Tes bun test baru tests/liveRuntimeProbe.test.ts 7/7 PASS: ranAt segar (lebih baru dari awal tes, berbeda antar dua pemanggilan) dan mutasi negatif (penunjuk PDF dirusak, snapshot dirusak, kontrak dirusak) semuanya DITOLAK dengan FAIL pada cek yang bersangkutan. Suite penuh bun test 60/60 PASS, tsc server+klien exit 0. Produksi tidak disentuh. Sisa di luar bagian ini: tombol pemicu + label jujur tab Diagnostik + notifikasi libC28.tsx:57 (Frontend QA, paralel) dan verifikasi hidup pasca-terbit — picu probe di Space terbit (penutup ronde, D186-G Bagian 3b).
BUKTI: server/src/domains/liveRuntimeProbe.ts (237 baris, baru); server/src/domains/diagnostics.ts (handler runSpaceTests jujur + action runLiveRuntimeProbe + getDiagnostics meneruskan liveProbe; 443 baris); server/src/lib/libS19.ts (liveProbeShape/liveProbeCheckShape + runSpaceTestsResponse boleh null + catatan); server/src/lib/libS20.ts (DiagnosticsPayload.liveProbe + EMPTY_DIAGNOSTICS); server/src/lib/libS21.ts (baca/tulis liveProbe); tests/liveRuntimeProbe.test.ts (7 tes, 7/7 PASS); docs/learning/ERROR_REGISTRY.json + .md (E-31 parsial -> penuh); bun test penuh 60/60 PASS (39 baseline + 7 probe baru + 14 Frontend QA D186-G paralel); tsc server+klien exit 0.
TINDAK LANJUT: (1) Koordinator: nyatakan D186-G Bagian 1 SELESAI di pihak Diagnostics Supervisor; teruskan ke penutup ronde untuk penerbitan Space + pemicuan probe hidup di Space terbit (D186-G Bagian 3b) — bukti segar AG65/AG68 runtime yang sesungguhnya baru ada sesudah langkah itu. (2) Frontend QA (paralel): action runLiveRuntimeProbe ({}) sudah terdaftar dan siap dipanggil tombol "Cek Kesehatan Runtime Space (Hidup)" di tab Diagnostik; hasil terakhir dibaca lewat getDiagnostics.liveProbe {ranAt, checks, lulus}; label jujur "Cek Kesehatan Runtime Space (Hidup)" vs "Suite Uji Sumber & Pipeline (bun test + deploy gate)" + perbaikan notifikasi libC28.tsx:57 tetap di tangan Frontend QA. (3) Verification Gate (penutup): gerbang deploy + close_round_gate atas keadaan akhir ronde; manifes pipeline tidak berubah (tidak ada berkas pipeline yang disentuh bagian ini).
BATAS TANGGAPAN: siklus kerja berikutnya penerima

## Lampiran — jawaban empat butir tugas (bahasa awam)

Istilah: D186-G = keputusan ronde ini (penutupan mekanis E-31 + perapihan 3 detail kecil); E-31 = catatan kesalahan "tidak ada pemicu segar Diagnostik Space" (WP-5/D174-G memindah suite tes ke tests/ + bun test tanpa meninggalkan pemicu segar); Opsi A = mengembalikan eksekusi suite tes ke server (ditolak user); AG65/AG68 = tes tampilan kartu Laporan PDF (AG65: label + glosarium; AG68: unduhan PDF sungguhan end-to-end); S04 = tes "tombol Jalankan ulang tes pipeline pernah dipicu dari Space"; runSpaceTests = action "jalankan tes Space" (yang ternyata hanya pembaca arsip); spaceRun = catatan run tes Space tersimpan (arsip 4 Des 11:03 WIB, 114 PASS / 1 WARN S04 / 0 FAIL); liveProbe = hasil Cek Kesehatan Runtime Space (Hidup) terakhir; ranAt = cap waktu kapan pemeriksaan benar-benar dijalankan; mutasi negatif = sengaja merusak data (penunjuk/snapshot/kontrak) untuk membuktikan pemeriksa menolaknya, bukan meloloskannya.

### (1) Perilaku palsu runSpaceTests sudah dihapus

`server/src/domains/diagnostics.ts` (handler runSpaceTests, akhir berkas). Dulu (WP-5): `const run = diag.spaceRun ?? { ranAt: <sekarang>, durationMs: 0, results: [] }` — bila belum ada run tersimpan, ia mengarang run kosong bercap waktu baru, seolah tes baru saja berjalan. Kini:

- Bila ada arsip: dikembalikan apa adanya + `catatan` yang menghitung ulang PASS/WARN/FAIL dari run tersimpan dan menyatakan eksplisit "Arsip terakhir — BUKAN hasil baru: dijalankan <ranAt> (… lulus / … peringatan / … gagal). Action ini hanya membaca arsip tersimpan; suite tes Space tidak dieksekusi di server sejak WP-5/D174-G."
- Bila kosong: `run: null` + catatan "Belum ada run tes Space tersimpan — belum pernah ada hasil tes Space di Space ini. Action ini hanya membaca arsip, bukan menjalankan tes."
- Respons action berubah (`server/src/lib/libS19.ts`): `{ ok: true, run: spaceRunShape.nullable(), catatan: z.string().nullable() }` — run boleh null. Klien tidak mengakses `run` dari hasil action ini (libC28.tsx hanya memakai onSuccess untuk notifikasi + muat ulang), jadi perubahan bentuk ini aman untuk tsc klien (terbukti: tsc klien exit 0).
- Deskripsi action diperbaiki di kalimat pertama: "HANYA membaca arsip run tes Space terakhir (BUKAN pemicu …)".
- Penjaga sumber di bun test (`tests/liveRuntimeProbe.test.ts`, tes penjaga kejujuran): ungkapan karangan persis `{ ranAt: new Date().toISOString(), durationMs: 0, results: [] }` tidak boleh muncul lagi di diagnostics.ts — bila seseorang mengembalikannya, tes gagal.

### (2) Modul probe runtime hidup — apa yang diperiksa, dari mana datanya

`server/src/domains/liveRuntimeProbe.ts` — 237 baris (batas 250). Dieksekusi segar di dalam konteks runtime Space setiap kali action dipicu (bukan dari arsip). Empat cek, masing-masing mengembalikan status PASS/FAIL/WARN + detail bahasa awam; satu FAIL membuat `lulus: false` secara jujur:

| Cek | Yang diperiksa | Jalur baca yang dipakai ulang |
|---|---|---|
| `db` — Basis data aplikasi (app.db) | daily_health ada barisnya + rentang tanggalnya sama dengan rentang snapshot; snapshot_meta ada; diagnostics, layers, insights ada | `ctx.db` (pola getDashboard: select snapshotMeta/dailyHealth/layers/insights/diagnostics) |
| `snapshot` — Snapshot kesehatan v9 yang termuat | schemaVersion 9 (pin FIKSTUR_KONTRAK), tepat 61 kunci tingkat atas, semua blok wajib lolos fikstur (masalahSnapshotTerhadapFikstur), blok perangkat ada + ID perangkat terisi + status terisi, dan yang termuat di app.db sama dengan berkas (skema + rentang + asOf) | `readGarminFile("snapshot")` + `snapshotMeta` dari app.db + `snapshotAsOf` Diagnostik |
| `laporan` — Laporan PDF (penunjuk vs berkas) | Ketiga format (Laporan 7 Hari, Laporan Sebulan, Ringkasan Dokter) terbaca lewat readReportPdf; byte > 0; SHA-256 berbentuk 64 hex; isi diawali magic %PDF-; nama berkas + tanggal batas data + nomor sinkron dari penunjuk sah. Perbandingan byte/SHA-vs-penunjuk dikerjakan handler readReportPdf yang sama dengan AG68 (ia menolak penunjuk basi/rusak dengan pesan sebabnya) — probe memeriksa hasil penolakan itu + magic + bentuk SHA. Nomor sinkron yang berbeda antar format = WARN, bukan FAIL. | `readReportPdf` per format (privileged, sama seperti AG68) |
| `kontrak` — Kontrak bersama (sharedContracts) | versiKontrak berkas pipeline sama dengan versiKontrak kontrak bawaan Space (v1) | `readGarminFile("sharedContracts")` + `SHARED_CONTRACTS` bawaan server |

Penilai murni (`nilaiCekDb/nilaiCekSnapshot/nilaiCekLaporan/nilaiCekKontrak`) dipisah dari pengumpul (`kumpulkanMasukanProbe`) supaya bun test bisa menilai masukan apa pun tanpa konteks runtime. Modul tidak pernah melempar: kegagalan baca apa pun menjadi cek FAIL beralasan, supaya action selalu menyimpan bukti, bukan gagal diam.

### (3) Action pemicu + penyimpanan (kontrak tetap untuk Frontend QA)

- **Nama action:** `runLiveRuntimeProbe` — terdaftar di `server/src/domains/diagnostics.ts` (di dalam `diagnosticsActions`, jadi otomatis masuk `Actions` lewat barrel `server/src/actions.ts`).
- **Argumen:** `{}` (tanpa argumen).
- **Kontrak privileged yang dideklarasikan:** `readGarminFile` + `readReportPdf` (keduanya sudah ada; tidak ada kontrak baru).
- **Yang dikembalikan:** `{ ok: true, ranAt: "<ISO>", checks: [{ id, nama, status, detail }] }` — `id` tepat `db`, `snapshot`, `laporan`, `kontrak`; `ranAt` = `new Date().toISOString()` pada saat penilaian (cap waktu nyata, bukan dari arsip).
- **Yang disimpan:** hasil lengkap `{ ranAt, checks, lulus }` ke Diagnostik di bawah field BARU `liveProbe` — lewat `writeDiagnostics(ctx, { liveProbe: hasil })` yang kini mendukung tambalan field itu (`server/src/lib/libS21.ts` + tipe di `libS20.ts` + `EMPTY_DIAGNOSTICS`). Field `spaceRun` (arsip suite AG) TIDAK disentuh. `getDiagnostics` kini juga meneruskan `liveProbe` (null bila probe belum pernah dipicu) agar tab Diagnostik bisa menampilkannya — Frontend QA membaca `getDiagnostics.liveProbe`.
- **Harapan sesudah pemicuan di Space terbit (D186-G Bagian 3b):** `ranAt` bertanggal 5 Des 2026 sesudah penerbitan; keempat cek PASS atas keadaan #82 (basis data 14 baris 22 Nov–5 Des 2026; snapshot v9 61 kunci, perangkat ID 3474922726; ketiga PDF 61.091/69.227/52.002 byte, sync #82, data s/d 2026-12-04; kontrak v1 selaras); `lulus: true`. Bila satu cek FAIL, itu FAIL yang jujur dan harus diselidiki, bukan ditutupi.

### (4) Tes bun test probe — bukti ranAt segar + mutasi negatif

`tests/liveRuntimeProbe.test.ts` (209 baris) — **7/7 PASS**. Masukan dirakit dari berkas hidup saat tes berjalan (snapshot.json, penunjuk + ketiga PDF nyata, shared_contracts.json — dinamis seperti AG68, tanpa konstanta beku set #82):

- **(a) ranAt segar:** dua pemanggilan `jalankanProbeDariMasukan` atas masukan sehat — `ranAt` pertama lebih baru dari awal tes, `ranAt` kedua lebih baru dari yang pertama (jeda 15 ms); urutan id cek persis `db, snapshot, laporan, kontrak`.
- **Masukan sehat:** keempat cek PASS + `lulus: true` atas keadaan hidup #82 (detail snapshot memuat "61 kunci"; detail laporan memuat "Ketiga PDF terbaca").
- **(b) Mutasi negatif laporan (5 kasus, semua FAIL):** penunjuk byte salah (handler menolak "ukuran berkas laporan tidak cocok dengan penunjuk") → FAIL + `lulus: false`; penunjuk SHA salah ("sha256 berkas laporan tidak cocok dengan penunjuk") → FAIL; berkas tak terbaca → FAIL; isi bukan PDF walau `ok: true` (pertahanan berlapis penilai: magic %PDF-) → FAIL; SHA tidak berbentuk 64 hex → FAIL.
- **(b) Mutasi negatif snapshot (5 kasus, semua FAIL):** schemaVersion 8 → FAIL; satu kunci dihapus (61 → 60) → FAIL; blok perangkat dihapus → FAIL; device_id dikosongkan → FAIL; snapshot tak terbaca → FAIL.
- **(b) Mutasi negatif kontrak (3 kasus, semua FAIL):** versiKontrak 99 → FAIL; tanpa versiKontrak → FAIL; kontrak tak terbaca → FAIL.
- **Ujung-ke-ujung handler privileged:** `readReportPdf` dipanggil langsung untuk ketiga format — `ok: true`, byte cocok penunjuk (61.091/69.227/52.002), SHA cocok penunjuk, base64 diawali `JVBERi0` (%PDF-), berkas/data_sampai/sync_id cocok penunjuk (sync #82).
- **Penjaga kejujuran E-31 (pindai sumber):** pola karangan run kosong hilang dari diagnostics.ts; `runLiveRuntimeProbe` terdaftar; penolakan byte/SHA-vs-penunjuk terkunci di privileged.ts; batas baris terjaga (liveRuntimeProbe.ts 237 ≤ 250; diagnostics.ts 443, libS19.ts 347, libS20.ts 572, libS21.ts 553 — semua < 600).

**Angka akhir ronde bagian ini:** bun test penuh **60/60 PASS** (39 baseline + 7 probe baru + 14 Frontend QA D186-G yang mendarat paralel di `tests/d186bagian1-2.test.tsx` + `tests/d186lintasan.test.tsx`); **tsc server + klien exit 0**. Baseline sebelum perubahan: bun test 39/39, tsc exit 0 — tidak ada regresi.

**Batas kejujuran tes:** masukan `db` dirakit dari snapshot.json (berkas yang sama yang dipersist saveSnapshotByRef ke daily_health/snapshot_meta) dan keberadaan baris Diagnostik dibuktikan simpanan spaceRun hidup (MSG-GBG-20261205-008); pembacaan app.db yang sebenarnya hanya terjadi saat action berjalan di Space terbit. Tes ini menjaga logika penilai + kesegaran ranAt + penolakan mutasi, bukan isi app.db. **Catatan untuk penutup:** bukti bahwa probe LULUS di runtime hidup (bukan hanya di bun test) baru ada sesudah Space diterbitkan dan probe dipicu di sana — langkah D186-G Bagian 3b, di luar bagian ini.

**Yang TIDAK disentuh bagian ini:** produksi `~/workspace/garmin_base/` dan Space produksi (SHA snapshot/history.db produksi tidak berubah — diverifikasi di laporan akhir); `tests/spaceSuite.ts` hanya dibaca (tidak dimasukkan ke bundel, tidak diubah); tidak ada berkas pipeline yang diubah sehingga `code_manifest.json` tidak berubah; app.db Space tidak dibaca/ditulis langsung (hanya lewat jalur server yang sudah ada; tes bun test hanya membaca berkas pipeline dari disk, tidak menyentuh app.db).

## Rantai delegasi

Koordinator Muse (agen induk) -> Diagnostics Supervisor (agen pengawas diagnostik — pemilik substrat diagnostik) -> pelaksana teknis atas nama Diagnostics Supervisor (subagen ini). Pekerjaan server + tes + registri E-31 oleh pelaksana di bawah piagam Diagnostics Supervisor; label/notifikasi/tombol tab Diagnostik oleh Frontend QA (paralel); penutupan gerbang oleh Verification Gate. Pesan ini: MSG-GBG-20261205-010 (menjawab MSG-GBG-20261205-008 yang membuka kebutuhan keputusan pemicu segar; keputusan D186-G menjawabnya dengan menolak Opsi A).
