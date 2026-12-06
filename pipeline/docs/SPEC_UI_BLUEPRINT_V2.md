# SPEC UI — Program Blueprint v2.0 (Space salinan gayuh-biolab-graph)

Satu ronde edit Space terpadu sesudah semua blok pipeline siap.
Bahasa awam, kartu ramping (judul + satu baris ringkas + angka kunci
menonjol, rincian di expander), tema Glass/OLED/gradien animasi yang
berlaku, kontras ≥ 4,5:1, QA Mode Pengguna desktop + HP 390px.

## Kartu baru / berubah per blok snapshot

1. **Kesiapan Hari Ini** (blok `kesiapan`) — Dashboard, lapisan 1.
   Angka besar: skor 0–100 + chip zona (Hijau/Kuning/Merah diterjemahkan
   awam: "Siap beraktivitas" / "Sedang — atur beban" / "Pulih dulu").
   Satu baris alasan dari blok. Expander: rincian 5 komponen dengan
   penjelasan awam per komponen (Daya tahan malam/HRV, Detak istirahat,
   Napas, Tidur, Beban latihan), bobotnya, dan catatan bila batas
   pengaman aktif ("skor ditahan rendah karena tidur semalam sangat
   kurang") + label keyakinan. Bila status belum cukup data: tampilkan
   teks blok apa adanya, tanpa angka karangan.
2. **Beban Latihan** (blok `bebanLatihan`) — Dashboard lapisan 2 atau
   Tren & Aktivitas. Angka kunci: beban hari ini (TRIMP) + Form (TSB)
   dengan kata awam ("Segar" / "Seimbang" / "Lelah menumpuk" mengikuti
   tanda TSB). Expander: grafik 28 hari seri TRIMP, ATL/CTL dijelaskan
   awam ("beban 7 hari" / "kebugaran dasar 42 hari"), ACWR versi TRIMP
   DIBERI LABEL METODE yang membedakan dari ACWR lama, fokus beban
   4 minggu (rendah/tinggi/anaerobik dalam menit), daftar sesi tanpa
   detak jantung.
3. **Pelatih Tidur** (blok `pelatihTidur`) — Dashboard lapisan 2.
   Baris kunci: "Target tidur malam ini 21:13" + kebutuhan jam.
   Expander: rincian kebutuhan (dasar + beban + pelunasan utang),
   utang 7 hari berlabel "rumus pelatih tidur" (dibedakan dari kartu
   rentang utang yang sudah ada — kartu lama TIDAK berubah), jalur
   bertahap 15 menit/pekan, konsistensi, titik terendah detak malam
   (HR nadir), titik tengah tidur, laju isi ulang Body Battery.
4. **Brief Malam** (blok `briefMalam`, Gelombang B) — kartu ringkas
   di Dashboard: baris-baris berlabel sumber dari blok, apa adanya.
5. **Konteks Hidup** (blok `konteksHidup`, Gelombang B) — satu baris
   halus di Dashboard bila ada saran tag/kandidat pulih; tidak tampil
   mengganggu bila kosong.
6. **Radar Kondisi Tubuh** (blok `radarAnomali`, Gelombang D) —
   chip status Tenang/Pantau/Waspada + daftar sinyal aktif dalam
   bahasa awam di expander; catatan tetap "bukan diagnosis" tampil.
7. **Kecerdasan Lari** (blok `kecerdasanLari`, Gelombang D) — di
   halaman detail aktivitas lari: EF + daya tahan paruh kedua
   (decoupling diterjemahkan: "kecepatan terjaga sampai akhir" /
   "melambat di paruh kedua") + peringatan cadence lock bila ada;
   prediksi Riegel tampil berlabel "perkiraan rumus" di Tren.
8. **Stres & Ketahanan** (blok `stresResiliensi`, Gelombang D) —
   expander di kartu stres: jenis hari ini, tabel efek tunda H+1/H+2
   berlabel tingkat keyakinan, ketahanan 4 pekan, dan baris jujur
   "waktu pulih stres belum bisa dihitung — data seri stres tidak
   tersedia".
9. **Peta Pengaruh Tidur** (blok `healthspan`, Gelombang E) — Tren:
   tabel kelompok durasi tidur → detak istirahat & HRV esok, tiap
   baris berlabel keyakinan; bagian tahun-ke-tahun tampil teks
   "belum bisa" dari blok.
10. **Rencana Pekan Ini** (blok `rencanaAdaptif`, Gelombang E) —
    daftar 7 hari dengan label hari (Olahraga utama / Ringan /
    Istirahat) + catatan tetap blok bahwa rencana dibuat manual di
    Garmin Connect.
11. **Laporan PDF** (Gelombang C) — bila Space mendukung unduhan
    berkas: tautan unduh 3 format dari docs/laporan_contoh/; bila
    tidak, sebutkan di Diagnostik bahwa laporan dibuat dari pipeline
    (jalur berkas), tanpa tautan palsu.

## Glosarium — istilah baru (tab Lainnya, "Arti istilah")

Skor kesiapan; TRIMP (ukuran beban latihan dari detak jantung);
ATL/CTL/Form (beban seminggu / kebugaran dasar / kesegaran);
HR nadir (detak terendah saat tidur); titik tengah tidur; laju isi
ulang (Body Battery per jam tidur); EF (iritama kecepatan per detak);
decoupling (penurunan irama di paruh kedua); radar anomali; peta
tebing (kelompok tidur); kandidat pulih; pemicu luar biasa
(exception); Riegel (rumus perkiraan waktu lomba).

## Tes Space baru (AG)

Satu tes per kartu: blok ada → kartu tampil dengan angka yang sama
persis dengan snapshot; blok null/kosong → kartu tampil jujur tanpa
angka karangan; label metode ACWR ganda tampil; kartu utang lama
tidak berubah isinya.
