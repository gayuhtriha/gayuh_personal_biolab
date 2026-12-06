# SPEC UI — Gelombang 1 (untuk builder Space Gayuh BioLab Graph)

Sumber data: SATU blok baru di snapshot, `fiturGelombang1`
(dihitung pipeline `wave1_features.py`, D58-G..D62-G). Contoh di
bawah adalah nilai NYATA snapshot salinan per 2026-12-01.

## Aturan keras untuk UI

1. **Jangan hitung ulang di UI.** Semua angka (z, SD, saldo hutang,
   rata-rata, tren) sudah final dari pipeline; UI hanya menampilkan.
2. **null = tidak tersedia.** Nilai null ditampilkan sebagai teks
   "tidak tersedia"/"belum cukup data" — JANGAN diganti 0.
3. **Teks label F04 ditampilkan VERBATIM dari snapshot**
   (`bodyBattery.label`, `stres.label`) — jangan tulis ulang,
   jangan hardcode di kode UI.
4. **Label F01 persis** dari snapshot: "Deviasi dari kebiasaan
   Anda". Dilarang menambah kata risiko/penyakit/infeksi/diagnosis
   di judul maupun keterangan; `catatan` F01 ditampilkan apa adanya.
5. Format angka Indonesia, zona Asia/Jakarta, 0 emoji (aturan proyek
   yang berlaku).

## Bentuk JSON blok (contoh nyata, dipadatkan)

```json
{
  "fiturGelombang1": {
    "versi": 1,
    "sumber": "history.db",
    "tanggalTerakhir": "2026-12-01",
    "f01DeviasiMultiSinyal": {
      "label": "Deviasi dari kebiasaan Anda",
      "tanggal": "2026-12-01",
      "aktif": false,
      "hariBerurutan": 0,
      "jumlahSinyalBuruk": 0,
      "sinyal": {
        "rhr": {"label": "Detak jantung istirahat", "satuan": "bpm",
                "nilai": 47.0, "median28": 51.0, "sdRobust": 4.45,
                "z": -0.9, "nJendela": 28, "menyimpangBuruk": false,
                "kalibrasi": false},
        "hrv": {"label": "HRV semalam", "satuan": "ms", "...": "..."},
        "respirasiTidur": {"...": "..."},
        "respirasiBangun": {"...": "..."},
        "langkah": {"...": "..."},
        "tidur": {"label": "Durasi tidur", "satuan": "jam",
                  "...": "..."}
      },
      "kemarin": {"tanggal": "2026-11-30", "jumlahSinyalBuruk": 0,
                  "aktif": false},
      "riwayat7Hari": [{"tanggal": "2026-11-25",
                        "jumlahSinyalBuruk": 2, "aktif": true}],
      "catatan": "Penanda ini menunjukkan deviasi dari kebiasaan personal Anda. Ini bukan risiko penyakit, bukan probabilitas infeksi, dan bukan diagnosis."
    },
    "f02KeteraturanTidur": {
      "jendelaHari": 28, "nValid": 14, "tanggalAkhir": "2026-12-01",
      "jamMulaiTidur": {"sdMenit": 56.1, "trenSd7Vs7Menit":
        {"sd7Terakhir": 56.9, "sd7Sebelumnya": 56.6,
         "selisihMenit": 0.3}},
      "jamBangun": {"sdMenit": 42.7, "trenSd7Vs7Menit": {"...": "..."}},
      "titikTengahTidur": {"sdMenit": 36.5,
                           "trenSd7Vs7Menit": {"...": "..."}},
      "catatan": "Keteraturan dihitung sebagai simpangan baku jam tidur dari malam yang tercatat; data jam mulai/bangun tidur hanya tersedia untuk sebagian malam (lihat nValid). Ini proksi keteraturan, bukan indeks SRI."
    },
    "f03HutangTidurPeluruhan": {
      "tanggal": "2026-12-01", "hutangJam": 66.85,
      "defisitSemalamJam": 3.55, "kebutuhanTidurJam": 8.0,
      "paruhWaktuHari": 14.0,
      "riwayat7Hari": [{"tanggal": "2026-11-25", "hutangJam": 68.01}],
      "catatan": "Hutang meluruh perlahan (paruh waktu sesuai config) dan hanya berkurang sebesar surplus tidur malam berikutnya — satu malam panjang tidak melunasi seluruhnya."
    },
    "f04TransparansiBodyBattery": {
      "tanggal": "2026-12-01",
      "bodyBattery": {
        "nilai": {"maks": 92, "min": 5, "terakhir": 5,
                  "terisi": 53, "terkuras": 89},
        "komponenMentah": {"hrvMs": 95.0, "rhrBpm": 47,
                           "stresRataRata": 34, "tidurJam": 4.45,
                           "langkah": 11202},
        "label": "<verbatim dari snapshot, lihat di bawah>"
      },
      "stres": {"nilai": 34, "label": "<verbatim, lihat di bawah>"}
    },
    "f05PanelMingguan": {
      "tanggalAkhir": "2026-12-01", "jendelaHari": 7,
      "tidurJam": {"rataRata": 4.6, "n": 7},
      "rhrBpm": {"rataRata": 47.86, "n": 7},
      "hrvMs": {"rataRata": 82.43, "n": 7},
      "respirasiTidur": {"rataRata": 15.14, "n": 7},
      "stres": {"rataRata7Hari": 26.0, "n": 7,
                "rataRata7HariSebelumnya": 22.29, "nSebelumnya": 7,
                "selisih": 3.71},
      "catatan": "Panel konteks mingguan untuk membaca tren (prinsip 3 lapis), bukan skor prediksi dan bukan keputusan harian."
    }
  }
}
```

