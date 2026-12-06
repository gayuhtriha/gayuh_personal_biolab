// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 15 dari 38; perilaku identik, hanya struktur berkas.
import { Activity, FileText, Gauge, Moon, Radar, Repeat } from "lucide-react";
import type { BebanLatihan, BriefMalam, Kesiapan, PelatihTidur, PolaWawasan, RadarAnomali } from "../viewModels/libC02";
import { bebanLatihanView, briefMalamView, kesiapanView, pelatihTidurView } from "../viewModels/libC04";
import { radarAnomaliView } from "../viewModels/libC05";
import { BLUEPRINT_CARD_CLASS, BlueprintCardHead, BlueprintExpander, KartuLabelSumber } from "./libC14";
import { bahasaAwamTeks } from "../viewModels/libC02";
import { polaWawasanView } from "../viewModels/libC03";
import { Suspense, lazy } from "react";
// WP-5 lanjutan (batas muat malas): grafik Beban Latihan memakai pustaka
// grafik (Recharts) — dimuat malas agar Recharts keluar dari bundel awal.
const BebanLatihanChart = lazy(() => import("./BebanLatihanChart").then((m) => ({ default: m.BebanLatihanChart })));

// Kartu Kesiapan Hari Ini (M1) — Dashboard lapisan 1.
export function KesiapanCard({ block }: { block: Kesiapan | null | undefined }) {
  const vm = kesiapanView(block);
  if (!vm.tampil) return null;
  const zonaWarna = vm.zonaKelas === "hijau" ? "var(--lime)" : vm.zonaKelas === "kuning" ? "var(--amber)" : vm.zonaKelas === "merah" ? "var(--rose)" : "var(--dim)";
  return (
    <section aria-label="Kesiapan Hari Ini" className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<Gauge size={16} strokeWidth={1.5} />} title="Kesiapan Hari Ini" />
      {vm.aktif ? (
        <>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="font-display text-5xl font-semibold leading-none text-[var(--text)]">{vm.skor}</span>
            <span className="text-sm text-[var(--dim)]">dari 100</span>
            {vm.zonaKata ? (
              <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold text-[#0f172a]" style={{ backgroundColor: zonaWarna }}>{vm.zonaKata}</span>
            ) : null}
          </p>
          {vm.alasan ? <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{bahasaAwamTeks(vm.alasan) ?? vm.alasan}</p> : null}
          {vm.labelSebabZona ? (
            <p className="mt-2">
              <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold" style={{ backgroundColor: "rgba(251, 113, 133, 0.16)", color: "var(--rose)" }}>{vm.labelSebabZona}</span>
            </p>
          ) : null}
          {vm.arahAktivitas ? <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{vm.arahAktivitas}</p> : null}
          <BlueprintExpander label="Rincian skor">
            <ul className="space-y-2.5">
              {vm.komponen.map((k) => (
                <li key={k.kunci}>
                  <p className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--text)]">{k.label}</span>
                    <span className="text-sm text-[var(--dim)]">
                      skor <strong className="text-[var(--text)]">{k.skorTeks ?? "—"}</strong>
                      {k.bobotPersen != null ? <> · bobot {k.bobotPersen}%</> : null}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{k.penjelasan}</p>
                  {k.detailTeks ? <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{k.detailTeks}</p> : null}
                </li>
              ))}
            </ul>
            {vm.batasTeks ? <p className="text-xs font-medium leading-relaxed text-[var(--amber)]">{vm.batasTeks}</p> : null}
            {vm.keyakinanTeks ? <p className="text-xs leading-relaxed text-[var(--dim)]">Keyakinan: {vm.keyakinanTeks}</p> : null}
            {vm.catatan ? <p className="text-2xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
          </BlueprintExpander>
        </>
      ) : (
        <>
          {vm.belumCukupTeks ? <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{vm.belumCukupTeks}</p> : null}
          {vm.komponenHilangTeks ? <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">{vm.komponenHilangTeks}</p> : null}
        </>
      )}
    </section>
  );
}

