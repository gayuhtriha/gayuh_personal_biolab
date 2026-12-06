MSG-GBG-20261204-024
DARI: verification-gate (agen gerbang verifikasi) + computation (agen perhitungan) + system-rnd (System R&D, agen riset & pengembangan sistem) + ai-engineer-insight (agen penemu pola & wawasan)
KE: orchestrator, user (lewat laporan agen induk)
JENIS: PENCATATAN KEPUTUSAN USER
TOPIK: Empat keputusan user atas sisa program kompetitor (perintah user 2026-12-04 12:40 "jalankan sesuai rekomendasi"): (1) tahap pakai SI-44 DITOLAK untuk sekarang — kalibrasi konformal resmi radar anomali tidak berubah, hasil ukur SI-67/SI-68 berstatus "terukur, tidak dipakai", tinjau ulang di sekitar ambang 90 hari data (29 Des 2026); (2) tahap bayangan SI-71 DITUNDA ke sekitar 29 Des 2026, dinilai satu paket dengan SI-56, baseline resmi tidak disentuh; (3) vonis gugur SI-66 (TabPFN) & SI-69 (TimeRCD) DITERIMA user sebagai penolakan final tahap bayangan — tertutup, tanpa tahap pakai; (4) lingkungan terisolasi timercd-venv & tabpfn-venv DIHAPUS (terverifikasi hilang; total 2.632.922.027 byte ≈ 2,63 GB dibebaskan; keduanya dapat dibuat ulang dari sumber resmi)
PRIORITAS: normal
BUKTI: DECISIONS.md D166-G; CHANGELOG.md Entri 101-G; verifikasi penghapusan ronde ini (kedua direktori tidak ada sesudah penghapusan; daftar ~/workspace/tools/ utuh selain dua direktori itu); dokumen induk ronde sebelumnya docs/research/TAHAP_LANGSUNG_KOMPETITOR_SI66_71_2026-12-04.md
TINDAK LANJUT: penanda tinjau ulang SI-44 & penilaian paket SI-71+SI-56 jatuh di sekitar 29 Des 2026 (ambang 90 hari data); tidak ada pekerjaan yang berjalan sendiri sebelum itu
BATAS TANGGAPAN: pencatatan D166-G ronde ini

# Keputusan User atas Empat Butir Sisa Program Kompetitor — 2026-12-04

Perintah user 2026-12-04 12:40 WIB: "oke jalankan sesuai rekomendasi" — menyetujui garis rekomendasi koordinator yang disampaikan sesudah laporan penuh program tahap LANGSUNG riset kompetitor (D165-G, keputusan proyek nomor 165). Keempatnya dicatat di sini sebagai **keputusan user**, bukan keputusan agen. Pemilik pencatatan: Verification Gate (agen gerbang verifikasi) + Computation (agen perhitungan) untuk butir konformal/SI-44; System R&D (agen riset & pengembangan sistem) + AI Engineer & Insight (agen penemu pola & wawasan) untuk butir SI-71/SI-56 dan SI-69; Computation untuk SI-66. Muse agen induk koordinator akhir.

## Butir 1 — Tahap pakai SI-44 (kalibrasi resmi radar anomali): DITOLAK untuk sekarang

- Kalibrasi konformal (cara membungkus skor radar dengan jaminan cakupan) resmi radar anomali **tidak berubah** — tidak ada perubahan prosedur atau kode resmi apa pun dari butir ini.
- Hasil ukur SI-67 (set kalibrasi beragam — tidak terbukti lebih baik: cakupan kronologis 90,91% vs beragam 97,73% pada target 90%) dan SI-68 (konformal tahan-geser — jendela pendek 14 hari terdekat ke target 94,00%, varian lain 96,00%, Desember jatuh ke 75% pada 4 hari) dicatat berstatus **"terukur, tidak dipakai"**.
- Alasan yang disetujui: cara kronologis yang berjalan justru terukur paling dekat ke target (90,91%), dan angka Desember bertumpu pada 4 hari saja — mengganti prosedur resmi berdasarkan 4 hari adalah menyesuaikan prosedur ke kebisingan.
- **Penanda tinjau ulang:** ukur ulang di sekitar ambang 90 hari data, **29 Des 2026**.

