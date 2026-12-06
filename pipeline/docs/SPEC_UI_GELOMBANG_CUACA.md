# SPEC UI — Gelombang Cuaca + Kartu Harian (2026-12-02)

Sumber data: blok snapshot `kartuHarian` (pipeline `kartu_harian.py`). Space TIDAK menghitung ulang apa pun; semua teks, label, dan angka dirender dari blok.

## Kartu "Hari ini sebaiknya bagaimana" (Dashboard)

- Letak: tepat di bawah strip Wawasan Hari Ini (sesuai rancangan riset Bagian 2), di tab Dashboard.
- Bentuk ramping (mandat kartu informasi user): judul kartu dari blok (`judul`), baris-baris `pagi` (maks 3) tampil sebagai daftar singkat; setiap baris WAJIB menampilkan label sumbernya persis seperti di blok: "dari datamu" atau "berlaku umum dari literatur" (teks kecil yang sopan di samping/di bawah baris — JANGAN diterjemahkan/disingkat).
- Angka kunci baris (bila ada di `angkaKunci`, mis. durasi tidur semalam) ditampilkan menonjol sesuai pola kartu lain.
- Rincian di expander "Mengapa saya melihat ini?": `alasan` per baris + `ditekanFrekuensi` bila ada + catatan blok (`catatan`).
- Keadaan kosong jujur: bila `pagiKosong` true, kartu menampilkan `alasanPagiKosong` apa adanya (bukan kartu kosong, bukan karangan).
- Item `sore` tampil sebagai sub-bagian terpisah di dalam kartu yang sama, berlabel jelas "Sore ini": target jam tidur + jam kopi terakhir dari blok, dengan label sumbernya. JANGAN digabung ke daftar pagi.
- Bagian cuaca: dari `konteksCuaca` — status saat ini "konteks-literatur": tampilkan teks konteksnya di expander kartu dengan label "berlaku umum dari literatur" + atribusi "Cuaca luar: Open-Meteo (ERA5)" persis dari blok. Bila kelak status berubah "pola-personal", teks pola tampil sebagai baris berlabel "dari datamu" — perender membaca status dari blok, tidak mengunci status hari ini.

## Glosarium

- Istilah baru yang muncul dari kartu ini (periksa yang belum ada di "Arti istilah"): "suhu luar" (suhu di luar rumah dari data cuaca, bukan suhu kamar), "jam kopi terakhir". Tambahkan berpenjelasan awam satu kalimat; label terkunci lain tidak diubah.

## Tes baru (lanjut dari AG50)

- AG51: kartu tampil di Dashboard; jumlah baris pagi yang dirender == len(blok.pagi) dan tidak pernah > 3.
- AG52: setiap baris pagi + item sore yang dirender memuat label sumber persis salah satu dari dua label sah.
- AG53: keadaan kosong — dengan fixture blok pagiKosong=true, kartu menampilkan alasanPagiKosong dan nol baris pagi; dengan blok asli, kartu tidak mengarang baris di luar blok.
- AG54: konteksCuaca status konteks-literatur → teks cuaca hanya di expander berlabel literatur + atribusi Open-Meteo tampil; tidak ada baris pagi berlabel "dari datamu" yang mengklaim pola cuaca.

## Larangan

- Tidak mengubah angka/teks blok; tidak mengubah status sinkron satu sumber (header/Diagnostik tetap membaca catatan gerbang #53); tidak menyentuh data buatan user (jurnal, catatan lab, riwayat chat).
- Muat snapshot lewat savesnapshotbyref seperti muat ulang sebelumnya; hindari pemasangan pada 12:15–12:45 WIB (D12).
