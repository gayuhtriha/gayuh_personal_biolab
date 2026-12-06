// WP-9 (D179-G): panel Uji Coba Mandiri N=1 (FP-05) di tab
// Jurnal — buat uji (nama + perlakuan + durasi), catat
// kepatuhan harian, hentikan uji. Semua operasi lewat aksi
// server n1* -> privileged manageN1Trial -> CLI pipeline
// eksperimen_n1.py; panel ini TIDAK menilai uji apa pun —
// penilaian (anti-intip, nilai-p) milik pipeline. Lapisan aksi
// dapat disuntik lewat prop `aksi` (dipakai tes happy-dom
// dengan mock — tanpa menyentuh data hidup).
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FlaskConical } from "lucide-react";
import { api } from "../api";
import { todayJakartaClient } from "./libC11";

export interface HasilN1 {
  ok: boolean;
  queued: boolean;
  hasilJson: string | null;
  error: string | null;
}

export interface AksiN1 {
  status: () => Promise<HasilN1>;
  buat: (p: { nama: string; variabel: string; metrik: string; tanggalMulai: string; durasiHari: number }) => Promise<HasilN1>;
  catat: (p: { trialId: string; tanggal: string; patuh: boolean; nilaiMetrik: number | null }) => Promise<HasilN1>;
  henti: (trialId: string) => Promise<HasilN1>;
}

const aksiBawaan: AksiN1 = {
  status: () => api.n1StatusUji({}),
  buat: (p) => api.n1BuatUji(p),
  catat: (p) => api.n1CatatKepatuhan(p),
  henti: (trialId) => api.n1HentikanUji({ trialId }),
};

interface UjiRingkas { id: number; nama: string; status: string }

function parseUji(hasilJson: string | null): UjiRingkas[] {
  if (!hasilJson) return [];
  try {
    const luar = JSON.parse(hasilJson) as { hasil?: { uji?: unknown } };
    const daftar = luar.hasil?.uji;
    if (!Array.isArray(daftar)) return [];
    return daftar.flatMap((u) => {
      const r = (u ?? {}) as Record<string, unknown>;
      return typeof r.id === "number" && typeof r.nama === "string"
        ? [{ id: r.id, nama: r.nama, status: typeof r.status === "string" ? r.status : "" }]
        : [];
    });
  } catch {
    return [];
  }
}

const KELAS_TOMBOL = "inline-flex min-h-[44px] items-center justify-center rounded-full px-4 py-2 text-sm font-semibold ring-1 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-50";
const KELAS_ISIAN = "min-h-[44px] w-full rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]";

