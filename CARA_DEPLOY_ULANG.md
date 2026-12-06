# Cara Deploy Ulang
Repo bercabang dua: `main` = kode + dokumen (`pipeline/`, `space/`);
`state-lengkap` = cadangan penuh 1 komit bergulir (basis data
konsisten, config, snapshot, PDF laporan, kunci brankas + 1 set
vault terbaru, arsip data mentah, skrip pemulihan).
Pulihkan ke workspace baru dalam satu perintah:
1. Kloning repo; ambil cabang `main` ke folder `main/`, cabang
   `state-lengkap` ke folder terpisah.
2. Dari folder state-lengkap: `./pulihkan_penuh.sh /tujuan /folder/main`
3. Hasil: `garmin_base_graph/` (kode + data) dan Space + app.db.
4. Periksa: `PRAGMA integrity_check` ketiga basis data = `ok`.
Token GitHub tidak disimpan di repo ini (token lokal di luar repo).
