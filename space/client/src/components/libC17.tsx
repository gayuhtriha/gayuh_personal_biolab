// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 17 dari 38; perilaku identik, hanya struktur berkas.
import { useState } from "react";
import { Activity, ChevronDown, HeartPulse, Moon } from "lucide-react";
import type { F01Deviasi, F02Keteraturan, F03Hutang, F05Panel } from "../viewModels/libC01";
import { bahasaAwamTeks } from "../viewModels/libC02";
import { judulLaciKartu } from "../viewModels/libC05";
import type { JenisLaciKartu } from "../viewModels/libC05";
import { hutangTidurView, socialJetlagView } from "../viewModels/libC03";
import { fmtDateShort, fmtDayTick, fmtDesId, fmtDesTanda, nf } from "./libC12";
import { fmtTanggalId } from "../viewModels/libC06";
import { BlueprintExpander } from "./libC14";

// ---------- Gelombang 1 (F01): kartu Penanda Deviasi Multi-Sinyal ----------
// Judul PERSIS label dari snapshot ("Deviasi dari kebiasaan Anda") —
// TERKUNCI, tidak diubah (mandat bahasa awam 2026-12-02 mengecualikan
// label ini). Isi kartu berbahasa awam: "median 28 hari" → kebiasaan
// 28 hari terakhir; nilai z TIDAK ditampilkan sebagai angka — diganti
// kata jarak dari kebiasaan (jauh/menyimpang/masih dekat, dari nilai
// mutlak z pipeline yang sama); "kalibrasi" → masih mengumpulkan
// data. Semua angka final dari pipeline.
export function DeviasiMultiSinyalCard({ f01 }: { f01: F01Deviasi }) {
  const sinyalList = Object.values(f01.sinyal);
  const fmtSinyal = (v: number | null | undefined, satuan: string): string => {
    if (v == null || !Number.isFinite(v)) return "belum cukup data";
    return satuan === "langkah" ? nf.format(Math.round(v)) : fmtDesId(v);
  };
  const labelSinyal = (label: string): string =>
    label.startsWith("HRV") ? label.replace("HRV", "Variasi detak jantung (HRV)") : label;
  const jarakKebiasaan = (z: number | null | undefined): string => {
    if (z == null || !Number.isFinite(z)) return "belum bisa dibandingkan";
    const a = Math.abs(z);
    return a >= 2 ? "jauh dari kebiasaanmu" : a >= 1 ? "menyimpang dari kebiasaanmu" : "masih dekat kebiasaanmu";
  };
  return (
    <section aria-label={f01.label} className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[var(--accent)]" aria-hidden><Activity size={16} strokeWidth={1.5} /></span>
        <h2 className="text-base font-semibold text-[var(--text)]">{f01.label}</h2>
        {f01.tanggal ? <span className="text-xs text-[var(--dim)]">{fmtDateShort(f01.tanggal)}</span> : null}
        {f01.aktif ? (
          <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-2xs font-semibold text-[var(--amber)] ring-1 ring-amber-500/40">Penanda aktif</span>
        ) : null}
      </div>
      <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">Kartu ini membandingkan beberapa tanda tubuhmu dengan kebiasaanmu sendiri selama 28 hari terakhir; penanda menyala bila beberapa tanda menyimpang ke arah yang kurang baik beberapa hari berturut-turut.</p>
      {f01.aktif ? (
        <>
          <p className="mt-2 text-sm text-[var(--text)]">
            {f01.jumlahSinyalBuruk ?? "—"} tanda tubuh menyimpang dari kebiasaanmu ke arah yang kurang baik, selama {f01.hariBerurutan ?? "—"} hari berturut-turut.
          </p>
          <ul className="mt-2">
            {sinyalList.map((s) => (
              <li key={s.label} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-[var(--border)] py-1.5 last:border-0">
                <span className="text-sm text-[var(--text)]">{labelSinyal(s.label)}</span>
                <span className="text-sm text-[var(--dim)]">
                  <strong className="text-[var(--text)]">{fmtSinyal(s.nilai, s.satuan)} {s.satuan}</strong>
                  {" "}· biasanya {fmtSinyal(s.median28, s.satuan)} {s.satuan}
                  {s.kalibrasi ? <span> · masih mengumpulkan data</span> : <span> · {jarakKebiasaan(s.z)}</span>}
                  {s.menyimpangBuruk ? <span className="font-semibold text-[var(--rose)]"> · perlu diperhatikan</span> : null}
                </span>
              </li>
            ))}
          </ul>
          {f01.catatan ? <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">{bahasaAwamTeks(f01.catatan) ?? f01.catatan}</p> : null}
        </>
      ) : (
        <p className="mt-1.5 text-sm text-[var(--dim)]">
          Tidak ada penanda aktif — {f01.jumlahSinyalBuruk ?? 0} dari {sinyalList.length} tanda tubuh menyimpang dari kebiasaanmu ke arah yang kurang baik hari ini.
        </p>
      )}
      {f01.riwayat7Hari.length > 0 ? (
        <div
          className="mt-3 flex items-end gap-2.5"
          role="img"
          aria-label={`Riwayat penanda 7 hari: ${f01.riwayat7Hari.map((r) => `${fmtDateShort(r.tanggal)} ${r.aktif ? "penanda aktif" : `${r.jumlahSinyalBuruk ?? 0} sinyal buruk`}`).join(", ")}`}
        >
          {f01.riwayat7Hari.map((r) => (
            <div key={r.tanggal} className="flex flex-col items-center gap-1">
              <span className={`h-2.5 w-2.5 rounded-full ${r.aktif ? "bg-[var(--amber)]" : (r.jumlahSinyalBuruk ?? 0) > 0 ? "bg-[var(--amber)] opacity-40" : "bg-[var(--border)]"}`} aria-hidden />
              <span className="text-micro text-[var(--dim)]">{fmtDayTick(r.tanggal)}</span>
            </div>
          ))}
          <span className="ml-1 pb-0.5 text-micro text-[var(--dim)]">7 hari terakhir</span>
        </div>
      ) : null}
    </section>
  );
}

// ---------- Gelombang 1 (F05): Panel Mingguan 4 Sinyal Malam ----------
// Rata-rata 7 hari per tanda malam + jumlah hari/malam yang tercatat
// (selalu tampil, berbahasa awam: "dari 7 malam yang tercatat", bukan
// "n 7" — mandat user 2026-12-02) + perubahan stres 7 hari vs 7 hari
// sebelumnya. Angka final pipeline; panel konteks tren mingguan.
export function PanelMingguanCard({ f05 }: { f05: F05Panel }) {
  const rows: { label: string; v: { rataRata?: number | null; n?: number | null } | null | undefined; unit: string; satuanN: string }[] = [
    { label: "Tidur", v: f05.tidurJam, unit: "jam", satuanN: "malam" },
    { label: "Detak jantung istirahat", v: f05.rhrBpm, unit: "bpm", satuanN: "hari" },
    { label: "Variasi detak jantung (HRV)", v: f05.hrvMs, unit: "ms", satuanN: "malam" },
    { label: "Napas saat tidur", v: f05.respirasiTidur, unit: "/mnt", satuanN: "malam" },
  ];
  const st = f05.stres;
  return (
    <section aria-label="Rata-rata Minggu Ini" className="flex flex-col rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[var(--accent)]" aria-hidden><HeartPulse size={16} strokeWidth={1.5} /></span>
        <h3 className="text-base font-semibold text-[var(--text)]">Rata-rata Minggu Ini</h3>
      </div>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        Tidur, detak jantung, dan pemulihanmu — rata-rata {f05.jendelaHari ?? 7} hari{f05.tanggalAkhir ? ` s/d ${fmtDateShort(f05.tanggalAkhir)}` : ""}
      </p>
      <ul className="mt-2">
        {rows.map((r) => (
          <li key={r.label} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-[var(--border)] py-1.5 last:border-0">
            <span className="text-sm text-[var(--text)]">{r.label}</span>
            <span className="text-sm text-[var(--dim)]">
              <strong className="text-[var(--text)]">{fmtDesId(r.v?.rataRata)}</strong> {r.v?.rataRata != null ? r.unit : ""}
              <span> · dari {r.v?.n ?? "—"} {r.satuanN} yang tercatat</span>
            </span>
          </li>
        ))}
        {st ? (
          <li className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-1.5">
            <span className="text-sm text-[var(--text)]">Beban tubuh (stres Garmin)</span>
            <span className="text-sm text-[var(--dim)]">
              <strong className="text-[var(--text)]">{fmtDesId(st.rataRata7Hari)}</strong> dari {st.n ?? "—"} hari yang tercatat
              {" "}· sebelumnya {fmtDesId(st.rataRata7HariSebelumnya)} dari {st.nSebelumnya ?? "—"} hari
              {" "}· berubah <strong className="text-[var(--text)]">{fmtDesTanda(st.selisih)}</strong>
            </span>
          </li>
        ) : null}
      </ul>
      {f05.catatan ? <p className="mt-auto pt-3 text-2xs leading-relaxed text-[var(--dim)]">{bahasaAwamTeks(f05.catatan) ?? f05.catatan}</p> : null}
    </section>
  );
}

// ---------- Gelombang 1 (F02 + F03): Tidur — Keteraturan & Hutang ----------
// Bahasa awam (mandat user 2026-12-02): F02 "SD/simpangan baku" →
// seberapa jauh jam tidur meleset dari jam biasanya (menit yang sama);
// "nValid" → jumlah malam yang tercatat (WAJIB tetap tampil); tren
// 7 vs 7 hari → kata arah (makin teratur / makin tidak teratur dari
// tanda selisih yang sama). F03 "saldo peluruhan/paruh waktu" →
// hutang tidur yang menumpuk dan berkurang perlahan; angka hutang
// SELALU bersama kekurangan semalam + catatan konteks pipeline
// (dibahasakan awam) + mini-riwayat 7 hari. Angka final pipeline.
export function TidurKeteraturanHutangCard({ f02, f03 }: { f02: F02Keteraturan | null; f03: F03Hutang | null }) {
  // Bundel D142-G: SI-15 social jetlag (di area F02) + SI-16
  // penyajian hutang (angka depan TERUKUR bila blok F03 membawa
  // defisit 7 malam terukur; blok lama → tampilan warisan persis).
  const sj = socialJetlagView(f02);
  const hutang = hutangTidurView(f03);
  const sdRows: { label: string; v: F02Keteraturan["jamMulaiTidur"] }[] = f02 ? [
    { label: "Jam mulai tidur", v: f02.jamMulaiTidur },
    { label: "Jam bangun", v: f02.jamBangun },
    { label: "Jam tengah tidur", v: f02.titikTengahTidur },
  ] : [];
  const trenKata = (selisih: number | null | undefined): string =>
    selisih != null && selisih < 0 ? "makin teratur" : selisih != null && selisih > 0 ? "makin tidak teratur" : "tetap";
  return (
    <section aria-label="Tidur — Keteraturan & Hutang" className="flex flex-col rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[var(--accent)]" aria-hidden><Moon size={16} strokeWidth={1.5} /></span>
        <h3 className="text-base font-semibold text-[var(--text)]">Tidur — Keteraturan &amp; Hutang</h3>
      </div>
      {/* Gelombang 2 (R2): label jendela — beda makna dari tidur
          semalam terbaca eksplisit setelah reduksi R1. */}
      <p className="mt-0.5 text-xs text-[var(--dim)]">Gambaran {f02?.jendelaHari ?? 28} hari terakhir — bukan hanya tidur semalam{f02?.malamTercatatDari && f02?.malamTercatatSampai ? <> · jam tidur tercatat {fmtTanggalId(f02.malamTercatatDari)}–{fmtTanggalId(f02.malamTercatatSampai)}</> : null}</p>
      {f02 ? (
        <div className="mt-2">
          <p className="text-xs font-semibold text-[var(--dim)]">
            Seberapa teratur jam tidurmu — dari {f02.nValid ?? "—"} malam yang tercatat dalam {f02.jendelaHari ?? 28} hari terakhir
          </p>
          <ul className="mt-1.5">
            {sdRows.map((r) => (
              <li key={r.label} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-[var(--border)] py-1.5 last:border-0">
                <span className="text-sm text-[var(--text)]">{r.label}</span>
                <span className="text-sm text-[var(--dim)]">
                  {r.v?.sdMenit == null ? (
                    <strong className="text-[var(--text)]">belum cukup data</strong>
                  ) : (
                    <>rata-rata meleset <strong className="text-[var(--text)]">{fmtDesId(r.v.sdMenit, 1)} menit</strong> dari jam biasanya</>
                  )}
                  {r.v?.trenSd7Vs7Menit?.selisihMenit != null ? <span> · 7 hari terakhir {trenKata(r.v.trenSd7Vs7Menit.selisihMenit)} ({fmtDesTanda(r.v.trenSd7Vs7Menit.selisihMenit, 1)} menit)</span> : null}
                </span>
              </li>
            ))}
          </ul>
          {f02.catatan ? <p className="mt-2 text-2xs leading-relaxed text-[var(--dim)]">{bahasaAwamTeks(f02.catatan) ?? f02.catatan}</p> : null}
          {sj.tampil ? (
            <div className="mt-3 border-t border-[var(--border)] pt-2.5">
              <p className="text-sm leading-relaxed text-[var(--text)]">
                Geser jam tidur hari bebas vs hari kerja: <strong>{sj.selisihTeks}</strong>
                {sj.arahTeks ? <span className="text-[var(--dim)]"> — {sj.arahTeks}</span> : null}
              </p>
              <BlueprintExpander label="Titik tengah tidur hari kerja vs hari bebas">
                <dl className="space-y-1.5 text-sm">
                  {sj.kerjaTeks ? (
                    <div className="flex flex-wrap justify-between gap-2">
                      <dt className="text-[var(--dim)]">Titik tengah tidur hari kerja</dt>
                      <dd className="font-semibold text-[var(--text)]">{sj.kerjaTeks}</dd>
                    </div>
                  ) : null}
                  {sj.bebasTeks ? (
                    <div className="flex flex-wrap justify-between gap-2">
                      <dt className="text-[var(--dim)]">Titik tengah tidur hari bebas</dt>
                      <dd className="font-semibold text-[var(--text)]">{sj.bebasTeks}</dd>
                    </div>
                  ) : null}
                </dl>
                {sj.nTeks ? <p className="text-xs leading-relaxed text-[var(--dim)]">Dihitung {sj.nTeks} dalam jendela yang sama.</p> : null}
                <p className="text-xs leading-relaxed text-[var(--dim)]">Selisih ini memisahkan dua hal yang saran paginya berbeda: kurang lama tidur, atau jam tidurnya yang bergeser antara hari kerja dan hari bebas.</p>
                {sj.catatan ? <p className="text-2xs leading-relaxed text-[var(--dim)]">{sj.catatan}</p> : null}
              </BlueprintExpander>
            </div>
          ) : null}
        </div>
      ) : null}
      {f03 ? (
        <div className={f02 ? "mt-4 border-t border-[var(--border)] pt-3" : "mt-2"}>
          <p className="text-xs font-semibold text-[var(--dim)]">Hutang tidur yang menumpuk</p>
          {hutang.mode === "terukur" ? (
            <>
              {/* SI-16 (D142-G): angka depan = defisit 7 malam TERUKUR
                  dari catatan tidur (bukan model); rentang model turun
                  ke expander sebagai skenario asumsi berlabel. Tanpa
                  tanggal lunas apa pun. */}
              <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                <span className="font-display text-3xl font-semibold leading-none text-[var(--text)]">{hutang.angkaDepanTeks}</span>
                <span className="text-xs text-[var(--dim)]">{hutang.angkaDepanLabel}</span>
              </p>
              {hutang.teksTerukur ? <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">{hutang.teksTerukur}</p> : null}
              {hutang.labelKejujuran ? <p className="mt-1.5 text-sm leading-relaxed text-[var(--text)]">{hutang.labelKejujuran}</p> : null}
              <BlueprintExpander label="Rincian malam & perkiraan model">
                {hutang.rincian.length > 0 ? (
                  <ul>
                    {hutang.rincian.map((r) => (
                      <li key={r.tanggal} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-b border-[var(--border)] py-1.5 last:border-0">
                        <span className="text-sm text-[var(--text)]">{r.tanggalLabel}</span>
                        <span className="text-sm text-[var(--dim)]">tidur <strong className="text-[var(--text)]">{r.durasiTeks}</strong> · kurang <strong className="text-[var(--text)]">{r.defisitTeks}</strong></span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {hutang.pitaRentangTeks ? (
                  <div>
                    <p className="text-sm leading-relaxed text-[var(--text)]">
                      Perkiraan model: <strong>{hutang.pitaRentangTeks}</strong>
                      {hutang.pitaModelTeks ? <span className="text-[var(--dim)]"> (nilai tengah model {hutang.pitaModelTeks})</span> : null}
                    </p>
                    {hutang.pitaLabel ? <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{hutang.pitaLabel}</p> : null}
                    {hutang.pitaCatatan ? <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{hutang.pitaCatatan}</p> : null}
                  </div>
                ) : null}
                {hutang.jembatan ? <p className="text-xs leading-relaxed text-[var(--dim)]">{hutang.jembatan}</p> : null}
                {f03.catatan ? <p className="text-2xs leading-relaxed text-[var(--dim)]">{bahasaAwamTeks(f03.catatan) ?? f03.catatan}</p> : null}
              </BlueprintExpander>
            </>
          ) : (
            <>
              {/* Blok lama tanpa defisit terukur: tampilan warisan
                  persis seperti sebelumnya (Gelombang 4 C1). */}
              <p className="mt-1 font-display text-3xl font-semibold leading-none text-[var(--text)]">
                {f03.rentangHutangJam && f03.rentangHutangJam.bawahJam != null && f03.rentangHutangJam.atasJam != null ? `${Math.round(f03.rentangHutangJam.bawahJam)}–${Math.round(f03.rentangHutangJam.atasJam)} jam` : f03.hutangJam == null ? "belum cukup data" : `${fmtDesId(f03.hutangJam)} jam`}
              </p>
              {f03.hutangTeks ? (
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">{f03.hutangTeks}</p>
              ) : (
                <p className="mt-1.5 text-sm text-[var(--dim)]">
                  Semalam kamu kurang <strong className="text-[var(--text)]">{fmtDesId(f03.defisitSemalamJam)} jam</strong>
                  {" "}dari kebutuhan {fmtDesId(f03.kebutuhanTidurJam, 1)} jam · hutang ini berkurang perlahan bila kamu tidur cukup — kira-kira separuhnya hilang dalam {fmtDesId(f03.paruhWaktuHari, 0)} hari tidur cukup
                </p>
              )}
              {f03.hutangJam != null ? (
                <p className="mt-1.5 text-2xs text-[var(--dim)]">Nilai model yang dipakai aplikasi: {fmtDesId(f03.hutangJam, 1)} jam</p>
              ) : null}
              {f03.riwayat7Hari.length > 0 ? (
                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1" aria-label="Riwayat hutang tidur 7 hari">
                  {f03.riwayat7Hari.map((r) => (
                    <span key={r.tanggal} className="text-2xs text-[var(--dim)]">
                      {fmtDateShort(r.tanggal)} <strong className="text-[var(--text)]">{fmtDesId(r.hutangJam)} jam</strong>
                    </span>
                  ))}
                </div>
              ) : null}
              {f03.catatan ? <p className="mt-2 text-2xs leading-relaxed text-[var(--dim)]">{bahasaAwamTeks(f03.catatan) ?? f03.catatan}</p> : null}
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}

// Step 0.6b: panel At a Glance hasil perombakan T1–T8 — tepat 7 kartu
// (glanceCardKeys; Training Readiness DIHAPUS, AG02), grafik HR sumbu
// waktu WIB (AG01), kartu Stres dari config (AG03), tahap tidur dari
// pctWindow pipeline (T4), label Indonesia & glif '—' seragam (T8).
// `sementara` (T7): chip pada kartu berbasis hari ini/semalam bila tanggal
// acuannya berstatus berjalan atau finality SEMENTARA.
// ---------- ExceptionDrivenLayout (WP-5, D174-G, R-DEV-10) ----------
// Tata letak berbasis pengecualian: bagian atas Dashboard hanya memuat
// Ringkasan Hari Ini + Kesiapan, status sinkron ringkas (baris status di
// header), Simulator Sore kontekstual (di Kartu Harian), dan Kotak Sinyal
// Aktif berisi kartu sinyal yang sedang aktif (perlu perhatian / pantau).
// Semua kartu lain yang tenang atau masih kalibrasi data terlipat rapi
// dalam satu laci akordeon sekunder berpenghitung. Isi & label kartu
// TIDAK berubah — hanya pengelompokan tampilannya.
export function KotakSinyalAktif({ items }: { items: (React.ReactNode | null)[] }) {
  const aktif = items.filter(Boolean);
  if (!aktif.length) return null;
  return (
    <section aria-label="Sinyal aktif" className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-2 ring-[var(--amber)]">
      <h3 className="text-sm font-semibold text-[var(--text)]">Sinyal Aktif — perlu perhatianmu</h3>
      <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">Kartu di kotak ini sedang menunjukkan sinyal yang layak dipantau hari ini. Kartu lain ada di laci di bawah — judul lacinya menyebut isi di dalamnya.</p>
      {aktif}
    </section>
  );
}

// D184-G Bagian 4(b): judul + subjudul laci DINAMIS, dirakit di
// viewModels (judulLaciKartu, libC05) dari NAMA kartu yang
// benar-benar ada di dalam laci. `nama` sejajar dengan `items`
// (null sejajar kartu absen) supaya nama mengikuti kartu yang
// tampil, bukan kartu yang disaring keluar. `label` eksplisit
// hanya jalan pintas pemanggil lama/tes — semua pemanggil
// produksi memakai `nama` + `jenis`. Laci disembunyikan bila
// isinya 0 kartu. Kartu Laporan PDF TIDAK PERNAH masuk laci ini
// lagi (D184-G Bagian 4(a)) — judul laci tidak menyebutnya.
export function LaciKartuTenang({ items, nama = [], jenis = "tenang", label }: { items: (React.ReactNode | null)[]; nama?: (string | null)[]; jenis?: JenisLaciKartu; label?: string }) {
  const [terbuka, setTerbuka] = useState(false);
  const isi = items.filter(Boolean);
  if (!isi.length) return null;
  const namaIsi = items
    .map((it, i) => (it ? (nama[i] ?? null) : null))
    .filter((n): n is string => typeof n === "string" && n.trim().length > 0);
  const dinamis = judulLaciKartu(namaIsi, jenis);
  const judul = label ?? (dinamis.judul || `Kartu di laci ini (${isi.length})`);
  const subjudul = label ? null : (dinamis.subjudul || null);
  return (
    <section aria-label={judul} className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] ring-1 ring-[var(--border)]">
      <button
        type="button"
        aria-expanded={terbuka}
        aria-label={`${terbuka ? "Tutup" : "Buka"} laci ${judul} — ${isi.length} kartu`}
        onClick={() => setTerbuka((v) => !v)}
        className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-[var(--text)]">{judul}</span>
          {subjudul ? <span className="mt-0.5 block text-xs leading-relaxed text-[var(--dim)]">{subjudul}</span> : null}
        </span>
        <span className="flex shrink-0 items-center gap-1.5 text-xs text-[var(--dim)]">
          {isi.length} kartu
          <ChevronDown size={16} strokeWidth={1.5} className={`transition-transform ${terbuka ? "rotate-180" : ""}`} aria-hidden />
        </span>
      </button>
      {terbuka ? <div className="px-3 pb-3">{isi}</div> : null}
    </section>
  );
}

// Laci kartu Kalibrasi/Pengumpulan Data — pola dinamis yang sama
// persis dengan LaciKartuTenang, hanya awalan judulnya berbeda
// ("Tahap Kalibrasi: …"). Dipakai untuk kartu plugin yang masih
// kalibrasi/absen (datanya belum terbit).
export function LaciKartuKalibrasi({ items, nama = [] }: { items: (React.ReactNode | null)[]; nama?: (string | null)[] }) {
  return <LaciKartuTenang items={items} nama={nama} jenis="kalibrasi" />;
}
