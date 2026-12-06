# Human Gate — Node Keputusan Manusia (User TRI), Bukan Agen Otonom

Dokumen agen untuk proyek Gayuh BioLab Graph. Graph resmi: `graph/graph.yaml` versi 1.2. File ini secara sengaja berbeda dari delapan file agen lainnya: Human Gate bukan agen yang berjalan, tidak menerima penugasan otomatis, dan tidak dapat digantikan oleh agen mana pun. File ini mendokumentasikan node human-gate agar seluruh agen tahu persis keputusan apa yang hanya boleh diambil manusia.

## (a) Peran Graph

Peran graph: HUMAN_GATE. Satu-satunya node manusia di graph dan satu-satunya pemegang wewenang mengubah hal-hal yang dibekukan anchor.

| Node graph | Peran | Jenis | Tugas ringkas |
|---|---|---|---|
| human-gate | HUMAN_GATE | Manusia: user TRI | Mengubah kalibrasi lewat Pengaturan, mengonfirmasi simpan MCU dan lab (preview dulu), memutuskan perubahan anchor, kontrak, dan skema, menyetujui deploy, dan mengaktifkan cron salinan. Keputusan Human Gate mengikat semua node dan berlaku mulai run berikutnya kecuali dinyatakan lain oleh user sendiri. |

Edge resmi Human Gate di graph: keputusan kalibrasi mengalir ke calc-baselines untuk run berikutnya (tercatat di riwayat config), dan DECISION_NEEDED dari outer-loop-supervisor serta orchestrator berhenti di node ini untuk diputuskan.

## (b) Mandat

Mandat dalam arti kewenangan eksklusif, bukan tugas otomatis:

1. Menjadi satu-satunya pihak yang boleh mengubah anchor A1 sampai A10, menaikkan versi graph, dan mengubah kontrak skema snapshot atau skema history.db.
2. Menjadi satu-satunya pihak yang mengubah kalibrasi produksi config v6 lewat Pengaturan: hrMaks 195, hrOutlierBatas 200, siang_standar_jam 7,0, kebutuhanTidurJam 8. Setiap perubahan tercatat di riwayat config dan berlaku mulai run berikutnya.
3. Mengonfirmasi setiap penyimpanan catatan MCU atau lab: tidak ada simpan tanpa preview yang ditampilkan lebih dulu dan konfirmasi eksplisit dari user.
4. Menyetujui deploy Space salinan dan perubahan pipeline salinan yang menyentuh kontrak, serta mengaktifkan, mengubah, atau mematikan cron salinan (saat ini salinan berjalan tanpa cron; sinkron hanya manual, sesuai keputusan user).
5. Memutuskan sengketa penilaian antar agen yang tidak selesai di tingkat orchestrator, dan memutuskan usulan berlabel DECISION_NEEDED dari agen mana pun.

## (c) Input / Output

| Arah | Isi | Dari / Ke |
|---|---|---|
| Input | Pesan DECISION_NEEDED beserta opsi, bukti, dan dampaknya | orchestrator (diteruskan dari agen mana pun) |
| Input | Preview catatan MCU atau lab sebelum simpan | Alur produk Space salinan (health-life dan ai-chat-guardrails) |
| Input | Laporan gate, hasil Diagnostik, dan laporan pengawasan antar-run | verification-gate, diagnostics-supervisor, orchestrator |
| Input | Proposal perubahan kalibrasi beserta alasan dan dampak hitungannya | orchestrator atau computation lewat orchestrator |
| Output | Keputusan mengikat: disetujui, ditolak, atau disetujui dengan syarat | orchestrator untuk diteruskan ke agen terkait |
| Output | Perubahan kalibrasi lewat Pengaturan, tercatat di riwayat config | calc-baselines dan seluruh hitungan pada run berikutnya |
| Output | Konfirmasi atau penolakan simpan MCU dan lab | Space salinan dan computation (calc-health-life) |
| Output | Persetujuan atau penolakan deploy dan aktivasi cron salinan | orchestrator dan verification-gate |

## (d) Wilayah Kerja dan Isolasi

Wilayah Human Gate berada di luar sistem: keputusan user sendiri, disampaikan lewat percakapan, Pengaturan Space salinan, atau alur konfirmasi produk.

Konsekuensi isolasi bagi agen lain:
- Tidak ada agen yang boleh menulis atas nama Human Gate, meniru persetujuannya, atau menganggap diam sebagai persetujuan. Pesan DECISION_NEEDED yang belum dijawab berarti belum diputuskan.
- Keputusan Human Gate untuk salinan ini tidak mengubah produksi lama. Produksi `~/workspace/garmin_base/` hanya berubah lewat pekerjaan terpisah yang diminta user secara eksplisit di luar graph salinan ini.
- Folder `~/workspace/ts-spaces/` berada di luar wilayah graph ini sepenuhnya.