// Kartu Radar Kondisi Tubuh (M8) — catatan "bukan diagnosis" dari
// blok SELALU tampil di badan kartu, bukan hanya di expander.
export function RadarKondisiCard({ block }: { block: RadarAnomali | null | undefined }) {
  const vm = radarAnomaliView(block);
  if (!vm.tampil) return null;
  const warna = vm.statusKelas === "tenang" ? "var(--lime)" : vm.statusKelas === "pantau" ? "var(--amber)" : vm.statusKelas === "waspada" ? "var(--rose)" : "var(--dim)";
  return (
    <section aria-label="Radar Kondisi Tubuh" className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead
        icon={<Radar size={16} strokeWidth={1.5} />}
        title="Radar Kondisi Tubuh"
        chip={vm.statusKata ? (
          <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold text-[#0f172a]" style={{ backgroundColor: warna }}>{vm.statusKata}</span>
        ) : undefined}
      />
      <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">
        {vm.jumlahSinyal != null && vm.jumlahSinyal > 0 ? `${vm.jumlahSinyal} tanda tubuh bergeser dari kebiasaanmu hari ini.` : "Tidak ada tanda tubuh yang bergeser berarti hari ini."}
      </p>
      {vm.catatan ? <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
      {(vm.sinyalAktif.length > 0 || vm.konteksCatatan || vm.catatanSidikJari) ? (
        <BlueprintExpander label="Tanda yang terpantau">
          {vm.sinyalAktif.length > 0 ? (
            <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-[var(--text)]">
              {vm.sinyalAktif.map((s) => <li key={s.kunci}>{s.label}</li>)}
            </ul>
          ) : null}
          {vm.konteksCatatan ? <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.konteksCatatan}</p> : null}
          {vm.riwayatTotal != null ? <p className="text-xs leading-relaxed text-[var(--dim)]">Dalam 28 hari terakhir radar mencatat {vm.riwayatTotal} hari dengan tanda bergeser.</p> : null}
          {vm.catatanSidikJari ? <p className="text-xs leading-relaxed text-[var(--dim)]">Sidik jari pra-sakit: {vm.catatanSidikJari}.</p> : null}
        </BlueprintExpander>
      ) : null}
    </section>
  );
}

// Kartu Brief Malam (M10) — baris blok apa adanya + label sumber.
export function BriefMalamCard({ block }: { block: BriefMalam | null | undefined }) {
  const vm = briefMalamView(block);
  if (!vm.tampil) return null;
  return (
    <section aria-label={vm.judul ?? "Brief malam"} className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<FileText size={16} strokeWidth={1.5} />} title={vm.judul ?? "Brief malam"} />
      <ul>
        {vm.baris.map((b, i) => (
          <li key={i} className="border-b border-[var(--border)] py-2.5 first:pt-2 last:border-0 last:pb-0">
            <p className="text-sm leading-relaxed text-[var(--text)]">{b.teks}</p>
            {b.sumber ? <p className="mt-1.5"><KartuLabelSumber label={b.sumber} /></p> : null}
          </li>
        ))}
      </ul>
      {vm.targetTidur ? (
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2 text-sm text-[var(--text)]">
          <span>Target tidur malam ini</span>
          <span className="font-display text-2xl font-semibold leading-none">{vm.targetTidur.jam}</span>
          {vm.targetTidur.bertahapJam ? <span className="text-xs text-[var(--dim)]">lewat jalur bertahap: {vm.targetTidur.bertahapJam}</span> : null}
          {vm.targetTidur.sumber ? <KartuLabelSumber label={vm.targetTidur.sumber} /> : null}
        </p>
      ) : null}
      {vm.persiapan ? (
        <div className="mt-2 border-t border-[var(--border)] pt-2.5">
          <p className="text-sm leading-relaxed text-[var(--text)]">{vm.persiapan.teks}</p>
          {vm.persiapan.sumber ? <p className="mt-1.5"><KartuLabelSumber label={vm.persiapan.sumber} /></p> : null}
        </div>
      ) : null}
      {vm.catatanBahasa ? <p className="mt-2 text-2xs leading-relaxed text-[var(--dim)]">{vm.catatanBahasa}</p> : null}
    </section>
  );
}

