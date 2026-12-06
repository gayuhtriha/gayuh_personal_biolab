// Kartu Peta Panas Ritme Hari (D189-G Bagian 3c, Frontend QA) —
// TAMPIL TERBUKA PERMANEN di permukaan utama Dashboard, tepat di
// bawah Ringkasan Hari Ini dan di atas deretan laci lipat. Kartu ini
// TIDAK masuk laci mana pun. Matriks murni HTML/CSS Grid (0 byte
// impor Recharts/d3/victory — syarat bundel awal WP-5/D181-G).
// Semua angka dari blok snapshot petaPanasDetakJam (dihitung modul
// pipeline peta_panas_detak.py); komponen ini hanya MEMETAKAN nilai
// ke warna skala resmi (ambang dari blok) dan memformat tampilan —
// tidak menghitung statistik apa pun. Blok absen (snapshot v9) ->
// keadaan kosong yang jujur, tanpa angka karangan.
import { Fragment, useState } from "react";
import { HeartPulse } from "lucide-react";
import type { Dash } from "../viewModels/libC01";
import { fmtTanggalId, fmtTanggalSingkatId } from "../viewModels/libC06";
import { nf } from "./libC12";

export type BlokPetaPanasDetak = NonNullable<Dash["petaPanasDetakJam"]>;
type LensaPetaPanas = BlokPetaPanasDetak["lensa30Hari"];

const JUDUL_KARTU = "Peta Panas Ritme Hari: Detak Jantungmu per Jam";
const HARI_SINGKAT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const HARI_PENUH = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const JAM_LABEL = Array.from({ length: 24 }, (_, j) => String(j).padStart(2, "0"));

// Skala warna resmi (selaras PDF, modul peta_panas_detak.warna_panas):
// biru muda (219,234,254) pada ambang bawah -> biru (37,99,235) di
// ambang tengah -> merah (220,38,38) pada ambang atas; interpolasi
// linear di antaranya. Ambang dibaca dari blok (resmi [40, 75, 110]).
const WARNA_MUDA = [219, 234, 254];
const WARNA_BIRU = [37, 99, 235];
const WARNA_MERAH = [220, 38, 38];

function campurWarna(a: number[], b: number[], k: number): number[] {
  return a.map((v, i) => Math.round(v + ((b[i] ?? v) - v) * k));
}

