// Potongan kontrak bersama terbangkitkan (WP-5: dipecah agar < 600 baris; isi identik).
export const SHARED_CONTRACTS_PART1 = {
 "versiKontrak": 1,
 "dibangkitkanPada": "2026-12-06T10:37:35.660760+07:00",
 "sumber": {
  "petaLogger": "logger_konteks.py KELAS_KE_PRESET",
  "preset": "config.json lifeEvents.preset",
  "cekAngka": "cek_angka.py (cek-angka v4)",
  "graph": "graph/graph.yaml"
 },
 "logger": {
  "kelasKePreset": {
   "gejala_badan": [
    "sakit"
   ],
   "perjalanan": [
    "perjalanan"
   ],
   "beban_kerja": [
    "kerja_larut"
   ],
   "peristiwa_emosi": [
    "peristiwa_emosi"
   ],
   "konsumsi": [
    "kafein_sore",
    "makan_larut"
   ],
   "obat_suplemen": [
    "obat_suplemen"
   ],
   "lingkungan": [
    "lingkungan"
   ],
   "sosial": [
    "sosial"
   ],
   "perilaku_tidur": [
    "tidur_siang",
    "tenis_malam"
   ],
   "lainnya": [
    "catatan_bebas"
   ],
   "perasaan_pagi": [
    "perasaan_pagi"
   ]
  },
  "jenjangKelas": {
   "gejala_badan": 1,
   "obat_suplemen": 1
  },
  "preset": [
   {
    "id": "sakit",
    "label": "Sakit",
    "kecualikanDefault": true
   },
   {
    "id": "perjalanan",
    "label": "Perjalanan",
    "kecualikanDefault": false
   },
   {
    "id": "tenis_malam",
    "label": "Tenis malam",
    "kecualikanDefault": false
   },
   {
    "id": "kafein_sore",
    "label": "Kafein sore",
    "kecualikanDefault": false
   },
   {
    "id": "makan_larut",
    "label": "Makan larut",
    "kecualikanDefault": false
   },
   {
    "id": "kerja_larut",
    "label": "Kerja larut",
    "kecualikanDefault": false
   },
   {
    "id": "tidur_siang",
    "label": "Tidur siang",
    "kecualikanDefault": false
   },
   {
    "id": "perasaan_pagi",
    "label": "Perasaan pagi",
    "kecualikanDefault": false,
    "skalaMin": 1,
    "skalaMaks": 5
   },
   {
    "id": "peristiwa_emosi",
    "label": "Peristiwa emosi",
    "kecualikanDefault": false
   },
   {
    "id": "obat_suplemen",
    "label": "Obat/suplemen",
    "kecualikanDefault": false
   },
   {
    "id": "lingkungan",
    "label": "Lingkungan",
    "kecualikanDefault": false
   },
   {
    "id": "sosial",
    "label": "Kegiatan sosial",
    "kecualikanDefault": false
   },
   {
    "id": "catatan_bebas",
    "label": "Catatan bebas",
    "kecualikanDefault": false
   }
  ],
  "jumlahPreset": 13
 }
} as const;
