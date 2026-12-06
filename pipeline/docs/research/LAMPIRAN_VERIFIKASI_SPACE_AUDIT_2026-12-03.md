# LAMPIRAN — Tugas Verifikasi Space-Internal (Audit Ulang Sistem 2026-12-03)

- **Pemilik:** Frontend QA UI/UX (dengan Verification Gate).
- **Untuk:** agen induk — diteruskan lewat jalur artefak (inspect/edit) atas nama Frontend QA, karena tugas-tugas ini memerlukan bukti segar dari DALAM artefak live `gayuh-biolab-graph` yang tidak dapat dihasilkan dari berkas pipeline.
- **Latar:** audit ulang sistem W-02/W-08 — bukti Space selama ini berasal dari sandbox yang keadaan tersimpannya menyimpang dari store live user (E-11, E-22).

## Tugas

1. **Uji ujung-ke-ujung jalur muat-hasil (penutup W-02/E-21).** Ciptakan keadaan run basi terkendali di artefak live (run sinkron yang melewati batas sweep padahal sync_status pipeline memuat hasil sukses lebih baru dari snapshot tersimpan), biarkan sweep + coba ulang muat-hasil bekerja, dan buktikan: (a) run asal tidak dibunuh selama pipeline terbukti hidup; (b) run coba ulang MEMUAT snapshot terbit lewat saveSnapshotByRef dengan runId-nya (bukan menjalankan sync.py dari nol); (c) header menampilkan keadaan "hasil sinkron #N belum termuat di aplikasi" selama jendela itu; (d) snapshot yang tampil sesudahnya persis hash/byte yang diterbitkan pipeline. Catat hasilnya sebagai bukti penutup E-21 (naikkan status pengawal E-21 di registri bila lulus; laporkan apa adanya bila gagal).
2. **Konfirmasi sakelar D131-G pada artefak live.** Buktikan dari dalam artefak (bukan sandbox) bahwa flag PEMICU_SINKRON_OTOMATIS_SAAT_DIBUKA efektif mati di build live: memuat dashboard dengan blok followup snapshot menyatakan perlu=true TIDAK membuat run apa pun; dan label atribusi run #59 terbaca "otomatis — susulan pagi saat dibuka" di Diagnostik live.
3. **Konfirmasi keadaan Diagnostik live pasca-#61.** Hasil tes pipeline tersimpan di Diagnostik live harus membaca 145 PASS / 0 FAIL (hasil #61) dan ringkasan sinkron terakhir = #61 LULUS selesai 07:45 WIB; laporkan bila yang tampil masih keadaan #59.
4. **Metrik jeda penjemputan (bahan W-05).** Dari catatan run live, hitung jeda pembuatan-run → mulai-sync untuk run-run 3 Des (07.22 manual, 07.38 coba ulang, 01.21 susulan) dan laporkan angkanya apa adanya sebagai garis dasar metrik W-05.
5. **Garis dasar visual (E-11, lanjutan SI-04).** Pada ronde UI berikutnya, potret garis dasar tab Dashboard + Tren & Aktivitas dari alur pembangunan artefak dan simpan ke `docs/qa-baseline-2026-12-03/` di garmin_base_graph untuk perbandingan antar-ronde.

## Batas

- Jangan mengubah logika sweep, fencing, atau sakelar dalam tugas verifikasi ini — tugas ini membuktikan perilaku, bukan memperbaikinya. Temuan menyimpang dilaporkan sebagai FAIL jujur ke Verification Gate lewat agen induk.
- Keadaan yang dibuat untuk tugas 1 harus dibersihkan/ditutup rapi sesudahnya (tidak meninggalkan run yatim baru).