export function PanelEksperimenN1({ aksi }: { aksi?: AksiN1 }) {
  const jalan = aksi ?? aksiBawaan;
  const queryClient = useQueryClient();
  const status = useQuery({ queryKey: ["n1-status-uji"], queryFn: () => jalan.status() });
  const [nama, setNama] = useState("");
  const [variabel, setVariabel] = useState("");
  const [metrik, setMetrik] = useState("hrv");
  const [durasi, setDurasi] = useState("28");
  const [tanggalMulai, setTanggalMulai] = useState(() => todayJakartaClient());
  const [tanggalCatat, setTanggalCatat] = useState(() => todayJakartaClient());
  const [nilaiMetrik, setNilaiMetrik] = useState("");
  const [kabar, setKabar] = useState<string | null>(null);

  const selesai = (h: HasilN1, sukses: string) => {
    if (h.ok) {
      setKabar(sukses);
      void queryClient.invalidateQueries({ queryKey: ["n1-status-uji"] });
    } else if (h.queued) {
      setKabar("Sedang ada sinkron berjalan — permintaan tidak dijalankan sekarang; coba lagi sesudah sinkron selesai.");
    } else {
      setKabar(`Belum berhasil: ${h.error ?? "alasan tidak diketahui"}`);
    }
  };

  const buatMut = useMutation({
    mutationFn: () => jalan.buat({ nama: nama.trim(), variabel: variabel.trim(), metrik: metrik.trim() || "hrv", tanggalMulai, durasiHari: Number(durasi) || 28 }),
    onSuccess: (h) => {
      selesai(h, `Uji "${nama.trim()}" dibuat — catat kepatuhanmu tiap hari di bawah.`);
      if (h.ok) { setNama(""); setVariabel(""); }
    },
    onError: (e) => setKabar(`Belum berhasil: ${e instanceof Error ? e.message : String(e)}`),
  });
  const catatMut = useMutation({
    mutationFn: (p: { trialId: string; patuh: boolean }) => jalan.catat({ trialId: p.trialId, tanggal: tanggalCatat, patuh: p.patuh, nilaiMetrik: nilaiMetrik.trim() ? Number(nilaiMetrik.replace(",", ".")) : null }),
    onSuccess: (h) => selesai(h, "Kepatuhan hari ini tercatat."),
    onError: (e) => setKabar(`Belum berhasil: ${e instanceof Error ? e.message : String(e)}`),
  });
  const hentiMut = useMutation({
    mutationFn: (trialId: string) => jalan.henti(trialId),
    onSuccess: (h) => selesai(h, "Uji dihentikan. Penilaian akhir dihitung pipeline dan tampil di kartu Uji Coba Mandiri sesudah sinkron berikutnya."),
    onError: (e) => setKabar(`Belum berhasil: ${e instanceof Error ? e.message : String(e)}`),
  });

  const uji = parseUji(status.data?.hasilJson ?? null);
  const aktif = uji.filter((u) => u.status === "aktif");

  return (
    <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[var(--accent)]" aria-hidden><FlaskConical size={16} strokeWidth={1.75} /></span>
        <h3 className="text-sm font-semibold text-[var(--text)]">Panel uji N=1</h3>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        Satu uji berjalan bergantian antara masa perlakuan dan masa pembanding secara otomatis. Hasilnya baru dinilai sesudah hari patuh cukup terkumpul — sistem sengaja tidak mengintip hasil di tengah jalan.
      </p>
      {kabar ? <p className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--text)]" role="status">{kabar}</p> : null}

      <form
        className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
        onSubmit={(e) => { e.preventDefault(); if (nama.trim() && variabel.trim()) buatMut.mutate(); }}
      >
        <label className="block">
          <span className="text-xs font-medium text-[var(--dim)]">Nama uji</span>
          <input aria-label="Nama uji" value={nama} onChange={(e) => setNama(e.target.value)} placeholder="mis. Tanpa kafein sesudah jam 14" className={KELAS_ISIAN} />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-[var(--dim)]">Perlakuan yang diuji</span>
          <input aria-label="Perlakuan yang diuji" value={variabel} onChange={(e) => setVariabel(e.target.value)} placeholder="mis. tidak minum kafein sesudah jam 14" className={KELAS_ISIAN} />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-[var(--dim)]">Yang diukur (metrik)</span>
          <input aria-label="Metrik yang diukur" value={metrik} onChange={(e) => setMetrik(e.target.value)} placeholder="hrv" className={KELAS_ISIAN} />
        </label>
        <div className="grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="text-xs font-medium text-[var(--dim)]">Tanggal mulai</span>
            <input aria-label="Tanggal mulai uji" type="date" value={tanggalMulai} onChange={(e) => setTanggalMulai(e.target.value)} className={KELAS_ISIAN} />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[var(--dim)]">Durasi (hari)</span>
            <input aria-label="Durasi uji dalam hari" type="number" min={1} max={365} value={durasi} onChange={(e) => setDurasi(e.target.value)} className={KELAS_ISIAN} />
          </label>
        </div>
        <div className="sm:col-span-2">
          <button type="submit" disabled={buatMut.isPending || !nama.trim() || !variabel.trim()} className={`${KELAS_TOMBOL} bg-[var(--accent)] text-white ring-[var(--accent)]`}>
            Buat uji
          </button>
        </div>
      </form>

      <div className="mt-4 border-t border-[var(--border)] pt-3">
        <h4 className="text-xs font-semibold text-[var(--text)]">Uji yang tercatat</h4>
        {status.isPending ? (
          <p className="mt-1.5 text-sm text-[var(--dim)]">Memuat daftar uji…</p>
        ) : status.data && !status.data.ok ? (
          <p className="mt-1.5 text-sm text-[var(--dim)]">Daftar uji belum bisa dibaca{status.data.error ? `: ${status.data.error}` : "."}</p>
        ) : uji.length === 0 ? (
          <p className="mt-1.5 text-sm text-[var(--dim)]">Belum ada uji — buat uji pertamamu lewat formulir di atas.</p>
        ) : (
          <ul className="mt-1.5 space-y-2.5">
            {uji.map((u) => (
              <li key={u.id} className="rounded-lg bg-[var(--surface2)] px-3 py-2.5 ring-1 ring-[var(--border)]">
                <p className="text-sm text-[var(--text)]"><strong>{u.nama}</strong> <span className="text-xs text-[var(--dim)]">· status {u.status === "aktif" ? "sedang berjalan" : u.status}</span></p>
                {u.status === "aktif" ? (
                  <div className="mt-2 flex flex-wrap items-end gap-2">
                    <label className="block">
                      <span className="text-xs font-medium text-[var(--dim)]">Tanggal catatan</span>
                      <input aria-label={`Tanggal catatan kepatuhan ${u.nama}`} type="date" value={tanggalCatat} onChange={(e) => setTanggalCatat(e.target.value)} className={KELAS_ISIAN} />
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-[var(--dim)]">Nilai metrik (boleh kosong)</span>
                      <input aria-label={`Nilai metrik ${u.nama}`} value={nilaiMetrik} onChange={(e) => setNilaiMetrik(e.target.value)} placeholder="mis. 68" className={KELAS_ISIAN} />
                    </label>
                    <button type="button" disabled={catatMut.isPending} onClick={() => catatMut.mutate({ trialId: String(u.id), patuh: true })} className={`${KELAS_TOMBOL} bg-[var(--accent)] text-white ring-[var(--accent)]`}>Catat patuh</button>
                    <button type="button" disabled={catatMut.isPending} onClick={() => catatMut.mutate({ trialId: String(u.id), patuh: false })} className={`${KELAS_TOMBOL} bg-[var(--surface)] text-[var(--text)] ring-[var(--border)]`}>Catat tidak patuh</button>
                    <button type="button" disabled={hentiMut.isPending} onClick={() => hentiMut.mutate(String(u.id))} className={`${KELAS_TOMBOL} bg-[var(--surface)] font-semibold text-[var(--rose)] ring-[var(--border)]`}>Hentikan uji</button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {aktif.length === 0 && uji.length > 0 ? <p className="mt-2 text-xs text-[var(--dim)]">Tidak ada uji yang sedang berjalan saat ini.</p> : null}
      </div>
    </div>
  );
}
