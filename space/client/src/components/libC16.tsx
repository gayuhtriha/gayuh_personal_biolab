// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 16 dari 38; perilaku identik, hanya struktur berkas.
import { useQuery } from "@tanstack/react-query";
import { Activity, ClipboardPaste, Download, FileText, Footprints, HeartPulse, Moon } from "lucide-react";
import { api } from "../api";
import type { Healthspan, HrMalam, KecerdasanLari, KerataanMinggu, PitaHrv, RencanaAdaptif, StresResiliensi } from "../viewModels/libC02";
import { pitaHrvView } from "../viewModels/libC03";
import { hrMalamView, kerataanMingguView } from "../viewModels/libC04";
import { BLUEPRINT_CARD_CLASS, BlueprintCardHead, BlueprintExpander, KartuLabelSumber } from "./libC14";
import { LAPORAN_PDF_INFO, kecerdasanLariSesiView, keteranganTanggalLaporanPdf, labelDataSampaiLaporanPdf, petaPengaruhTidurView, rencanaAdaptifView, stresResiliensiView } from "../viewModels/libC05";

// Kartu Pita HRV (SI-13, D141-G) di Dashboard lapisan 2, sesudah
// kartu Pola Wawasan. Render MURNI dari pitaHrvView: judul + satu
// baris ringkas (posisi saat ini) + angka kunci menonjol (nilai
// gulir 7 malam vs pita pribadi); rincian cara membaca + CV +
// catatan kejujuran di expander. statusData "belum cukup" →
// keadaan jujur tanpa angka; blok absen → kartu tidak dirender.
export function PitaHrvCard({ block }: { block: PitaHrv | null | undefined }) {
  const vm = pitaHrvView(block);
  if (!vm.tampil) return null;
  return (
    <section aria-label={vm.judul} className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<HeartPulse size={16} strokeWidth={1.5} />} title={vm.judul} />
      {vm.belumCukup ? (
        <>
          {vm.ringkas ? <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{vm.ringkas}</p> : null}
          {vm.alasan ? <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">{vm.alasan}</p> : null}
          {vm.jendelaTeks ? <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">{vm.jendelaTeks}</p> : null}
          {vm.baselineTeks ? <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{vm.baselineTeks}</p> : null}
        </>
      ) : (
        <>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <span className="flex items-baseline gap-1.5">
              <span className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{vm.gulirTeks ?? "—"}</span>
              <span className="text-xs text-[var(--dim)]">{vm.gulirSub ?? "rata-rata 7 malam terakhir"}</span>
            </span>
            <span className="flex items-baseline gap-1.5">
              <span className="font-display text-2xl font-semibold leading-none text-[var(--text)]">{vm.pitaTeks ?? "—"}</span>
              <span className="text-xs text-[var(--dim)]">pita normalmu</span>
            </span>
          </p>
          {vm.ringkas ? <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{vm.ringkas}</p> : null}
          <p className="mt-1.5"><KartuLabelSumber label="dari datamu sendiri" /></p>
          <BlueprintExpander label="Cara membaca pita ini">
            <p className="text-sm leading-relaxed text-[var(--text)]">
              Pita ini adalah rentang HRV yang biasa untukmu: dibentuk dari kebiasaan 28 hari sebelumnya{vm.baselineTeks ? ` (${vm.baselineTeks})` : ""}. Yang dibandingkan bukan HRV satu malam, melainkan rata-rata 7 malam terakhir{vm.jendelaTeks ? ` — ${vm.jendelaTeks}` : ""}. Selama rata-rata itu berada di dalam pita, keadaanmu masih dalam kebiasaanmu sendiri; di bawah pita berarti rata-rata 7 malammu lebih rendah dari biasanya, di atas pita berarti lebih tinggi dari biasanya.
            </p>
            <dl className="space-y-1.5 text-sm">
              {vm.lnTeks ? (
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-[var(--dim)]">Rata-rata 7 malam (skala log)</dt>
                  <dd className="font-semibold text-[var(--text)]">{vm.lnTeks}</dd>
                </div>
              ) : null}
              {vm.cvTeks ? (
                <div className="flex flex-wrap justify-between gap-2">
                  <dt className="text-[var(--dim)]">Naik-turun 7 hari terakhir (CV)</dt>
                  <dd className="font-semibold text-[var(--text)]">{vm.cvTeks}</dd>
                </div>
              ) : null}
            </dl>
            {vm.cvTeks ? (
              <p className="text-2xs leading-relaxed text-[var(--dim)]">
                CV menunjukkan seberapa besar HRV-mu berayun dari malam ke malam dalam 7 hari terakhir: angka kecil berarti stabil, angka besar berarti naik-turunnya lebar. Angka ini hanya gambaran — tidak ada vonis baik atau buruk darinya.
              </p>
            ) : null}
            {vm.labelBlok ? <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.labelBlok}</p> : null}
            {vm.catatanBlok ? <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.catatanBlok}</p> : null}
            <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.catatanKejujuran}</p>
          </BlueprintExpander>
        </>
      )}
    </section>
  );
}