## Butir 2 — Tahap bayangan SI-71 (penggabungan sebagian antar-jenis-hari): DITUNDA

- Tahap bayangan partial pooling (baseline yang "meminjam kekuatan" antar-jenis hari) **ditunda ke sekitar ambang 90 hari data (29 Des 2026)** dan dinilai **satu paket** dengan SI-56 (baseline ruang-keadaan bayangan) pada saat itu — konsisten dengan pendaftaran SI-56 sendiri yang menetapkan penilaian pertama pada 90 hari data.
- Baseline resmi **tidak disentuh**. Alasan yang disetujui: data 65 hari masih tipis untuk model berjenjang; makalah acuan [C15] memakai 74 hari × 56 orang, sedangkan di sini penggabungannya antar-jenis-hari pada satu orang — struktur yang lebih lemah, wajib dibuktikan pada data yang lebih panjang.

## Butir 3 — Vonis gugur SI-66 & SI-69: DITERIMA user, tertutup

- SI-66 (TabPFN v2, model fondasi tabel): kalah dari EBM (model kaca proyek) pada 3 dari 4 tugas + runtime 1.463,8 detik melewati batas 1.200 detik → penolakan pada tahap bayangan kini **final dan diterima user**; status registri: ditolak-diterima-user (tertutup), tanpa tahap pakai.
- SI-69 (TimeRCD, model fondasi khusus anomali): kesepakatan Spearman −0,13 vs ambang 0,50 terhadap matrix profile proyek; terbaca mendeteksi peralihan keadaan (bangun tidur; jam dilepas malam hari) → penolakan pada tahap bayangan kini **final dan diterima user**; status registri: ditolak-diterima-user (tertutup), tanpa tahap pakai. Matrix profile tetap penanda anomali intra-hari proyek.
- Catatan lingkup: "ditolak" berarti ditolak untuk proyek ini pada ukuran data ini dengan setelan yang diuji — bukan vonis universal; penilaian ulang hanya lewat ronde/keputusan baru.

## Butir 4 — Penghapusan lingkungan terisolasi: DILAKSANAKAN & TERVERIFIKASI

- Dihapus: `~/workspace/tools/timercd-venv` (1.325.996.963 byte; atas usulan pemilik SI-69) dan `~/workspace/tools/tabpfn-venv` (1.306.925.064 byte; atas rekomendasi koordinator yang ikut disetujui user). **Total dibebaskan: 2.632.922.027 byte (≈ 2,63 GB).**
- Verifikasi sesudahnya: kedua direktori benar-benar tidak ada; isi `~/workspace/tools/` selain itu utuh (agent-reach-venv, axe, ebm-venv, moment-venv, openalex-venv, report-venv, trial-venv). Tidak ada direktori lain yang dihapus.
- Keduanya **dapat dibuat ulang dari sumber resmi** kapan pun: bobot TimeRCD dari Hugging Face (lembaga penyimpan model terbuka; repositori thu-sail-lab/Time-RCD; lisensi kode & bobot Apache-2.0; sidik unduhan terverifikasi ronde SI-69: 148.240.612 byte, SHA-256 berawalan 0ee52a69b6f242d8); paket `tabpfn==2.2.1` dari PyPI (indeks paket Python) + bobot v2 Prior Labs sesuai lisensinya (Prior Labs License v1.1).

## Yang tidak berubah

Gerbang resmi dan aturan terbit, kontrak/skema, ambang, kalibrasi beku, baseline resmi, anggaran konteks chat 8.000 token, config, versi skema snapshot 7, snapshot (tidak diterbitkan ulang), basis data riwayat, jangkar beku A1–A10 (sepuluh jangkar arsitektur beku), dan produksi. Pencatatan ronde: keputusan D166-G, Entri 101-G, pesan MSG-GBG-20261204-024, entri RUN_LOG keputusan-user-sisa-kompetitor-20261204; status registri SI-44, SI-56, SI-66, SI-67, SI-68, SI-69, SI-71 diperbarui.
