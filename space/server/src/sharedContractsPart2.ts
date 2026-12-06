// Potongan kontrak bersama terbangkitkan (WP-5: dipecah agar < 600 baris; isi identik).
export const SHARED_CONTRACTS_CEKANGKA_A = {
 "versi": "cek-angka v4",
 "maksKarakter": 8000,
 "maksAngka": 60,
 "leksikon": [
  [
   "skor tidur",
   "skor_tidur"
  ],
  [
   "hutang tidur",
   "hutang_tidur"
  ],
  [
   "body battery terakhir|baterai tubuh terakhir",
   "bb_terakhir"
  ],
  [
   "body battery tertinggi|body battery maks|baterai tubuh tertinggi|baterai tubuh maks",
   "bb_maks"
  ],
  [
   "body battery terisi|baterai tubuh terisi",
   "bb_terisi"
  ],
  [
   "body battery|baterai tubuh",
   "bb_terakhir"
  ],
  [
   "detak jantung istirahat|resting heart rate|\\brhr\\b",
   "rhr"
  ],
  [
   "\\bhrv\\b|variabilitas detak jantung",
   "hrv"
  ],
  [
   "skor kesiapan|training readiness",
   "tidak_tersedia"
  ],
  [
   "vo2\\s?max",
   "tidak_tersedia"
  ],
  [
   "respirasi tidur|napas saat tidur|pernapasan tidur",
   "respirasi_tidur"
  ],
  [
   "respirasi|pernapasan|\\bnapas\\b",
   "respirasi_tidur"
  ],
  [
   "kolesterol total|kolesterol",
   "lab:kolesterol"
  ],
  [
   "\\bldl\\b",
   "lab:ldl"
  ],
  [
   "\\bhdl\\b",
   "lab:hdl"
  ],
  [
   "trigliserida",
   "lab:trigliserida"
  ],
  [
   "gula darah",
   "lab:gula_darah"
  ],
  [
   "hba1c",
   "lab:hba1c"
  ],
  [
   "asam urat",
   "lab:asam_urat"
  ],
  [
   "\\bapob\\b|apolipoprotein b",
   "lab:apob"
  ],
  [
   "hs-crp|\\bcrp\\b",
   "lab:hs-crp"
  ],
  [
   "\\bsri\\b|indeks keteraturan tidur",
   "sri"
  ],
  [
   "jeda pendinginan|lag pendinginan|cooldown lag",
   "lag_pendinginan"
  ],
  [
   "pemulihan detak|\\bhrr\\b",
   "hrr"
  ],
  [
   "indeks panas|heat index",
   "indeks_panas"
  ],
  [
   "\\bpm2\\.5\\b",
   "pm25"
  ],
  [
   "hemoglobin",
   "lab:hemoglobin"
  ],
  [
   "kreatinin",
   "lab:kreatinin"
  ],
  [
   "korelasi|kekuatan hubungan|spearman|\\brho\\b",
   "kekuatan_pola"
  ],
  [
   "pasangan hari|pasangan pengamatan",
   "pasangan_pola"
  ],
  [
   "langkah",
   "langkah"
  ],
  [
   "stres rata-rata|\\bstres\\b",
   "stres"
  ],
  [
   "beban aktivitas|beban sesi|beban olahraga",
   "beban_aktivitas"
  ],
  [
   "\\bacwr\\b|rasio beban",
   "acwr"
  ],
  [
   "jarak",
   "jarak_km"
  ],
  [
   "kalori",
   "kalori"
  ],
  [
   "tidur",
   "tidur_jam"
  ]
 ],
 "kataRekor": [
  "tertinggi",
  "terendah",
  "terbaik",
  "terburuk",
  "rekor",
  "terpanjang",
  "terpendek",
  "terbanyak",
  "tersedikit",
  "paling tinggi",
  "paling rendah",
  "paling banyak",
  "paling sedikit",
  "paling lama",
  "paling singkat"
 ],
 "kandidatArah": [
  "lebih tinggi",
  "lebih rendah",
  "lebih panjang",
  "lebih pendek",
  "lebih banyak",
  "lebih sedikit",
  "lebih cepat",
  "lebih lambat",
  "lebih besar",
  "lebih kecil",
  "lebih lama",
  "lebih singkat",
  "meningkat",
  "menurun",
  "bertambah",
  "berkurang",
  "naik",
  "turun"
 ],
 "kataPerbandingan": [
  "lebih ",
  "dibanding",
  "daripada",
  "tertinggi",
  "terendah",
  "melebihi",
  "kurang dari",
  "naik",
  "turun",
  "meningkat",
  "menurun"
 ],
 "pasanganArahP": [
  [
   "lebih tinggi",
   "lebih rendah"
  ],
  [
   "lebih panjang",
   "lebih pendek"
  ],
  [
   "lebih banyak",
   "lebih sedikit"
  ],
  [
   "lebih besar",
   "lebih kecil"
  ],
  [
   "lebih lama",
   "lebih singkat"
  ],
  [
   "lebih cepat",
   "lebih lambat"
  ]
 ],
 "kataNegasiSitasi": [
  "belum terbukti",
  "tidak",
  "bukan",
  "tanpa",
  "gagal",
  "no",
  "not",
  "without",
  "failed",
  "null",
  "insignificant"
 ],
 "penandaKlaimLiteratur": [
  "studi menunjukkan",
  "studi menemukan",
  "menurut studi",
  "penelitian menunjukkan",
  "penelitian menemukan",
  "menurut penelitian",
  "menurut riset",
  "riset menunjukkan",
  "kajian menunjukkan",
  "menurut kajian",
  "meta-analisis",
  "tinjauan sistematis",
  "menurut literatur",
  "para peneliti",
  "sebuah paper",
  "paper menunjukkan",
  "bukti ilmiah"
 ],
 "konsepSitasi": {
  "tidur": "tidur|sleep",
  "hrv": "\\bhrv\\b|heart rate variability|variabilitas detak",
  "detak_istirahat": "resting heart rate|detak jantung istirahat|detak istirahat",
  "stres": "stres|stress",
  "mortalitas": "mortalit|kematian|mortality",
  "keteraturan": "regularit|keteraturan|jadwal tidur",
  "latihan": "latihan|training|exercise|olahraga",
  "kesiapan": "readiness|kesiapan",
  "baterai_tubuh": "body battery|baterai tubuh",
  "napas": "respir|napas|pernapasan|breathing",
  "oksigen": "spo2|oksigen|oxygen|saturasi",
  "aktivitas": "aktivitas fisik|physical activity|langkah|\\bsteps\\b|aktivitas esok|aktivitas harian",
  "agen_ai": "\\bagen\\b|agent|llm|model bahasa|kecerdasan buatan|chatbot",
  "kelengkapan_data": "ketersediaan data|data hilang|missing data|kelengkapan|imputasi|incomplete",
  "anomali": "anomal|pencilan|outlier|deviasi",
  "konformal": "konformal|conformal",
  "ukuran_sampel": "ukuran sampel|sample size|sampel efektif|effective sample",
  "sitasi_bukti": "sitasi|citation|dukungan bukti|evidence support|halusinasi|hallucination|pemeriksa fakta|fact-check",
  "ekstraksi": "ekstraksi|extraction|teks bebas|free-text|jurnal teks|catatan teks",
  "peramalan": "peramalan|forecast|prediksi masa|predict",
  "kembaran_digital": "kembaran digital|digital twin",
  "skor_komposit": "skor komposit|composite score",
  "kausal": "kausal|causal",
  "glukosa": "glukosa|glucose|diabetes",
  "model_fondasi": "model fondasi|foundation model|embedding|sensorlm|moment",
  "profil_bentuk": "matrix profile|profil matriks|profil bentuk|subsekuens|subsequence",
  "model_kaca": "model kaca|explainable|aditif|additive|interpret|ebm",
  "deteksi": "deteksi|detection|diagnos",
  "konteks_hidup": "konteks hidup|label konteks|life event|peristiwa hidup|konteks",
  "deret_waktu": "autokorelasi|korelasi-diri|autocorrelat|deret waktu|time series",
  "uji_berganda": "uji berganda|multiple testing|\\bfdr\\b|positif palsu|false discovery",
  "refleksi": "refleksi|reflection|konsensus|consensus|multi-trajektori|peringkat"
 },
 "teksArahMelenceng": "Arah hubungan pola itu tidak sesuai data terhitung.",
 "teksSitasiDitahan": "Klaim literatur itu ditahan karena sitasinya tidak terverifikasi dari pustaka proyek."
} as const;