Catatan bentuk: `sinyal.*.z` bisa null (bila sdRobust 0 — tampilkan
"—"); `sinyal.*.kalibrasi: true` berarti jendela belum cukup sampel
(tampilkan "kalibrasi" sebagai status sinyal itu). `sdMenit` F02
bisa null bila nValid < 7.

## Teks label F04 VERBATIM (dari snapshot; UI mengambil dari field,
teks ini hanya acuan builder)

- Body Battery (`f04TransparansiBodyBattery.bodyBattery.label`):
  "Body Battery adalah skor komposit Garmin; formula tidak
  dipublikasikan dan belum tervalidasi peer-review sebagai skor
  (P12). Nilai ini selalu ditampilkan bersama komponen mentahnya."
- Stres (`f04TransparansiBodyBattery.stres.label`):
  "Skor stres Garmin adalah indeks fisiologis Garmin, bukan ukuran
  stres psikologis yang dirasakan (P13)."

## Penempatan UI yang disarankan (mengikuti urutan dashboard)

Urutan dashboard saat ini: At a Glance -> kartu harian -> aktivitas
-> tren -> rekor -> Tanya AI -> Jurnal -> MCU/Lab -> Pengaturan ->
Diagnostik.

1. **F04 (paling kecil, tempel ke kartu yang ada):** pada kartu
   Body Battery di At a Glance / kartu harian, tambahkan baris
   komponen mentah (HRV, RHR, stres, tidur, langkah — dari
   `f04...komponenMentah`) dan teks `label` sebagai keterangan
   kecil di bawah nilai BB. Teks `stres.label` ditempel pada kartu
   Stres dengan cara yang sama. Tidak ada kartu baru.
2. **F01 (kartu baru, hanya menonjol saat aktif):** kartu
   "Deviasi dari kebiasaan Anda" tepat di bawah At a Glance. Saat
   `aktif: false`, tampilkan ringkas satu baris (status tenang +
   jumlah sinyal menyimpang hari ini). Saat `aktif: true`,
   tampilkan uraian per sinyal (nilai vs median28 + z) dan
   `catatan`. `riwayat7Hari` boleh jadi strip 7 titik kecil.
3. **F05 (kartu baru di area tren):** kartu "Mingguan — 4 Sinyal
   Malam" di bagian tren: 4 baris rata-rata 7 hari + n per sinyal,
   dan baris tren stres (rata-rata 7 hari vs 7 hari sebelumnya +
   selisih).
4. **F02 + F03 (kartu di area tidur/tren tidur):** satu kartu
   "Tidur — Keteraturan & Hutang": F02 tiga baris SD (mulai, bangun,
   titik tengah) dalam menit + selisih tren + `nValid` wajib tampil
   ("dari 14 malam tercatat"); F03 saldo `hutangJam` ditampilkan
   SELALU bersama `defisitSemalamJam` dan `catatan` (konteks: saldo
   berbobot peluruhan, bukan utang yang harus dilunasi sekaligus) +
   mini-riwayat 7 hari.
5. **Diagnostik:** tidak ada perubahan wajib; tes T48–T52 sudah
   muncul otomatis dari `pipelineTests` snapshot.

## Yang TIDAK boleh dilakukan UI

- Menghitung z/SD/saldo/rata-rata sendiri dari `days`/`dailyHistoryCompact`.
- Menampilkan null sebagai 0, atau menyembunyikan `n`/`nValid`.
- Mengubah label F01/F04 atau menambahkan klaim kesehatan apa pun.
- Menyebut F02 sebagai "SRI" atau "skor keteraturan" bernilai
  0–100 — yang ditampilkan adalah SD dalam menit.
