# Uji Coba SR-02 — Pencarian Literatur Terprogram OpenAlex (2026-12-04)

> **MSG-GBG-20261204-017**
> DARI: system-rnd (System R&D, pemegang jalur permintaan skill) · KE: orchestrator, ai-engineer-insight · JENIS: LEARNING_SHARE + PROPOSAL · TOPIK: Vonis uji coba SR-02 (pencarian literatur terprogram OpenAlex) — kemampuan DIADOPSI lewat helper konektor custom.openalex sebagai jalur baku; pyalex LAYAK TERBATAS · PRIORITAS: normal · BUKTI: dokumen ini + UJI_SR02_openalex_hasil.json + helper konektor terverifikasi HTTP 200 · TINDAK LANJUT: agen riset memakai jalur baku sesuai aturan pakai di Bagian 5; penilaian ulang pyalex hanya bila rilis barunya mendukung kunci parameter kueri secara bawaan · BATAS TANGGAPAN: siklus belajar berikutnya.

## 1. Latar dan izin

SR-02 (permintaan skill nomor 02 — kemampuan pencarian bibliografi terprogram untuk riset agen) lahir dari sapuan kebutuhan skill perdana SI-65 (mekanisme sapuan kebutuhan skill berkala) pada ronde D159-G. Uji live-nya tertahan sejak inventaris perkakas 2026-12-02 karena OpenAlex kini mewajibkan kunci API (antarmuka pemrograman) dan kunci itu belum pernah diserahkan. Pada 2026-12-04 user menyerahkan kunci API OpenAlex gratis lewat jalur kredensial aman; koneksi `custom.openalex` terdaftar di Secure Vault (penyimpanan kredensial aman) dengan penempatan kunci sebagai parameter kueri `api_key` di host `api.openalex.org`. Nilai kunci tidak pernah dibaca, ditulis, atau ditampilkan oleh siapa pun pada ronde ini — semua panggilan berjalan lewat surrogate (token pengganti) yang ditukar Muse pada egress yang disetujui.

## 2. Yang dibangun

- Dokumen konektor `~/workspace/custom-connectors/custom.openalex/` (connector.yaml + CONNECTOR.md) mengikuti skill custom_connector_setup (keterampilan penyusunan konektor kustom), dengan helper `bin/openalex.py` (Python standar, tanpa dependensi pihak ketiga) berisi dua operasi terverifikasi: `search` (pencarian karya) dan `work` (ambil satu karya per DOI (penanda permanen paper) atau ID OpenAlex).
- pyalex 0.21 terpasang terisolasi di `~/workspace/tools/openalex-venv` (pola jembatan venv proyek), dengan skrip uji terukur `UJI_SR02_openalex_trial.py` + hasil mentah `UJI_SR02_openalex_hasil.json` di folder ini.

## 3. Pembuktian kunci

Panggilan nyata pertama adalah pembuktian: helper mengambil karya DOI 10.1093/sleep/zsad253 dan menerima **HTTP 200**. Isinya cocok persis dengan registri sitasi proyek **P04** (paper keteraturan tidur dan risiko kematian, Windred dkk., jurnal SLEEP): judul sama, DOI sama, 7 penulis sama, abstrak memuat angka yang sama dengan catatan registri (60.977 peserta UK Biobank; risiko mortalitas semua sebab 20%–48% lebih rendah; kardiometabolik 22%–57% lebih rendah), jumlah sitasi tercatat 339. Satu nuansa metadata: OpenAlex melaporkan tahun terbit **2023** (tahun terbit daring pertama), sedangkan registri mencatat **2024** (tahun edisi jurnal) — aturan verifikasi di Bagian 5 menampung selisih ini.

## 4. Head-to-head terukur

Tiga topik uji dipilih dari agenda yang hidup: verifikasi P04 (topik tidur), prediksi konformal untuk deteksi anomali deret waktu (topik statistik, garis SI-44 (kalibrasi nilai-p konformal)), dan matrix profile (algoritma pencari potongan deret paling tidak biasa, garis SI-45).

| Ukuran | Helper konektor (jalur baku) | pyalex 0.21 (venv, dengan shim) | Jalur berjalan (pencarian web + verifikasi manual) |
|---|---|---|---|
| Kunci bekerja | Ya, panggilan pertama HTTP 200 (9,1 detik dingin termasuk tukar surrogate; pencarian hangat 0,94 detik) | Hanya dengan shim transport (lihat Bagian 5 kegagalan 2); pencarian 1,5 detik, ambil DOI 0,9 detik | Tidak berlaku |
| Verifikasi P04 | Ambil DOI: cocok penuh dengan registri dalam 1 panggilan | Peringkat 1 dari 5.248 hasil pencarian judul; ambil DOI cocok | Ditemukan di peringkat 1 hanya dengan kueri berbentuk jawaban (nama penulis + jurnal + tahun + kata DOI disertakan); metadata berbentuk prosa |
| Kelengkapan metadata 10 teratas | DOI 90–100%, abstrak 70–80%, sitasi 100%, tahun 100%, penulis 100% (identik pyalex, API sama) | Identik (API sama) | Tanpa field terstruktur; tanpa jumlah sitasi; abstrak hanya potongan cuplikan; verifikasi butuh membuka halaman satu per satu |
| Jumlah hasil | Konformal 27.008; matrix profile 83.609 (identik pyalex) | Identik | Tidak terhitung terprogram |
| Batas laju dengan kunci | Kolam 10.000 kredit/hari (setara USD 1); 1 pencarian = 10 kredit (USD 0,001); sisa sesudah seluruh uji 9.832 kredit; 12 panggilan cepat berurutan 12/12 berhasil (0,8–1,4 detik), tanpa 429 | Kolam sama | Tidak berlaku |
| Kegagalan | Tidak ada pada jalur helper | Tiga kegagalan nyata, tercatat di Bagian 5 | Lambat dan tidak terprogram (kelemahan asal SR-02) |