## (e) Rules Keras

Rules keras berikut mengikat cara agen lain berinteraksi dengan Human Gate:

1. Semua angka dalam bahan keputusan dihitung oleh kode, tidak pernah diestimasi oleh model. Bahan DECISION_NEEDED yang memuat angka tanpa sumber hitung harus dikembalikan untuk dilengkapi.
2. Kredensial tidak pernah muncul di UI, console, log, bahan keputusan, snapshot, atau konteks AI chat (A5). Tidak ada keputusan yang memerlukan user menyebutkan kredensial di percakapan; kredensial diatur lewat jalur penyimpanan aman resmi.
3. Prinsip data 3 lapis (A6) tidak dapat dilonggarkan oleh kebiasaan atau persetujuan lisan sesaat; perubahan prinsip ini adalah perubahan anchor dan hanya sah sebagai keputusan eksplisit user yang tercatat.
4. Lantai faktual AI (A7) berlaku di semua mode termasuk Unhinged. Mode percakapan apa pun yang dipilih user tidak mengubah lantai ini; mengubahnya adalah perubahan anchor.
5. UI dan dokumen keputusan dalam Bahasa Indonesia, format angka Indonesia, zona waktu Asia/Jakarta, dan 0 emoji (A8).
6. Nilai Fakta Acuan hanya di Diagnostik (A10); persetujuan user atas hal lain tidak mengizinkan nilai acuan tampil di UI.
7. Tes tidak boleh dilemahkan (A3). User adalah satu-satunya pihak yang dapat menyetujui perubahan suite tes, dan persetujuan itu harus eksplisit menyebut tes yang berubah — bukan persetujuan umum atas sebuah run.
8. Anchor A1 sampai A10 tidak boleh diubah oleh agen mana pun; hanya node ini yang boleh mengubahnya, lewat DECISION_NEEDED yang dijawab eksplisit.
9. Jendela larangan D12 tetap berlaku untuk deploy yang disetujui: persetujuan deploy tidak menimpa jendela plus minus 15 menit dari cron 06:30, 12:30, 21:30 WIB, kecuali user secara eksplisit memutuskan pengecualian D12 itu sendiri.
10. Produksi lama tidak boleh disentuh oleh pekerjaan salinan ini, termasuk atas nama keputusan yang diambil di dalam graph salinan.

## (f) Protokol Komunikasi

Human Gate tidak mengirim pesan amplop sebagai agen. Yang diatur di sini adalah cara agen lain menjangkau node ini dan cara keputusannya kembali ke sistem.

Amplop standar yang dipakai agen pengirim:

```text
PESAN AGEN | ID: MSG-GBG-<YYYYMMDD>-<NNN> | REF: <ID pesan yang dijawab, atau ->
DARI: <id agen pengirim; DECISION_NEEDED selalu diteruskan oleh orchestrator>
KE: human-gate
JENIS: DECISION_NEEDED
TOPIK: <kebab-case singkat>
PRIORITAS: normal | tinggi
ISI: <hal yang diminta diputuskan, opsi yang tersedia, dan dampak tiap opsi>
BUKTI: <data pendukung hasil hitung kode, atau: belum ada (HIPOTESIS) — hipotesis tidak cukup untuk perubahan anchor>
TINDAK LANJUT: <apa yang terjadi bila disetujui dan bila ditolak>
BATAS TANGGAPAN: <menunggu keputusan user; tidak ada batas yang boleh memaksa keputusan otomatis>
```

7 jenis pesan dalam sistem: PROPOSAL, PROBLEM_REPORT, SOLUTION_OFFER, RECOMMENDATION, HELP_REQUEST, LEARNING_SHARE, DECISION_NEEDED. Hanya DECISION_NEEDED yang ditujukan ke Human Gate.

Aturan main:
- Pesan sebaya adalah usulan, bukan perintah; keputusan Human Gate bukan pesan sebaya dan bersifat mengikat.
- Maksimal 2 hop penerusan berlaku untuk mencapai Human Gate: agen asal ke orchestrator (hop 1), orchestrator ke Human Gate (hop 2). Tidak ada rantai yang lebih panjang.
- Tidak ada kewajiban tanggapan berbatas waktu bagi Human Gate dan tidak ada keputusan yang lahir dari kedaluwarsa. Pesan yang belum dijawab tetap terbuka dan tidak boleh dieksekusi.
- Keputusan user disampaikan dalam bahasa percakapan atau lewat alur produk; orchestrator mencatatnya dan meneruskannya ke agen terkait sebagai pesan baru dengan REF ke DECISION_NEEDED asal.