// Kartu Detak Jantung Malam (SI-26, bundel D142-G) — Dashboard lapis
// 2. Ramping: nilai malam terakhir menonjol; statusData "belum cukup"
// tampil jujur di badan kartu sementara nilai malam tetap terlihat.
export function HrMalamCard({ block }: { block: HrMalam | null | undefined }) {
  const vm = hrMalamView(block);
  if (!vm.tampil) return null;
  return (
    <section aria-label={vm.judul} className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<Moon size={16} strokeWidth={1.5} />} title={vm.judul} />
      {vm.cukup ? (
        <>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <span className="flex items-baseline gap-1.5">
              <span className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{vm.medianTeks ?? "—"}</span>
              <span className="text-xs text-[var(--dim)]">detak tengah malam terakhir</span>
            </span>
            {vm.minimumTeks ? (
              <span className="flex items-baseline gap-1.5">
                <span className="font-display text-2xl font-semibold leading-none text-[var(--text)]">{vm.minimumTeks}</span>
                <span className="text-xs text-[var(--dim)]">terendah semalam</span>
              </span>
            ) : null}
          </p>
          {vm.ringkas ? <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{vm.ringkas}</p> : null}
          {vm.baselineTeks ? <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Pembanding: {vm.baselineTeks}.</p> : null}
          <p className="mt-1.5"><KartuLabelSumber label="dari datamu sendiri" /></p>
          <BlueprintExpander label="Cara membaca angka ini">
            {vm.cakupanTeks ? <p className="text-xs leading-relaxed text-[var(--dim)]">Dihitung {vm.cakupanTeks}.</p> : null}
            {vm.catatan ? <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
            {vm.metode ? <p className="text-2xs leading-relaxed text-[var(--dim)]">{vm.metode}</p> : null}
          </BlueprintExpander>
        </>
      ) : (
        <>
          {vm.medianTeks || vm.minimumTeks ? (
            <p className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
              {vm.medianTeks ? (
                <span className="flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{vm.medianTeks}</span>
                  <span className="text-xs text-[var(--dim)]">detak tengah malam terakhir</span>
                </span>
              ) : null}
              {vm.minimumTeks ? (
                <span className="flex items-baseline gap-1.5">
                  <span className="font-display text-2xl font-semibold leading-none text-[var(--text)]">{vm.minimumTeks}</span>
                  <span className="text-xs text-[var(--dim)]">terendah semalam</span>
                </span>
              ) : null}
            </p>
          ) : null}
          {vm.ringkas ? <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{vm.ringkas}</p> : null}
          {vm.statusTeks ? <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{vm.statusTeks}</p> : null}
          <BlueprintExpander label="Kenapa pembandingnya belum ada">
            {vm.alasan ? <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.alasan}.</p> : null}
            {vm.cakupanTeks ? <p className="text-xs leading-relaxed text-[var(--dim)]">Nilai malam terakhir dihitung {vm.cakupanTeks}.</p> : null}
            {vm.catatan ? <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
            {vm.metode ? <p className="text-2xs leading-relaxed text-[var(--dim)]">{vm.metode}</p> : null}
          </BlueprintExpander>
        </>
      )}
    </section>
  );
}

