# Pengukuran Laju Dasar Radar Anomali — SI-38 Tahap Pengukuran

Ronde: program pelaksanaan tahap LANGSUNG riset peningkatan
wawasan (persetujuan user 2026-12-03 22:54 WIB; D150-G /
Entri 85-G). Penanggung jawab: AI Engineer & Insight;
penjamin pengukuran: Diagnostics Supervisor; pelaksana
teknis di bawah piagam keduanya; koordinator program:
Orchestrator; Muse agen induk koordinator akhir
(D133-G/D146-G/D147-G). Modul: `kalibrasi_radar.py`
(menghitung ulang status radar per tanggal memakai fungsi
radar sendiri — `sinyal_untuk_tanggal` + `status_dari` —
bukan definisi baru). Substrat angka penuh:
`docs/learning/RADAR_KALIBRASI.json`. Produksi tidak
disentuh; tidak ada ambang/sinyal radar yang berubah; tidak
ada label tampil yang dipasang (tahap label = PERLU
KEPUTUSAN).

## Hasil ukur (64 hari, 2026-10-01 s.d. 2026-12-03)

| Status | Jumlah hari | Laju |
|---|---|---|
| Tenang | 48 | — |
| Pantau | 16 | 7,5 kali per 30 hari |
| Waspada | 0 | tidak pernah terjadi |

Per bulan: Oktober 8/31 hari pantau, November 6/30,
Desember 2/3. Status waspada (≥2 sinyal bersamaan tanpa
olahraga berat kemarin) tidak pernah tercapai dalam 64
hari — hari bersinyal ≥2 selalu berkonteks olahraga berat,
sehingga turun menjadi pantau sesuai aturan radar sendiri.

## Ikutan kejadian tercatat (jendela hari peringatan s.d. +2 hari)

Dari 16 hari pantau: diikuti aktivitas tercatat 12,
diikuti hari aktivitas berat (≥90 menit) 6, diikuti baris
jurnal konteks hidup (life_events) 0, diikuti catatan lab
(health_records) 0.

Dua angka nol itu BUKAN bukti radar keliru: kedua simpanan
kejadian memang kosong pada data ini (life_events 0 baris,
health_records 0 baris sejak awal dicatat) — belum pernah
ada kejadian jurnal/lab yang bisa mengikuti peringatan
apa pun. Inilah temuan pengukurannya: kalibrasi ikutan
yang sesungguhnya (apakah peringatan mendahului hari
sakit/kejadian) BELUM DAPAT dinilai sampai label konteks
hidup terisi — yang merupakan butir SI-39 (PERLU
KEPUTUSAN).

## Pembanding laju dasar (wajib, agar angka tidak dibaca keliru)

"Diikuti aktivitas" pada jendela 3 hari terjadi pada 92%
SEMUA hari (59/64) dan 98% hari tenang (47/48) — aktivitas
tercatat pada 29 dari 64 hari sehingga jendela selebar itu
hampir selalu berisi aktivitas. Hari pantau justru 75%
(12/16), di bawah laju dasarnya. Kesimpulan jujur: angka
ikutan aktivitas tidak membawa bukti apa pun tentang
ketepatan radar pada data ini; yang terukur kokoh hanyalah
FREKUENSI peringatannya (pantau ±7,5 kali per 30 hari —
kira-kira satu dari empat hari) dan ketiadaan waspada.

## Verifikasi silang

Hitung ulang modul ini cocok persis dengan riwayat 28 hari
yang diterbitkan blok radar snapshot #66 sendiri: 6 hari
peringatan pada 28 hari terakhir, jumlah sinyal per tanggal
identik satu per satu, status target 2026-12-03 sama-sama
tenang 0 sinyal.

## Yang tetap menunggu user

Label tampil frekuensi pada kartu radar ("peringatan
seperti ini muncul ±X kali sebulan…") adalah tahap PERLU
KEPUTUSAN SI-38 — tidak dipasang ronde ini. Pengukuran ini
juga memperkuat alasan SI-39 (label konteks satu ketuk):
tanpa jurnal terisi, kalibrasi ikutan tidak akan pernah
bisa dinilai.

---

## Lampiran koreksi (2026-12-03, D154-G) — distribusi status yang benar: 48 tenang / 13 pantau / 3 waspada

Dokumen ini terbit dengan distribusi **48 tenang / 16 pantau /
0 waspada** dan kalimat "ketiadaan waspada" di atas. Angka itu
**salah** dan dikoreksi di sini secara terbuka (ditemukan
Computation saat menjalankan tahap ukur SI-44 pada ronde
D154-G, dari ketidaksesuaian dengan semantik blok radar
terbit):

- **Sebab:** `kalibrasi_radar.py` meneruskan SELURUH tuple
  kembalian `radar_anomali._beban_kemarin` (tiga elemen:
  nilai, boolean, label) ke `bool()`. Tuple tak kosong selalu
  True, jadi setiap hari diperlakukan seolah-olah didahului
  olahraga berat — dan aturan radar menurunkan status
  waspada menjadi pantau persis pada konteks itu. Akibatnya
  status waspada tidak pernah tercapai pada pengukuran
  SI-38, dan 3 hari waspada terhitung sebagai pantau.
- **Yang benar** (semantik yang sama dengan blok radar
  terbit `compute_block`, yang membuka tuple itu dan memakai
  elemen boolean-nya): **48 tenang / 13 pantau / 3 waspada**.
  Hari waspada: **2026-10-09, 2026-10-12, 2026-11-02**.
  Per bulan: Oktober 6 pantau + 2 waspada (31 hari),
  November 5 pantau + 1 waspada (30 hari), Desember 2 pantau
  + 0 waspada (3 hari).
- **Yang TIDAK berubah dari pengukuran awal:** jumlah hari
  peringatan gabungan tetap **16** (13 + 3), laju gabungan
  tetap **7,5 per 30 hari**, dan ikutan tercatat tetap sama
  (aktivitas 12, jurnal 0, lab 0 — kini terbagi: pantau
  diikuti aktivitas 9, waspada 3). Frekuensi pantau murni
  yang terkoreksi adalah 6,1 per 30 hari; waspada 1,4 per
  30 hari.
- **Perbaikan:** satu baris pada `kalibrasi_radar.py`
  (membuka tuple, memakai elemen boolean-nya) + substrat
  `RADAR_KALIBRASI.json` diregenerasi pada ronde D154-G;
  dikunci tes T136. Blok radar TERBIT tidak pernah salah —
  kekeliruan hanya ada di alat ukur SI-38, bukan di radar
  yang tampil ke user.