// Kartu Beban Latihan (M2, TRIMP) — Dashboard lapisan 2.
export function BebanLatihanCard({ block }: { block: BebanLatihan | null | undefined }) {
  const vm = bebanLatihanView(block);
  if (!vm.tampil) return null;
  return (
    <section aria-label="Beban Latihan" className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<Activity size={16} strokeWidth={1.5} />} title="Beban Latihan" />
      <p className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <span className="flex items-baseline gap-1.5">
          <span className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{vm.trimpHariIniTeks ?? "—"}</span>
          <span className="text-xs text-[var(--dim)]">beban hari ini (TRIMP)</span>
        </span>
        {vm.formKata ? (
          <span className="flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-semibold leading-none text-[var(--text)]">{vm.formKata}</span>
            <span className="text-xs text-[var(--dim)]">Form {vm.tsbTeks ?? ""}</span>
          </span>
        ) : null}
      </p>
      <BlueprintExpander label="Rincian beban">
        {vm.seri.length > 0 ? (
          <Suspense
            fallback={(
              <div>
                <p className="text-xs font-semibold text-[var(--dim)]">Beban harian 28 hari terakhir (TRIMP)</p>
                <div className="mt-1.5 flex h-40 w-full items-center justify-center" role="status" aria-label="Memuat grafik beban latihan">
                  <p className="text-xs text-[var(--dim)]">Memuat grafik…</p>
                </div>
              </div>
            )}
          >
            <BebanLatihanChart seri={vm.seri} />
          </Suspense>
        ) : null}
        <dl className="space-y-1.5 text-sm">
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-[var(--dim)]">Beban 7 hari (kelelahan yang menumpuk)</dt>
            <dd className="font-semibold text-[var(--text)]">{vm.atlTeks ?? "—"}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-[var(--dim)]">Kebugaran dasar 42 hari</dt>
            <dd className="font-semibold text-[var(--text)]">{vm.ctlTeks ?? "—"}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-[var(--dim)]">Form (kesegaran)</dt>
            <dd className="font-semibold text-[var(--text)]">{vm.formKata ?? "—"}{vm.tsbTeks ? ` (${vm.tsbTeks})` : ""}</dd>
          </div>
        </dl>
        {vm.acwrTeks ? (
          <div className="rounded-lg bg-[var(--surface2)] px-3 py-2 ring-1 ring-[var(--border)]">
            <p className="text-sm text-[var(--text)]">
              Perbandingan beban versi TRIMP: <strong>{vm.acwrTeks}</strong>{vm.acwrLabel ? <> — {vm.acwrLabel}</> : null}
            </p>
            {vm.acwrMetode ? <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">Metode: {vm.acwrMetode}. Ini berbeda dari angka &quot;Beban latihan&quot; di kartu Physical Strain yang memakai metode lama (beban sesi) — keduanya ditampilkan dengan label metodenya masing-masing.</p> : null}
          </div>
        ) : null}
        {vm.fokus ? (
          <div>
            <p className="text-xs font-semibold text-[var(--dim)]">Fokus beban 4 minggu terakhir</p>
            <ul className="mt-1 space-y-0.5 text-sm text-[var(--text)]">
              {vm.fokus.rendahTeks ? <li>Aerobik ringan: {vm.fokus.rendahTeks}</li> : null}
              {vm.fokus.tinggiTeks ? <li>Aerobik kuat: {vm.fokus.tinggiTeks}</li> : null}
              {vm.fokus.anaerobikTeks ? <li>Sangat berat (anaerobik): {vm.fokus.anaerobikTeks}</li> : null}
            </ul>
            {vm.fokus.metode ? <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">{vm.fokus.metode}</p> : null}
          </div>
        ) : null}
        <p className="text-xs leading-relaxed text-[var(--dim)]">
          {vm.sesiTanpaHRJumlah === 0
            ? "Semua sesi pada 28 hari terakhir punya data detak jantung."
            : `${vm.sesiTanpaHRJumlah} sesi tanpa data detak jantung pada 28 hari terakhir — beban sesi itu ditandai "HR tidak tersedia", bukan nol.`}
        </p>
        {vm.catatan ? <p className="text-2xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
      </BlueprintExpander>
    </section>
  );
}

// Kartu Pelatih Tidur (M3) — Dashboard lapisan 2.
export function PelatihTidurCard({ block }: { block: PelatihTidur | null | undefined }) {
  const vm = pelatihTidurView(block);
  if (!vm.tampil) return null;
  return (
    <section aria-label="Pelatih Tidur" className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<Moon size={16} strokeWidth={1.5} />} title="Pelatih Tidur" />
      <p className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
        {vm.targetJam ? (
          <span className="flex items-baseline gap-1.5">
            <span className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{vm.targetJam}</span>
            <span className="text-xs text-[var(--dim)]">target mulai tidur malam ini</span>
          </span>
        ) : null}
        {vm.kebutuhanTeks ? (
          <span className="flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-semibold leading-none text-[var(--text)]">{vm.kebutuhanTeks}</span>
            <span className="text-xs text-[var(--dim)]">kebutuhan tidur malam ini</span>
          </span>
        ) : null}
      </p>
      <BlueprintExpander label="Rincian pelatih tidur">
        {vm.rincian.length > 0 ? (
          <dl className="space-y-1.5 text-sm">
            {vm.rincian.map((r) => (
              <div key={r.label} className="flex flex-wrap justify-between gap-2">
                <dt className="text-[var(--dim)]">{r.label}</dt>
                <dd className="font-semibold text-[var(--text)]">{r.nilai}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {vm.utangJamTeks ? (
          <p className="text-sm leading-relaxed text-[var(--text)]">
            Utang tidur 7 hari: <strong>{vm.utangJamTeks}</strong>
            {vm.utangLabel ? <span className="text-[var(--dim)]"> ({vm.utangLabel.replace(/^utang 7 hari /, "")})</span> : null}
            <span className="block text-xs text-[var(--dim)]">Angka ini bahan hitung pelatih tidur — kartu hutang tidur utama tetap menampilkan rentangnya sendiri.</span>
          </p>
        ) : null}
        {vm.jalurBertahapJam ? (
          <p className="text-sm leading-relaxed text-[var(--text)]">
            Jalur bertahap: majukan jam tidur 15 menit tiap pekan menuju target — jam tidur bertahapmu saat ini <strong>{vm.jalurBertahapJam}</strong>{vm.jamBangun ? <>, bangun rencana {vm.jamBangun}</> : null}.
          </p>
        ) : null}
        {vm.konsistensi ? (
          <p className="text-sm leading-relaxed text-[var(--text)]">
            Keteraturan tidur{vm.konsistensi.skorTeks ? <> skor <strong>{vm.konsistensi.skorTeks}</strong></> : null}
            {vm.konsistensi.nMalam ? <> dari {vm.konsistensi.nMalam} malam</> : null}
            {vm.konsistensi.mulaiTeks ? <>; {vm.konsistensi.mulaiTeks}</> : null}
            {vm.konsistensi.bangunTeks ? <>; {vm.konsistensi.bangunTeks}</> : null}.
          </p>
        ) : null}
        <dl className="space-y-1.5 text-sm">
          {vm.nadir ? (
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-[var(--dim)]">Titik terendah detak malam</dt>
              <dd className="font-semibold text-[var(--text)]">{vm.nadir.jam ?? "—"}{vm.nadir.bpmTeks ? ` · ${vm.nadir.bpmTeks}` : ""}</dd>
            </div>
          ) : null}
          {vm.midpoint ? (
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-[var(--dim)]">Titik tengah tidur</dt>
              <dd className="font-semibold text-[var(--text)]">{vm.midpoint.jam ?? "—"}</dd>
            </div>
          ) : null}
          {vm.recharge ? (
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-[var(--dim)]">Laju isi ulang Body Battery</dt>
              <dd className="font-semibold text-[var(--text)]">{vm.recharge.poinPerJamTeks ?? "—"}</dd>
            </div>
          ) : null}
        </dl>
        {vm.midpoint?.simpanganTeks ? <p className="text-xs leading-relaxed text-[var(--dim)]">Titik tengah tidur {vm.midpoint.simpanganTeks}.</p> : null}
        {vm.recharge ? <p className="text-xs leading-relaxed text-[var(--dim)]">Laju isi ulang semalam: {vm.recharge.chargedTeks ?? "—"}{vm.recharge.durasiTeks ? ` ${vm.recharge.durasiTeks}` : ""}.</p> : null}
        {vm.keyakinanTeks ? <p className="text-xs leading-relaxed text-[var(--dim)]">Keyakinan: {vm.keyakinanTeks}</p> : null}
        {vm.catatan ? <p className="text-2xs leading-relaxed text-[var(--dim)]">{vm.catatan}</p> : null}
      </BlueprintExpander>
    </section>
  );
}

// Kartu Pola Wawasan (keluarga W) — Dashboard lapisan 2 (Tahap 2
// D138-G, keputusan user 2026-12-03 09:56). Render MURNI dari blok
// polaWawasan lewat polaWawasanView: judul W08 + satu baris ringkas +
// angka kunci menonjol + label sumber; rincian di expander (rincian
// W08, daftar pola terbit lain, hitungan pola ditahan, catatan
// kejujuran). Blok absen → kartu tidak dirender sama sekali.
export function PolaWawasanCard({ block }: { block: PolaWawasan | null | undefined }) {
  const vm = polaWawasanView(block);
  if (!vm.tampil || !vm.w08) return null;
  return (
    <section aria-label={vm.judul} className={BLUEPRINT_CARD_CLASS}>
      <BlueprintCardHead icon={<Repeat size={16} strokeWidth={1.5} />} title={vm.judul} />
      <p className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <span className="flex items-baseline gap-1.5">
          <span className="font-display text-4xl font-semibold leading-none text-[var(--text)]">{vm.angkaKunciTeks ?? "—"}</span>
          <span className="text-xs text-[var(--dim)]">kekuatan hubungan{vm.angkaKunciSub ? ` · ${vm.angkaKunciSub}` : ""}</span>
        </span>
      </p>
      {vm.ringkas ? <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{vm.ringkas}</p> : null}
      <p className="mt-1.5"><KartuLabelSumber label={vm.labelSumber} /></p>
      <BlueprintExpander label="Rincian pola">
        <div>
          <p className="text-xs font-semibold text-[var(--dim)]">Rincian pola utama</p>
          <dl className="mt-1.5 space-y-1.5 text-sm">
            {vm.w08.rentangTeks ? (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-[var(--dim)]">Rentang keyakinan</dt>
                <dd className="font-semibold text-[var(--text)]">{vm.w08.rentangTeks}</dd>
              </div>
            ) : null}
            {vm.w08.pFdrTeks ? (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-[var(--dim)]">Nilai p terkoreksi</dt>
                <dd className="font-semibold text-[var(--text)]">{vm.w08.pFdrTeks}</dd>
              </div>
            ) : null}
            {vm.w08.pasanganTeks ? (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-[var(--dim)]">Dasar hitungan</dt>
                <dd className="font-semibold text-[var(--text)]">{vm.w08.pasanganTeks}</dd>
              </div>
            ) : null}
            {vm.w08.asal ? (
              <div className="flex flex-wrap justify-between gap-2">
                <dt className="text-[var(--dim)]">Asal temuan</dt>
                <dd className="font-semibold text-[var(--text)]">{vm.w08.asal}</dd>
              </div>
            ) : null}
          </dl>
          <p className="mt-1.5 text-2xs leading-relaxed text-[var(--dim)]">
            Rentang keyakinan yang tidak menyentuh nol dan nilai p terkoreksi di bawah 0,05 adalah syarat pola dinyatakan lolos gerbang bukti. Nilai p adalah peluang pola seperti ini muncul hanya karena kebetulan.
          </p>
        </div>
        {vm.polaLain.length > 0 ? (
          <div>
            <p className="text-xs font-semibold text-[var(--dim)]">Pola terbukti lainnya di datamu</p>
            <ul>
              {vm.polaLain.map((p) => (
                <li key={p.id} className="border-b border-[var(--border)] py-2.5 first:pt-2 last:border-0 last:pb-0">
                  <p className="text-sm font-semibold text-[var(--text)]">{p.labelTampil}</p>
                  {p.kalimat ? <p className="mt-0.5 text-sm leading-relaxed text-[var(--text)]">{p.kalimat}</p> : null}
                  <p className="mt-0.5 text-xs text-[var(--dim)]">
                    {[p.kekuatanTeks, p.rentangTeks ? `rentang ${p.rentangTeks}` : null, p.pasanganTeks, p.pFdrTeks ? `nilai p ${p.pFdrTeks}` : null].filter(Boolean).join(" · ")}
                  </p>
                  {p.asal ? <p className="mt-0.5 text-2xs text-[var(--dim)]">{p.asal}</p> : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {vm.hitunganTeks ? <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.hitunganTeks}</p> : null}
        <p className="text-xs leading-relaxed text-[var(--dim)]">{vm.catatanKejujuran}</p>
      </BlueprintExpander>
    </section>
  );
}