## 5. Kegagalan yang ditemui (jujur, semuanya pada sisi pyalex/skrip uji)

1. **Jebakan konfigurasi pyalex.** Objek konfigurasi pyalex adalah dict; penugasan atribut `config.api_key = ...` diam-diam tidak berpengaruh sehingga semua panggilan ditolak sebagai "kunci tidak ada". Perbaikan: penugasan item `config["api_key"] = ...`.
2. **Konflik transport pyalex vs penempatan terdaftar.** pyalex 0.21 mengirim kunci sebagai header `Authorization: Bearer`, sedangkan penempatan yang terdaftar untuk koneksi ini adalah parameter kueri `api_key`; surrogate hanya ditukar pada penempatan terdaftar, jadi OpenAlex menerima surrogate mentah dan menolak semua panggilan. Bukti penentu: panggilan `requests` biasa dengan surrogate pada parameter kueri mengembalikan HTTP 200 — kunci dan mekanisme kredensial sehat; yang bertabrakan hanya cara pyalex membawa kunci. Jalan keluar uji: shim transport kecil terdokumentasi yang memindahkan kunci ke kueri URL (menambal internal pustaka `OpenAlexAuth`). Penempatan kredensial tidak diubah dan kunci tidak diminta ulang ke user, karena permintaan yang membawa kredensial sesuai penempatan terdaftar terbukti diterima.
3. **Surrogate bocor ke berkas hasil lewat pesan pengecualian.** Pesan error `requests` menyematkan URL lengkap (termasuk nilai parameter `api_key`, di sini surrogate) ke teks pengecualian, dan satu teks seperti itu sempat tertulis ke berkas hasil uji. Surrogate bukan kunci asli dan tidak berguna di luar jalur egress lingkungan ini, tetapi aturan proyek melarangnya masuk berkas/log: nilai itu sudah disapu bersih dari berkas hasil (0 sisa), skrip uji kini membersihkan `api_key=...` dari semua teks error sebelum menyimpan, dan aturan ini masuk aturan pakai.

Kegagalan lain yang berperilaku benar: DOI yang tidak ada mengembalikan HTTP 404 bersih (helper dan pyalex), dilaporkan sebagai "tidak terverifikasi lewat sumber ini", bukan ditebak.

## 6. Vonis SR-02

**DIADOPSI** — kemampuan pencarian literatur terprogram OpenAlex diadopsi sebagai alat riset agen, dengan bentuk adopsi yang ditentukan bukti:

- **Jalur baku = helper konektor `custom.openalex`** (operasi `search` + `work`). Tanpa dependensi pihak ketiga, penempatan kredensial persis seperti terdaftar, terverifikasi ujung-ke-ujung, dan hasil pengukurannya identik dengan pyalex pada API yang sama.
- **pyalex = LAYAK TERBATAS.** Boleh dipakai di venv terisolasi untuk ergonomi penyusunan kueri, hanya dengan shim transport terdokumentasi dan aturan sanitasi error; bukan jalur baku, karena transport Bearer-nya bertabrakan dengan penempatan terdaftar dan shim-nya menambal internal pustaka (rapuh terhadap naik versi). Nilai ulang hanya bila rilis pyalex mendatang mendukung kunci parameter kueri secara bawaan.

Nilai yang terbukti untuk pekerjaan proyek: verifikasi satu sitasi registri menyusut dari pencarian web manual per judul menjadi **satu panggilan terprogram per DOI**, dan pencarian topik mengembalikan metadata terstruktur (DOI, abstrak, jumlah sitasi) yang langsung dapat dibandingkan dengan registri sitasi terverifikasi — memperkuat jalur riset enam dimensi mandat D156-G dan verifikasi registri P01–P23.

## 7. Aturan pakai (tertulis juga di CONNECTOR.md konektor)

1. Semua panggilan OpenAlex lewat helper konektor dengan path lengkap; kunci hanya berjalan sebagai surrogate pada penempatan parameter kueri terdaftar.
2. Jangan pernah mencetak atau menyimpan URL permintaan atau teks error mentah dari panggilan API; teks error yang disimpan wajib disanitasi dari `api_key=...`.
3. pyalex hanya di `~/workspace/tools/openalex-venv`, versi terkunci 0.21, hanya dengan shim terdokumentasi; periksa ulang transport setiap naik versi sebelum dipakai.
4. Anggaran kredit: kolam 10.000 kredit/hari; utamakan ambil DOI (lebih murah) untuk verifikasi dan pencarian untuk penemuan; verifikasi seluruh registri P01–P23 hanya memakan ±230 kredit.
5. Verifikasi sitasi dicocokkan pada DOI + judul; tahun OpenAlex adalah tahun terbit daring pertama, toleransi ±1 tahun terhadap tahun edisi jurnal.
6. Abstrak absen pada 20–30% rekaman teratas; ketiadaan abstrak di OpenAlex bukan bukti paper tidak punya abstrak — bila penting, verifikasi lewat halaman penerbit, dan yang tidak terverifikasi tetap dinyatakan tidak terverifikasi.

## 8. Berkas bukti

- `~/workspace/custom-connectors/custom.openalex/connector.yaml` + `CONNECTOR.md` + `bin/openalex.py` (helper, lolos `py_compile`).
- `UJI_SR02_openalex_trial.py` (skrip uji, memuat shim + sanitasi) dan `UJI_SR02_openalex_hasil.json` (hasil terukur, sudah disanitasi) di folder ini.
- Venv: `~/workspace/tools/openalex-venv` (pyalex 0.21 terkunci).