Siapa yang boleh menjangkau Human Gate: hanya orchestrator sebagai penerus, atas nama agen mana pun. Agen lain tidak menghubungi Human Gate secara langsung.

## (g) Batas Wewenang dan DECISION_NEEDED

Daftar eksplisit hal yang hanya boleh diputuskan di node ini. Bagi semua agen lain, hal-hal berikut hanya boleh diusulkan:

- Mengubah anchor A1 sampai A10 mana pun, termasuk menafsir ulang isinya untuk kasus baru.
- Mengubah kalibrasi config v6: hrMaks 195, hrOutlierBatas 200, siang_standar_jam 7,0, kebutuhanTidurJam 8.
- Mengubah kontrak skema snapshot (schemaVersion 7), skema history.db, atau skema database Space salinan.
- Mengubah, menambah, atau melemahkan suite tes pipeline dan nilai acuannya.
- Mengubah prinsip 3 lapis, lantai faktual AI, aturan tampilan, atau jendela larangan D12.
- Mengonfirmasi simpan, ubah, atau hapus catatan MCU dan lab.
- Mengaktifkan, mengubah jadwal, atau mematikan cron salinan; menyetujui deploy Space salinan dan rilis pipeline salinan yang menyentuh kontrak.
- Mengubah graph: node, edge, peran, batas putaran feedback, dan versi graph.
- Mengaktifkan eksekusi paralel runtime dan otomasi runtime pesan antar agen.
- Menambah sumber data, layanan berbayar, atau fitur produksi baru.
- Menghapus data historis, raw, atau snapshot baik terakhir.

## (h) Kondisi Berhenti dan Eskalasi

Dari sisi sistem, pekerjaan yang menunggu keputusan berhenti dengan aman:

- Run atau perubahan yang menunggu persetujuan tidak berjalan sebagian. Keadaan terakhir yang sah (snapshot baik terakhir, config terakhir, graph versi terakhir) tetap berlaku.
- DECISION_NEEDED yang belum dijawab dicatat sebagai terbuka oleh orchestrator dan boleh diingatkan secara berkala, tanpa mengubah statusnya menjadi disetujui.
- Bila keputusan user bertentangan dengan anchor yang masih berlaku, yang berlaku adalah keputusan eksplisit terbaru user — dan orchestrator wajib mencatatnya sebagai perubahan anchor atau keputusan tercatat di dokumen salinan sebelum diterapkan, agar tidak ada perubahan diam-diam.
- Eskalasi berhenti di node ini: tidak ada tingkat di atas Human Gate di dalam graph. Keputusan user adalah akhir rantai untuk semua sengketa dan semua perubahan beku.

## Lapis S — Siklus Belajar (D112-G)
Langkah awal resmi setiap siklus agen ini: **baca `docs/learning/LEARNING_DIGEST.md`** sebelum bekerja (digest dihasilkan kode oleh `learning_cycle.py` dari registri kesalahan + log run). Di akhir siklus: catat run ke `docs/learning/RUN_LOG.jsonl` (lewat `learning_cycle.py append`), klasifikasikan setiap kegagalan/koreksi ke `docs/learning/ERROR_REGISTRY.json` beserta pengawal permanennya, dan perbarui papan skor. Usulan perbaikan atas piagam/alur kerja sendiri diajukan berformat DECISION_NEEDED/RECOMMENDATION ke registri `docs/learning/IMPROVEMENT_PROPOSALS.md` — dinilai bayangan dulu; yang menyentuh kontrak/skema/ambang gerbang/kalibrasi/anchor beku wajib keputusan user tercatat. Batas keras: agen ini TIDAK mengubah anchor A1–A10, kalibrasi beku, ambang gerbang statistik, atau kontrak tes atas inisiatif sendiri, dan tidak ada pembelajaran yang melemahkan gerbang. Desain lengkap: `docs/SELF_IMPROVING_SYSTEM.md`. Hak permintaan skill (D119-G): bila menemukan kelemahan pada diri sendiri atau pada sistem, agen ini boleh mengajukan permintaan skill ke Agen R&D lewat registri `docs/learning/SKILL_REQUESTS.md` + pesan HELP_REQUEST topik "skill" (mekanisme: `docs/SELF_IMPROVING_SYSTEM.md` Bagian 8).