// Kartu Kerataan Minggu Latihan (SI-27, bundel D142-G) — Dashboard
// lapis 2. Ditafsir HANYA terhadap riwayat pribadi; tidak ada ambang
// umum/literatur yang ditampilkan di kartu ini.
export function KerataanMingguCard({ block }: { block: KerataanMinggu | null | undefined }) {
  const vm = kerataanMingguView(block);
  if (!vm.tampil) return null;
  return (
    <section aria-label={vm.judul} className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<Activity size={16} strokeWidth={1.5} />} title={vm.judul} />
      {vm.cukup ? (
        <>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <span className="flex items-baseline gap-1.5">
              <span className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{vm.kerataanTeks ?? "—"}</span>
              <span className="text-xs text-[var(--dim)]">kerataan minggu ini</span>
            </span>
            {vm.persentilTeks ? <span className="text-xs text-[var(--dim)]">{vm.persentilTeks}</span> : null}
          </p>
          {vm.ringkas ? <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{vm.ringkas}</p> : null}
          <p className="mt-1.5"><KartuLabelSumber label="dari datamu sendiri" /></p>
          <BlueprintExpander label="Cara membaca angka ini">
            <p className="text-sm leading-relaxed text-[var(--text)]">
              Angka kerataan membandingkan sebaran beban harianmu minggu ini dengan beban rata-ratanya: mendekati 0 berarti bebanmu menyebar — ada hari berat dan hari ringan; semakin besar berarti bebanmu makin merata dari hari ke hari. Penilaiannya hanya terhadap minggumu sendiri, bukan terhadap patokan umum.
            </p>
            {vm.bebanTeks ? <p className="text-xs leading-relaxed text-[var(--dim)]">Minggu ini: {vm.bebanTeks}.</p> : null}
            {vm.catatan ? <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
            {vm.metode ? <p className="text-2xs leading-relaxed text-[var(--dim)]">{vm.metode}</p> : null}
          </BlueprintExpander>
        </>
      ) : (
        <>
          {vm.alasan ? <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{vm.alasan}</p> : null}
          {vm.catatan ? <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
        </>
      )}
    </section>
  );
}

// Bagian Kecerdasan Lari (M4) di halaman detail aktivitas lari.
export function KecerdasanLariSection({ block, activityId }: { block: KecerdasanLari | null | undefined; activityId: number | null | undefined }) {
  const vm = kecerdasanLariSesiView(block, activityId);
  if (!vm.tampil) return null;
  return (
    <section aria-label="Kecerdasan Lari" className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <BlueprintCardHead icon={<Footprints size={16} strokeWidth={1.5} />} title="Kecerdasan Lari" />
      <dl className="mt-2 space-y-1.5 text-sm">
        {vm.efTeks ? (
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-[var(--dim)]">Efisiensi lari (EF)</dt>
            <dd className="font-semibold text-[var(--text)]">{vm.efTeks}</dd>
          </div>
        ) : null}
        {vm.decouplingKata || vm.decouplingLabel ? (
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-[var(--dim)]">Daya tahan paruh kedua</dt>
            <dd className="font-semibold text-[var(--text)]">{vm.decouplingKata ?? vm.decouplingLabel}</dd>
          </div>
        ) : null}
      </dl>
      {vm.decouplingKata && vm.decouplingLabel ? (
        <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Penilaian pelatih: {vm.decouplingLabel}{vm.decouplingPersenTeks ? <> (penurunan irama {vm.decouplingPersenTeks})</> : null}.</p>
      ) : null}
      {!vm.sumberSeri ? (
        <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Seri detak sesi ini tidak tersedia, jadi daya tahan paruh kedua belum bisa dinilai untuk sesi ini.</p>
      ) : null}
      {vm.lonjakanTerdeteksi && vm.lonjakanLabel ? (
        <div className="mt-2">
          <span className="inline-flex items-center rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs font-semibold text-[var(--amber)] ring-1 ring-[var(--border)]">{vm.lonjakanLabel}</span>
          {vm.lonjakanRasioTeks ? (
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">
              Jarak sesi ini {vm.lonjakanRasioTeks}{vm.lonjakanDasarTeks ? ` (${vm.lonjakanDasarTeks})` : ""}. Penanda ini hanya menggambarkan jaraknya — bukan ramalan cedera.
            </p>
          ) : null}
        </div>
      ) : null}
      {vm.ringkasanLonjakanTeks ? (
        <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">{vm.ringkasanLonjakanTeks}</p>
      ) : null}
      {vm.cadencePeringatan ? (
        <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs font-medium leading-relaxed text-[var(--amber)] ring-1 ring-[var(--border)]" role="note">{vm.cadencePeringatan}</p>
      ) : null}
    </section>
  );
}

// Expander Stres & Ketahanan (M7) di dalam kartu stres.
export function StresKetahananExpander({ block }: { block: StresResiliensi | null | undefined }) {
  const vm = stresResiliensiView(block);
  if (!vm.tampil) return null;
  return (
    <div className="mt-3 border-t border-[var(--border)] pt-1">
      <BlueprintExpander label="Stres & Ketahanan">
        {vm.kelasHari ? (
          <p className="text-sm leading-relaxed text-[var(--text)]">
            Hari ini termasuk <strong>{vm.kelasHari === "kerja/mental" ? "hari kerja/mental" : vm.kelasHari === "fisik" ? "hari fisik" : vm.kelasHari === "campuran" ? "hari campuran" : "hari ringan"}</strong>
            {vm.alasanHari ? <> — {vm.alasanHari}</> : null}.
          </p>
        ) : null}
        {vm.hitungan.length > 0 ? (
          <p className="text-xs leading-relaxed text-[var(--dim)]">14 hari terakhir: {vm.hitungan.map((h) => `${h.label} ${h.jumlah}`).join(" · ")}.</p>
        ) : null}
        {vm.lag.length > 0 ? (
          <div>
            <p className="text-xs font-semibold text-[var(--dim)]">Sesudah hari berat, biasanya:</p>
            <ul className="mt-1 space-y-1.5">
              {vm.lag.map((l, i) => (
                <li key={i} className="text-sm leading-relaxed text-[var(--text)]">
                  <span className="font-semibold">{l.lagLabel}:</span> {l.metrikLabel} {l.arahTeks}
                  {l.keyakinanTeks ? <span className="text-[var(--dim)]"> · {l.keyakinanTeks}</span> : null}
                </li>
              ))}
            </ul>
            {vm.catatanLag ? <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{vm.catatanLag}</p> : null}
          </div>
        ) : null}
        {vm.resiliensi.length > 0 ? (
          <div>
            <p className="text-xs font-semibold text-[var(--dim)]">Ketahanan 4 pekan terakhir:</p>
            <ul className="mt-1 space-y-1">
              {vm.resiliensi.map((w, i) => (
                <li key={i} className="text-sm leading-relaxed text-[var(--text)]">
                  {w.rentangTeks}: {w.label ?? `${w.stresTinggi ?? 0} hari stres tinggi · ${w.pemulihan ?? 0} hari pemulihan`}
                </li>
              ))}
            </ul>
            {vm.catatanResiliensi ? <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{vm.catatanResiliensi}</p> : null}
          </div>
        ) : null}
        {vm.decay ? (
          <p className="text-xs leading-relaxed text-[var(--dim)]">Waktu pulih stres {vm.decay.statusTeks}{vm.decay.alasan ? <> — {vm.decay.alasan}</> : null}</p>
        ) : null}
      </BlueprintExpander>
    </div>
  );
}

// Kartu Peta Pengaruh Tidur (M9) di Tren.
export function PetaPengaruhTidurCard({ block }: { block: Healthspan | null | undefined }) {
  const vm = petaPengaruhTidurView(block);
  if (!vm.tampil) return null;
  return (
    <section aria-label="Peta Pengaruh Tidur" className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<Moon size={16} strokeWidth={1.5} />} title="Peta Pengaruh Tidur" />
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[430px] text-left text-sm">
          <thead>
            <tr className="text-xs text-[var(--dim)]">
              <th scope="col" className="py-1 pr-2 font-semibold">Lama tidur</th>
              <th scope="col" className="py-1 pr-2 font-semibold">Detak istirahat esok</th>
              <th scope="col" className="py-1 pr-2 font-semibold">Daya pulih esok (HRV)</th>
              <th scope="col" className="py-1 font-semibold">Keyakinan</th>
            </tr>
          </thead>
          <tbody>
            {vm.bins.map((b) => (
              <tr key={b.label} className="border-t border-[var(--border)]">
                <td className="py-1.5 pr-2 font-semibold text-[var(--text)]">{b.label}<span className="block text-2xs font-normal text-[var(--dim)]">{b.nTeks}</span></td>
                <td className="py-1.5 pr-2 text-[var(--text)]">{b.rhrTeks ?? "—"}</td>
                <td className="py-1.5 pr-2 text-[var(--text)]">{b.hrvTeks ?? "—"}</td>
                <td className="py-1.5 text-[var(--dim)]">{b.keyakinanTeks ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {vm.ambangTeks ? <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{vm.ambangTeks}</p> : null}
      {vm.tahun ? (
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">Perbandingan tahun-ke-tahun: {vm.tahun.status}{vm.tahun.alasan ? <> — {vm.tahun.alasan}</> : null}.</p>
      ) : null}
      {vm.catatanBin ? <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{vm.catatanBin}</p> : null}
      {vm.catatan ? <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
    </section>
  );
}

// Kartu Rencana Pekan Ini (M11) di Tren.
export function RencanaPekanIniCard({ block }: { block: RencanaAdaptif | null | undefined }) {
  const vm = rencanaAdaptifView(block);
  if (!vm.tampil) return null;
  const chipWarna = (k: string) => k === "Olahraga utama" ? "var(--accent)" : k === "Istirahat" ? "var(--dim)" : "var(--cyan)";
  return (
    <section aria-label="Rencana Pekan Ini" className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<ClipboardPaste size={16} strokeWidth={1.5} />} title="Rencana Pekan Ini" />
      <ul>
        {vm.hari.map((h) => (
          <li key={`${h.namaHari}-${h.tanggalTeks}`} className="border-b border-[var(--border)] py-2.5 first:pt-2 last:border-0 last:pb-0">
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-[var(--text)]">{h.namaHari}</span>
              <span className="text-xs text-[var(--dim)]">{h.tanggalTeks}</span>
              <span className="inline-flex items-center rounded-full px-2 py-0.5 text-2xs font-semibold text-[#0f172a]" style={{ backgroundColor: chipWarna(h.kategori) }}>{h.kategori}</span>
            </p>
            <p className="mt-0.5 text-sm leading-relaxed text-[var(--text)]">{h.fokus}</p>
            {h.alasan ? <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{h.alasan}</p> : null}
          </li>
        ))}
      </ul>
      {vm.catatan ? <p className="mt-2 text-xs font-medium leading-relaxed text-[var(--dim)]">{vm.catatan}.</p> : null}
      {vm.catatanBahasa ? <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{vm.catatanBahasa}</p> : null}
    </section>
  );
}

// Kartu Laporan PDF (M13) di Dashboard — dengan tombol unduh SUNGGUHAN
// (perintah user 2026-12-03 00:22, menggantikan kartu info ketersediaan
// lama di Diagnostik yang tanpa unduhan): action getLaporanPdfUnduhan
// memeriksa kesegaran dulu (D183-G 1d), membaca ketiga berkas PDF
// pipeline nyata lewat privileged daftar putih, menyimpannya sebagai
// blob Space, dan mengembalikan URL unduhnya. Selama URL belum tiba /
// berkas belum bisa disiapkan, baris tampil TANPA tautan (tidak ada
// tombol unduh palsu). Tanggal terbit, teks periode, dan nama berkas
// unduhan semuanya dari jawaban action (diturunkan server dari berkas
// aktual + data_sampai penunjuk) — tidak ada label bertanggal beku.
export function LaporanPdfCard() {
  const unduhan = useQuery({ queryKey: ["laporanPdfUnduhan"], queryFn: () => api.getLaporanPdfUnduhan({}) });
  const data = unduhan.data;
  const tanggalTeks = data?.tanggalTeks && data.tanggalTeks !== "—" ? data.tanggalTeks : null;
  // D185-G Bagian 4(a): baris eksplisit dari dataSampai/syncId respons
  // (fungsi murni labelDataSampaiLaporanPdf) — BUKAN tanggal terbit di
  // subjudul ("terbitan terakhir …"): keduanya info berbeda — tanggal
  // terbit = kapan berkas dibuat, "Data sampai" = tanggal data terakhir
  // yang dipakai laporan — jadi keduanya dipertahankan berdampingan.
  const labelDataSampai = labelDataSampaiLaporanPdf(data);
  // D186-G Bagian 2(b-i): satu baris keterangan yang membedakan arti
  // "Data sampai" vs "terbitan terakhir" — berdampingan dengan baris
  // "Data sampai" di atas (baris itu sendiri TIDAK diubah).
  const keteranganTanggal = keteranganTanggalLaporanPdf(data);
  return (
    <section aria-label="Laporan PDF" className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<FileText size={16} strokeWidth={1.5} />} title="Laporan PDF" />
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        Tiga laporan PDF dari data jam Garminmu{tanggalTeks ? <> — terbitan terakhir {tanggalTeks}</> : null}, siap diunduh.
      </p>
      {labelDataSampai ? (
        <p className="mt-1 text-xs font-medium leading-relaxed text-[var(--text)]">{labelDataSampai}</p>
      ) : null}
      {keteranganTanggal ? (
        <p className="mt-0.5 text-2xs leading-relaxed text-[var(--dim)]">{keteranganTanggal}</p>
      ) : null}
      <ul className="mt-1">
        {LAPORAN_PDF_INFO.berkas.map((b) => {
          const row = data?.berkas.find((r) => r.id === b.id);
          const periodeTeks = row?.periodeTeks ? row.periodeTeks : null;
          const namaBerkas = row?.namaBerkas ? row.namaBerkas : null;
          return (
            <li key={b.id} className="flex items-center justify-between gap-3 border-b border-[var(--border)] py-1.5 last:border-0">
              <div className="min-w-0">
                <p className="text-sm font-medium leading-snug text-[var(--text)]">{b.label}</p>
                {periodeTeks ? <p className="text-xs leading-snug text-[var(--dim)]">{periodeTeks}</p> : null}
              </div>
              {row?.urlUnduh ? (
                <a
                  href={row.urlUnduh}
                  download={namaBerkas ?? undefined}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Unduh ${b.label}${periodeTeks ? `, ${periodeTeks}` : ""}`}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3.5 text-sm font-semibold text-[var(--accent)] ring-1 ring-[var(--border)]"
                >
                  <Download size={16} strokeWidth={1.5} aria-hidden /> Unduh
                </a>
              ) : (
                <span className="inline-flex min-h-[44px] shrink-0 items-center text-xs text-[var(--dim)]">
                  {unduhan.isPending ? "Menyiapkan…" : "Belum tersedia"}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-1.5 text-2xs leading-relaxed text-[var(--dim)]">{LAPORAN_PDF_INFO.catatan}</p>
    </section>
  );
}