export function warnaSelPetaPanas(bpm: number, ambang: readonly number[]): string {
  const lo = ambang[0] ?? 40;
  const mid = ambang[1] ?? 75;
  const hi = ambang[2] ?? 110;
  const c = bpm <= mid
    ? campurWarna(WARNA_MUDA, WARNA_BIRU, Math.min(Math.max((bpm - lo) / (mid - lo), 0), 1))
    : campurWarna(WARNA_BIRU, WARNA_MERAH, Math.min(Math.max((bpm - mid) / (hi - mid), 0), 1));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

function teksDiAtasWarna(bpm: number, ambang: readonly number[]): string {
  const lo = ambang[0] ?? 40;
  const mid = ambang[1] ?? 75;
  const hi = ambang[2] ?? 110;
  const c = bpm <= mid
    ? campurWarna(WARNA_MUDA, WARNA_BIRU, Math.min(Math.max((bpm - lo) / (mid - lo), 0), 1))
    : campurWarna(WARNA_BIRU, WARNA_MERAH, Math.min(Math.max((bpm - mid) / (hi - mid), 0), 1));
  const terang = 0.299 * (c[0] ?? 0) + 0.587 * (c[1] ?? 0) + 0.114 * (c[2] ?? 0);
  return terang > 150 ? "#0f172a" : "#ffffff";
}

function labelJendela30Hari(lensa: LensaPetaPanas): string {
  const dari = lensa?.jendelaDari ?? null;
  const sampai = lensa?.jendelaSampai ?? null;
  if (!dari || !sampai) return "30 hari lengkap terakhir";
  const awal = dari.slice(0, 4) === sampai.slice(0, 4) ? fmtTanggalSingkatId(dari) : fmtTanggalId(dari);
  return `30 hari lengkap terakhir: ${awal} – ${fmtTanggalId(sampai)}`;
}

function teksBacaanSel(lensa: LensaPetaPanas, hari: number, jam: number): string {
  const namaHari = HARI_PENUH[hari] ?? "";
  const rentang = `pukul ${JAM_LABEL[jam] ?? ""}.00-${JAM_LABEL[jam] ?? ""}.59`;
  const median = lensa?.medianBpm?.[hari]?.[jam] ?? null;
  if (median == null) return `${namaHari} ${rentang} · belum ada rekaman pada jam ini`;
  const n = lensa?.jumlahSampel?.[hari]?.[jam] ?? 0;
  return `${namaHari} ${rentang} · Nilai tengah ${Math.round(median)} bpm · ${nf.format(n)} rekaman`;
}

function teksSorotan(slot: { hari: string; jam: number; medianBpm: number } | null | undefined, awalan: string): string | null {
  if (!slot) return null;
  return `${awalan}: ${slot.hari} pukul ${JAM_LABEL[slot.jam] ?? ""}.00 — nilai tengah ${Math.round(slot.medianBpm)} bpm`;
}

export function KartuPetaPanasDetak({ block }: { block: BlokPetaPanasDetak | null | undefined }) {
  const [lensaAktif, setLensaAktif] = useState<"30hari" | "seluruh">("30hari");
  const [pilihan, setPilihan] = useState<{ hari: number; jam: number } | null>(null);

  if (!block) {
    // Snapshot v9 & sebelumnya: blok belum terbit. Pilihan mengikuti
    // pola kartu yang menunggu data (mis. blok plugin WP-9): kartu
    // TETAP tampil terbuka dengan penjelasan jujur — bukan hilang
    // diam-diam (pengguna perlu tahu fitur ini ada dan sedang
    // menunggu data terbaru), bukan pula angka karangan.
    return (
      <section aria-label={JUDUL_KARTU} className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[var(--accent)]" aria-hidden><HeartPulse size={16} strokeWidth={1.5} /></span>
          <h2 className="text-base font-semibold text-[var(--text)]">{JUDUL_KARTU}</h2>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
          Peta ini tersedia mulai data terbaru berikutnya. Data yang sedang tampil masih data sebelumnya, jadi petanya belum bisa ditampilkan — rekaman detakmu tidak hilang, petanya saja yang belum terbit.
        </p>
      </section>
    );
  }

  const ambang: readonly number[] = block.ambangSkalaBpm?.length === 3 ? block.ambangSkalaBpm : [40, 75, 110];
  const lensa: LensaPetaPanas = lensaAktif === "30hari" ? block.lensa30Hari : block.lensaSeluruhRiwayat;
  const ringkasan = lensa?.ringkasan ?? null;
  const tenang = teksSorotan(ringkasan?.slotTenang, "Paling tenang");
  const aktif = teksSorotan(ringkasan?.slotAktif, "Paling aktif");
  const gantiLensa = (l: "30hari" | "seluruh") => {
    setLensaAktif(l);
    setPilihan(null);
  };

  return (
    <section aria-label={JUDUL_KARTU} className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[var(--accent)]" aria-hidden><HeartPulse size={16} strokeWidth={1.5} /></span>
        <h2 className="text-base font-semibold text-[var(--text)]">{JUDUL_KARTU}</h2>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        Setiap kotak adalah satu jam pada satu hari. Warnanya menunjukkan nilai tengah detak jantungmu pada jam itu, dalam bpm (detak per menit) — nilai tengah adalah angka yang paling mewakili (tidak mudah terpengaruh satu-dua angka ekstrem). Biru muda berarti tenang, biru berarti biasa, merah berarti detak sedang tinggi.
      </p>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Pilih rentang waktu peta panas">
        <button
          type="button"
          aria-pressed={lensaAktif === "30hari"}
          aria-label="Tampilkan peta panas 30 hari terakhir"
          onClick={() => gantiLensa("30hari")}
          className={`inline-flex min-h-[44px] items-center rounded-full px-4 py-2 text-sm font-semibold ring-1 transition ${lensaAktif === "30hari" ? "bg-[var(--accent)] text-[#0f172a] ring-[var(--accent)]" : "bg-[var(--surface2)] text-[var(--text)] ring-[var(--border)]"}`}
        >
          30 Hari
        </button>
        <button
          type="button"
          aria-pressed={lensaAktif === "seluruh"}
          aria-label="Tampilkan peta panas seluruh riwayat rekaman"
          onClick={() => gantiLensa("seluruh")}
          className={`inline-flex min-h-[44px] items-center rounded-full px-4 py-2 text-sm font-semibold ring-1 transition ${lensaAktif === "seluruh" ? "bg-[var(--accent)] text-[#0f172a] ring-[var(--accent)]" : "bg-[var(--surface2)] text-[var(--text)] ring-[var(--border)]"}`}
        >
          Seluruh Riwayat
        </button>
      </div>
      <p className="mt-2 text-xs font-medium text-[var(--dim)]">
        {lensaAktif === "30hari" ? labelJendela30Hari(block.lensa30Hari) : "Seluruh rekaman detak yang tersimpan"}
        {ringkasan?.totalTitik != null ? ` · berdasarkan ${nf.format(ringkasan.totalTitik)} rekaman detak` : ""}
      </p>

      {tenang || aktif ? (
        <div className="mt-2 space-y-0.5">
          {tenang ? <p className="text-sm text-[var(--text)]">{tenang}</p> : null}
          {aktif ? <p className="text-sm text-[var(--text)]">{aktif}</p> : null}
        </div>
      ) : (
        <p className="mt-2 text-sm text-[var(--dim)]">Belum ada rekaman pada rentang ini.</p>
      )}

      <div
        className="mt-3 grid gap-[2px]"
        style={{ gridTemplateColumns: "2rem repeat(24, minmax(0, 1fr))" }}
        role="grid"
        aria-label="Matriks detak jantung per hari dan jam"
      >
        <span aria-hidden />
        {JAM_LABEL.map((j) => (
          <span key={j} className="pb-0.5 text-center text-[9px] font-medium leading-none text-[var(--dim)] sm:text-[10px]" aria-hidden>{j}</span>
        ))}
        {HARI_SINGKAT.map((namaHari, hari) => (
          <Fragment key={namaHari}>
            <span className="flex items-center text-[10px] font-semibold leading-none text-[var(--dim)]">{namaHari}</span>
            {JAM_LABEL.map((j, jam) => {
              const median = lensa?.medianBpm?.[hari]?.[jam] ?? null;
              const terpilih = pilihan?.hari === hari && pilihan?.jam === jam;
              const labelSel = median == null
                ? `${HARI_PENUH[hari]} pukul ${j}.00-${j}.59, belum ada rekaman`
                : `${HARI_PENUH[hari]} pukul ${j}.00-${j}.59, nilai tengah ${Math.round(median)} bpm, ${nf.format(lensa?.jumlahSampel?.[hari]?.[jam] ?? 0)} rekaman`;
              return (
                <button
                  key={`${namaHari}-${j}`}
                  type="button"
                  data-testid={`sel-peta-${hari}-${jam}`}
                  aria-label={labelSel}
                  aria-pressed={terpilih}
                  onClick={() => setPilihan({ hari, jam })}
                  className={`h-[18px] w-full rounded-[3px] sm:h-[22px] ${terpilih ? "ring-2 ring-[var(--text)] ring-offset-1 ring-offset-[var(--surface)]" : "ring-1 ring-black/5"}`}
                  style={median == null
                    ? { backgroundColor: "var(--surface2)", color: "var(--dim)" }
                    : { backgroundColor: warnaSelPetaPanas(median, ambang), color: teksDiAtasWarna(median, ambang) }}
                >
                  <span className="sr-only">{labelSel}</span>
                </button>
              );
            })}
          </Fragment>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-[var(--dim)]" aria-label="Keterangan warna peta panas">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: warnaSelPetaPanas(ambang[0] ?? 40, ambang) }} aria-hidden />
          {nf.format(ambang[0] ?? 40)} bpm · tenang
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: warnaSelPetaPanas(ambang[1] ?? 75, ambang) }} aria-hidden />
          {nf.format(ambang[1] ?? 75)} bpm · biasa
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: warnaSelPetaPanas(ambang[2] ?? 110, ambang) }} aria-hidden />
          {nf.format(ambang[2] ?? 110)} bpm ke atas · tinggi
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[var(--surface2)] ring-1 ring-[var(--border)]" aria-hidden />
          belum ada rekaman
        </span>
      </div>

      <p className="mt-2 text-sm leading-relaxed text-[var(--text)]" role="status" aria-label="Bacaan kotak yang dipilih">
        {pilihan && lensa ? teksBacaanSel(lensa, pilihan.hari, pilihan.jam) : "Ketuk salah satu kotak jam untuk melihat angka pastinya."}
      </p>
    </section>
  );
}
