// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 33 dari 38; perilaku identik, hanya struktur berkas.
import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CircleDot, CloudSun, Coffee, FileText, Heart, Laptop, Plane, Pill, Smile, Sun, Thermometer, Users, Utensils } from "lucide-react";
import { api } from "../api";
import type { Baselines, DashConfig, SettingsRequest } from "../viewModels/libC01";
import { SECTION_TITLE_CLASS } from "./libC12";
import { fmtDateTimeId } from "./libC26";
import { fmtIdNumber, parseIdNumber } from "../tabs/libC31";
import type { SaveSettingsPayload, SettingsChangesInput } from "../tabs/libC31";
import { BannerKonflikPengaturan, muatConfigAktual, nilaiFormDariConfig } from "./libC39";
import { GeminiKeySection } from "./libC32";

export function SettingsPanel({ config, settingsRequest, baselines }: { config: DashConfig | null; settingsRequest: SettingsRequest; baselines?: Baselines | null }) {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [hrMaks, setHrMaks] = useState("");
  const [tidurJam, setTidurJam] = useState("");
  // D185-G Bagian 3(a): profil perangkat (nama jam + versi firmware,
  // dicatat pengguna dari menu About di jam) — opsional, default kosong.
  const [namaPerangkat, setNamaPerangkat] = useState("");
  const [versiFirmware, setVersiFirmware] = useState("");
  const [cakupanPct, setCakupanPct] = useState("");
  const [standarJam, setStandarJam] = useState("");
  const [parsialJam, setParsialJam] = useState("");
  const [konfirmasiJam, setKonfirmasiJam] = useState("");
  const [deviasiJam, setDeviasiJam] = useState("");
  const [toleransiMenit, setToleransiMenit] = useState("");
  const [hijauJam, setHijauJam] = useState("");
  const [kuningJam, setKuningJam] = useState("");
  const [durWarnMenit, setDurWarnMenit] = useState("");
  const [keyDate, setKeyDate] = useState("");
  // Step v1.0: potret nilai awal formulir (dari config versi yang sama)
  // untuk menentukan tombol Simpan Perubahan hanya tampil saat berubah.
  const [initial, setInitial] = useState<Record<string, string> | null>(null);
  // D187-G Bagian 2 (E-35): basis form adalah config AKTUAL (dibaca
  // dari config.json di disk saat tab dibuka), BUKAN versi beku
  // snapshot — versi beku inilah yang mengirim expectedVersion basi
  // pada insiden 19:51 WIB. Banner konflik + status muat ulang.
  const [basis, setBasis] = useState<DashConfig | null>(config);
  const [banner, setBanner] = useState<string | null>(null);
  const [memuatAktual, setMemuatAktual] = useState(false);
  // D187-G Bagian 2: true sesudah user berhasil memuat ulang versi
  // terbaru — banner penolakan lama ditutup (aksinya selesai).
  const [tutupPenolakan, setTutupPenolakan] = useState(false);
  useEffect(() => { setTutupPenolakan(false); }, [settingsRequest?.id]);
  const lewatiIsiUlang = useRef(false);

  // Isi formulir dari config setiap kali VERSI basis berubah (muatan
  // pertama, snapshot baru sesudah permintaan diterapkan, atau muat
  // ulang versi terbaru).
  const basisConfig = basis ?? config;
  const configVersion = basisConfig?.version ?? null;
  // Pasangan [kunci, nilai saat ini, pengatur] untuk isi ulang +
  // penggabungan muat ulang (ketikan user dipertahankan).
  const pasangan: [string, string, (v: string) => void][] = [
    ["hrMaks", hrMaks, setHrMaks], ["tidurJam", tidurJam, setTidurJam],
    ["namaPerangkat", namaPerangkat, setNamaPerangkat], ["versiFirmware", versiFirmware, setVersiFirmware],
    ["cakupanPct", cakupanPct, setCakupanPct], ["standarJam", standarJam, setStandarJam],
    ["parsialJam", parsialJam, setParsialJam], ["konfirmasiJam", konfirmasiJam, setKonfirmasiJam],
    ["deviasiJam", deviasiJam, setDeviasiJam], ["toleransiMenit", toleransiMenit, setToleransiMenit],
    ["hijauJam", hijauJam, setHijauJam], ["kuningJam", kuningJam, setKuningJam],
    ["durWarnMenit", durWarnMenit, setDurWarnMenit], ["keyDate", keyDate, setKeyDate],
  ];
  const terapkanNilai = (nilai: Record<string, string>) => {
    for (const [kunci, , atur] of pasangan) atur(nilai[kunci] ?? "");
  };
  useEffect(() => {
    if (!basisConfig) return;
    if (lewatiIsiUlang.current) { lewatiIsiUlang.current = false; return; }
    const nilai = nilaiFormDariConfig(basisConfig);
    terapkanNilai(nilai);
    setInitial(nilai);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configVersion]);

  // Snapshot baru yang LEBIH BARU dari basis menaikkan basis (isi
  // ulang mengikuti, seperti perilaku lama); snapshot lama diabaikan.
  useEffect(() => {
    if (!config) return;
    setBasis((lama) => (lama == null || config.version > lama.version ? config : lama));
  }, [config?.version]);

  // D187-G Bagian 2 (E-35): baca config AKTUAL saat tab dibuka
  // (mesinnya di libC39 — pertahankan ketikan saat muat ulang).
  const ambilGetConfigAktual = () => (api as unknown as { getConfigAktual?: (args: Record<string, never>) => Promise<{ ok: boolean; version: number; config: DashConfig }> }).getConfigAktual;
  const nilaiSaatIni = () => {
    const r: Record<string, string> = {};
    for (const [kunci, nilai] of pasangan) r[kunci] = nilai;
    return r;
  };
  const muatAktual = (pertahankan: boolean, beriTahu: boolean): Promise<boolean> =>
    muatConfigAktual({
      ambil: ambilGetConfigAktual(), basisConfig, initial, nilaiSaatIni: nilaiSaatIni(),
      pertahankan, beriTahu, setMemuat: setMemuatAktual, setBasis, setInitial, terapkanNilai,
      lewatiIsiUlang, setBanner, setNotice,
    });
  useEffect(() => {
    void muatAktual(false, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = useMutation({
    mutationFn: async () => await api.refreshFromGarmin({}),
    onSuccess: (data) => {
      // Cabang spawned: segarkan Diagnostik + status sinkron seketika
      // (perbaikan hantu status 2026-12-03, butir 3 — sama seperti
      // tombol Perbarui di header).
      if (data.taskId) {
        void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
        void queryClient.invalidateQueries({ queryKey: ["syncStatus"] });
      }
    },
    onError: () => setNotice("Permintaan tersimpan, tetapi sinkron tidak bisa dimulai sekarang — permintaan akan dieksekusi agen pada sinkron manual berikutnya."),
  });
  const afterSaved = (pesan: string) => {
    setNotice(pesan);
    setFormError(null);
    setConfirmReset(false);
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
    refresh.mutate();
  };
  const save = useMutation({
    mutationFn: async (payload: SaveSettingsPayload) => await api.saveSettings(payload),
    // D187-G Bagian 2 (E-35): "Tersimpan" HANYA bila server
    // mengembalikan status diterapkan + versi baru (komit
    // config_store.py sudah sukses). Respons tanpa versi baru
    // (jalur lama) tidak diklaim sebagai sudah diterapkan.
    onSuccess: (data) => {
      if (data.request.status === "diterapkan" && typeof data.versionBaru === "number") {
        setBanner(null);
        setFormError(null);
        setConfirmReset(false);
        void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
        void queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
        setNotice(`Tersimpan — pengaturan kini versi v${data.versionBaru}. Nilai baru akan tercetak di laporan PDF mulai sinkron berikutnya. Sinkron dimulai agar snapshot baru menerbitkan nilainya.`);
        void muatAktual(false, false);
        refresh.mutate();
      } else {
        // Respons jalur lama tanpa nomor versi baru: JANGAN klaim
        // "Tersimpan" — penerapan belum bisa dipastikan; hanya dicatat.
        afterSaved("Permintaanmu dicatat (status: menunggu), tetapi belum bisa dipastikan sudah diterapkan — server tidak mengirim nomor versi baru. Agen menerapkannya pada sinkron berikutnya; periksa lagi nilainya setelah sinkron, lalu coba simpan lagi bila belum berubah.");
      }
    },
    onError: (e) => setBanner(e instanceof Error ? e.message : "Permintaan gagal disimpan — coba lagi sebentar lagi."),
  });
  const reset = useMutation({
    mutationFn: async () => await api.resetSettings({}),
    onSuccess: () => afterSaved("Permintaan kembalikan default tersimpan (status: menunggu). Sinkron dimulai — agen menjalankannya lewat config terpusat (reset aman, kalibrasi dipertahankan), lalu snapshot baru menerbitkan nilai defaultnya."),
    onError: (e) => setFormError(e instanceof Error ? e.message : "Permintaan reset gagal disimpan — coba lagi sebentar lagi."),
  });

  const pending = settingsRequest?.status === "menunggu";
  const currentValues: Record<string, string> = { hrMaks, tidurJam, namaPerangkat, versiFirmware, cakupanPct, standarJam, parsialJam, konfirmasiJam, deviasiJam, toleransiMenit, hijauJam, kuningJam, durWarnMenit, keyDate };
  const dirty = initial != null && Object.keys(currentValues).some((k) => currentValues[k] !== initial[k]);

  const submit = () => {
    if (!basisConfig) return;
    setFormError(null);
    let err: string | null = null;
    const reqNum = (raw: string, label: string, min: number, max: number): number => {
      const n = parseIdNumber(raw);
      if (n == null || n < min || n > max) {
        err = `${label} harus berupa angka antara ${fmtIdNumber(min)} dan ${fmtIdNumber(max)}.`;
        return NaN;
      }
      return n;
    };
    const changes: SettingsChangesInput = {};
    // Pribadi
    const hrParsed = hrMaks.trim() === "" ? null : parseIdNumber(hrMaks);
    if (hrMaks.trim() !== "" && (hrParsed == null || hrParsed < 30 || hrParsed > 250)) {
      setFormError("HR maks pribadi harus berupa angka 30–250, atau kosongkan untuk memakai acuan otomatis dari aktivitas lari.");
      return;
    }
    if (hrParsed !== basisConfig.pribadi.hrMaks) (changes.pribadi ??= {}).hrMaks = hrParsed;
    const tidur = reqNum(tidurJam, "Kebutuhan tidur dasar", 3, 16);
    if (err) { setFormError(err); return; }
    if (tidur !== basisConfig.pribadi.kebutuhanTidurJam) (changes.pribadi ??= {}).kebutuhanTidurJam = tidur;
    // Profil perangkat (D185-G Bagian 3a): opsional — kosong = null
    // (hapus catatan), hanya dikirim bila berubah; tidak pernah
    // memblokir field lain (validasi panjang saja, tanpa nilai wajib).
    const namaBaru = namaPerangkat.trim() === "" ? null : namaPerangkat.trim();
    const firmwareBaru = versiFirmware.trim() === "" ? null : versiFirmware.trim();
    if (namaBaru != null && namaBaru.length > 80) { setFormError("Nama jam maksimal 80 karakter."); return; }
    if (firmwareBaru != null && firmwareBaru.length > 40) { setFormError("Versi firmware maksimal 40 karakter."); return; }
    const namaLama = basisConfig.profil_perangkat?.nama_perangkat ?? null;
    const firmwareLama = basisConfig.profil_perangkat?.versi_firmware ?? null;
    if (namaBaru !== namaLama) (changes.profil_perangkat ??= {}).nama_perangkat = namaBaru;
    if (firmwareBaru !== firmwareLama) (changes.profil_perangkat ??= {}).versi_firmware = firmwareBaru;
    // Kelengkapan
    const cakPct = reqNum(cakupanPct, "Cakupan PENUH", 50, 100);
    if (err) { setFormError(err); return; }
    const cakVal = Math.round((cakPct / 100) * 1000) / 1000;
    if (Math.abs(cakVal - basisConfig.kelengkapan.siang_penuh_cakupan) > 1e-9) (changes.kelengkapan ??= {}).siang_penuh_cakupan = cakVal;
    const standar = reqNum(standarJam, "Ambang standar", 0, 24);
    const parsial = reqNum(parsialJam, "Ambang parsial", 0, 24);
    const konfirmasi = reqNum(konfirmasiJam, "Konfirmasi tidur", 0, 24);
    const deviasi = reqNum(deviasiJam, "Deviasi pola", 0, 24);
    const toleransi = reqNum(toleransiMenit, "Toleransi proksi", 0, 600);
    if (err) { setFormError(err); return; }
    if (standar !== basisConfig.kelengkapan.siang_standar_jam) (changes.kelengkapan ??= {}).siang_standar_jam = standar;
    if (parsial !== basisConfig.kelengkapan.siang_parsial_jam) (changes.kelengkapan ??= {}).siang_parsial_jam = parsial;
    if (konfirmasi !== basisConfig.kelengkapan.konfirmasi_tidur_jam) (changes.kelengkapan ??= {}).konfirmasi_tidur_jam = konfirmasi;
    if (deviasi !== basisConfig.kelengkapan.deviasi_pola_jam) (changes.kelengkapan ??= {}).deviasi_pola_jam = deviasi;
    if (toleransi !== basisConfig.kelengkapan.toleransi_proksi_menit) (changes.kelengkapan ??= {}).toleransi_proksi_menit = toleransi;
    // Kesegaran
    const hijau = Math.round(reqNum(hijauJam, "Ambang hijau", 1, 72));
    const kuning = Math.round(reqNum(kuningJam, "Ambang kuning", 2, 336));
    const durWarn = Math.round(reqNum(durWarnMenit, "WARN durasi", 1, 120));
    if (err) { setFormError(err); return; }
    if (kuning <= hijau) { setFormError("Ambang kuning harus lebih besar dari ambang hijau."); return; }
    if (hijau !== basisConfig.kesegaran.hijauJam) (changes.kesegaran ??= {}).hijauJam = hijau;
    if (kuning !== basisConfig.kesegaran.kuningJam) (changes.kesegaran ??= {}).kuningJam = kuning;
    if (durWarn !== basisConfig.kesegaran.durasiWarnMenit) (changes.kesegaran ??= {}).durasiWarnMenit = durWarn;
    // Tanggal kedaluwarsa key
    if (keyDate !== basisConfig.keyExpiryDate) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(keyDate)) { setFormError("Tanggal kedaluwarsa key tidak valid."); return; }
      changes.keyExpiryDate = keyDate;
    }
    if (Object.keys(changes).length === 0) {
      setFormError("Belum ada nilai yang berubah dari config saat ini — ubah minimal satu nilai dulu.");
      return;
    }
    save.mutate({ changes, expectedVersion: basisConfig.version });
  };

  const inputCls = "mt-1 block min-h-[44px] w-full rounded-lg bg-[var(--surface2)] px-3 py-2 text-right text-sm text-[var(--text)] tabular-nums ring-1 ring-[var(--border)] disabled:opacity-50";
  // D185-G Bagian 3(a): nama jam & versi firmware adalah TEKS (bukan
  // angka) — rata kiri agar mudah dibaca; angka tetap rata kanan.
  const inputClsKiri = "mt-1 block min-h-[44px] w-full rounded-lg bg-[var(--surface2)] px-3 py-2 text-left text-sm text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50";
  const labelCls = "text-xs font-medium text-[var(--text)]";

  return (
    <section aria-label="Pengaturan config terpusat" className="mx-auto mt-4 w-full max-w-2xl">
      <h2 className={SECTION_TITLE_CLASS}>Pengaturan</h2>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        Semua ambang &amp; label Garmin dibaca dari satu config terpusat milik pipeline. Menyimpan di sini langsung menerapkan perubahan ke config itu — bila berhasil, versi baru tampil di bawah; bila versinya sudah berubah sejak halaman ini dibuka, kamu akan diberi tahu dan diminta memuat ulang (tidak ada yang disimpan diam-diam). Angka desimal boleh ditulis dengan koma (mis. 7,5).
      </p>

      <BannerKonflikPengaturan bannerLokal={banner} settingsRequest={settingsRequest} memuat={memuatAktual} tutupPenolakanTersimpan={tutupPenolakan} onMuatUlang={async () => { const ok = await muatAktual(true, true); if (ok) setTutupPenolakan(true); }} />

      {settingsRequest ? (
        <div className={`mt-3 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-1 ${settingsRequest.status === "ditolak" ? "ring-[var(--rose)]" : "ring-[var(--border)]"}`} role="status" aria-label="Status permintaan pengaturan terakhir">
          <p className="text-sm text-[var(--text)]">
            Permintaan terakhir ({settingsRequest.kind === "reset" ? "kembalikan default" : "perubahan nilai"}, dibuat {fmtDateTimeId(settingsRequest.createdAt)}):{" "}
            <strong>{settingsRequest.status === "menunggu" ? "menunggu dieksekusi agen pada refresh berikutnya" : settingsRequest.status}</strong>
          </p>
          {settingsRequest.message ? (
            <p className={`mt-1 text-xs leading-relaxed ${settingsRequest.status === "ditolak" ? "font-medium text-[var(--rose)]" : "text-[var(--dim)]"}`}>{settingsRequest.message}</p>
          ) : null}
          {pending ? (
            <p className="mt-1 text-xs text-[var(--dim)]">Tombol Simpan nonaktif selama permintaan ini menunggu — satu permintaan pada satu waktu agar gerbang versi config tidak saling menabrak.</p>
          ) : null}
        </div>
      ) : null}

      {notice ? <p className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs text-[var(--text)]" role="status">{notice}</p> : null}

      {!basisConfig ? (
        <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
          <p className="text-sm font-semibold text-[var(--text)]">Blok config belum tersedia</p>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            Snapshot terakhir belum membawa blok config dari pipeline, jadi belum ada nilai yang bisa ditampilkan atau diubah di sini. Label &amp; ambang sementara memakai fallback standar Garmin. Halaman ini terisi otomatis setelah sinkron pertama yang menerbitkan blok config.
          </p>
        </div>
      ) : (
        <div className="mt-3 space-y-4">
          <div className="rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
            <h3 className="text-sm font-semibold text-[var(--text)]">Kalibrasi Fisiologis</h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">Acuan pribadi dan ambang kelengkapan data yang dikalibrasi dari riwayatmu sendiri.</p>
            <h4 className="mt-4 text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Pribadi</h4>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={labelCls}>
                HR maks pribadi (bpm)
                <input type="text" inputMode="numeric" aria-label="HR maks pribadi dalam bpm, boleh kosong" value={hrMaks} onChange={(e) => setHrMaks(e.target.value)} disabled={pending} className={inputCls} placeholder="kosong = acuan otomatis" />
                <span className="mt-1 block text-2xs font-normal text-[var(--dim)]">Kosongkan untuk memakai acuan otomatis (HR maks aktivitas lari tertinggi 180 hari terakhir).</span>
              </label>
              <label className={labelCls}>
                Kebutuhan tidur dasar (jam)
                <input type="text" inputMode="decimal" aria-label="Kebutuhan tidur dasar dalam jam" value={tidurJam} onChange={(e) => setTidurJam(e.target.value)} disabled={pending} className={inputCls} />
              </label>
            </div>
          <div className="mt-5 border-t border-[var(--border)] pt-4">
            <h4 className="text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Perangkat (jam)</h4>
            <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Catatan tentang jam Garminmu, ditulis olehmu sendiri — akan tampil di laporan berlabel &quot;(dicatat pengguna)&quot;. Opsional: boleh dikosongkan, dan mengosongkannya tidak mengubah pengaturan lain. Perubahan nama jam &amp; versi firmware akan tercetak di laporan PDF mulai sinkron berikutnya.</p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={labelCls}>
                Nama jam (tipe/model)
                <input type="text" inputMode="text" aria-label="Nama jam, tipe atau model" value={namaPerangkat} onChange={(e) => setNamaPerangkat(e.target.value)} disabled={pending} className={inputClsKiri} placeholder="Ketik tipe/model jam" />
                <span className="mt-1 block text-2xs font-normal text-[var(--dim)]">Isi dari menu About di jam; akan tampil di laporan berlabel &quot;(dicatat pengguna)&quot;.</span>
              </label>
              <label className={labelCls}>
                Versi firmware (perangkat lunak jam)
                <input type="text" inputMode="text" aria-label="Versi firmware jam" value={versiFirmware} onChange={(e) => setVersiFirmware(e.target.value)} disabled={pending} className={inputClsKiri} placeholder="Ketik versi dari menu About" />
                <span className="mt-1 block text-2xs font-normal text-[var(--dim)]">Perangkat lunak di dalam jam — versinya ada di menu About di jam, di bawah nama jam.</span>
              </label>
            </div>
          </div>
          <div className="mt-5 border-t border-[var(--border)] pt-4">
            <h4 className="text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Ambang kelengkapan data</h4>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={labelCls}>
                Siang PENUH — cakupan bangun ≥ (%)
                <input type="text" inputMode="decimal" aria-label="Cakupan siang PENUH dalam persen" value={cakupanPct} onChange={(e) => setCakupanPct(e.target.value)} disabled={pending} className={inputCls} />
              </label>
              <label className={labelCls}>
                Siang STANDAR — jam pakai ≥ (jam)
                <input type="text" inputMode="decimal" aria-label="Ambang standar jam pakai siang dalam jam" value={standarJam} onChange={(e) => setStandarJam(e.target.value)} disabled={pending} className={inputCls} />
                <span className="mt-1 block text-2xs font-normal text-[var(--dim)]">Nilai aktif saat ini adalah hasil kalibrasi — mengubahnya berarti menimpa ambang kalibrasi itu.</span>
              </label>
              <label className={labelCls}>
                Siang PARSIAL — jam pakai ≥ (jam)
                <input type="text" inputMode="decimal" aria-label="Ambang parsial jam pakai siang dalam jam" value={parsialJam} onChange={(e) => setParsialJam(e.target.value)} disabled={pending} className={inputCls} />
              </label>
              <label className={labelCls}>
                Penanda tidur pendek — tidur &lt; (jam)
                <input type="text" inputMode="decimal" aria-label="Ambang konfirmasi tidur pendek dalam jam" value={konfirmasiJam} onChange={(e) => setKonfirmasiJam(e.target.value)} disabled={pending} className={inputCls} />
              </label>
              <label className={labelCls}>
                Penanda deviasi pola — menyimpang &gt; (jam)
                <input type="text" inputMode="decimal" aria-label="Ambang deviasi pola pemakaian dalam jam" value={deviasiJam} onChange={(e) => setDeviasiJam(e.target.value)} disabled={pending} className={inputCls} />
              </label>
              <label className={labelCls}>
                Toleransi selisih proksi (menit)
                <input type="text" inputMode="decimal" aria-label="Toleransi selisih proksi dalam menit" value={toleransiMenit} onChange={(e) => setToleransiMenit(e.target.value)} disabled={pending} className={inputCls} />
              </label>
            </div>
          </div>
          </div>

          <div className="rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
            <h3 className="text-sm font-semibold text-[var(--text)]">Mesin Baseline &amp; Analisis</h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">Ambang kesegaran badge dan mesin baseline pribadi 28 hari yang menilai setiap metrik terhadap kebiasaanmu.</p>
            <h4 className="mt-4 text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Ambang kesegaran &amp; durasi</h4>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className={labelCls}>
                Badge hijau ≤ (jam)
                <input type="text" inputMode="numeric" aria-label="Ambang hijau badge kesegaran dalam jam" value={hijauJam} onChange={(e) => setHijauJam(e.target.value)} disabled={pending} className={inputCls} />
              </label>
              <label className={labelCls}>
                Badge kuning ≤ (jam)
                <input type="text" inputMode="numeric" aria-label="Ambang kuning badge kesegaran dalam jam" value={kuningJam} onChange={(e) => setKuningJam(e.target.value)} disabled={pending} className={inputCls} />
              </label>
              <label className={labelCls}>
                WARN durasi &gt; (menit)
                <input type="text" inputMode="numeric" aria-label="Ambang peringatan durasi sinkron dalam menit" value={durWarnMenit} onChange={(e) => setDurWarnMenit(e.target.value)} disabled={pending} className={inputCls} />
              </label>
            </div>
          <div className="mt-5 border-t border-[var(--border)] pt-4">
            <h4 className="text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">Mesin baseline pribadi (baca-saja)</h4>
            <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Kebiasaan 28 hari terakhirmu dihitung otomatis setiap kali data diperbarui, dari pengaturan utama; hasilnya tampil di kartu-kartu utama sebagai rentang kebiasaanmu. Status tiap ukuran dari data terakhir yang tersimpan:</p>
            {baselines ? (
              <ul className="mt-2 space-y-1 text-xs">
                {Object.entries(baselines.metrik).map(([key, m]) => (
                  <li key={key} className="flex items-center justify-between gap-2 tabular-nums">
                    <span className="font-medium text-[var(--text)]">{{ hrv: "Variasi detak jantung (HRV)", rhr: "Detak jantung istirahat", tidur: "Durasi Tidur", stres: "Stres Harian", respirasi: "Napas saat Tidur" }[key] ?? key}</span>
                    <span className="text-[var(--dim)]">{m.status === "aktif" ? `aktif · dari ${m.n ?? "—"} hari yang tercatat` : m.status === "kalibrasi" ? "masih mengumpulkan data — belum cukup" : "tidak tersedia"}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-[var(--dim)]">Blok baselines belum terbit di snapshot tersimpan.</p>
            )}
          </div>
          </div>

          <div className="rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
            <h3 className="text-sm font-semibold text-[var(--text)]">Status Konfigurasi &amp; Sistem</h3>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">Versi config terpusat, kedaluwarsa key Garmin, dan sinkron susulan pagi.</p>
            <dl className="mt-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--dim)]">Versi config</dt>
                <dd className="font-semibold text-[var(--text)] tabular-nums">{basisConfig.version}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--dim)]">Sumber perubahan</dt>
                <dd className="font-medium text-[var(--text)]">{basisConfig.source}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[var(--dim)]">Diperbarui</dt>
                <dd className="font-medium text-[var(--text)] tabular-nums">{fmtDateTimeId(basisConfig.updatedAt)}</dd>
              </div>
              {basisConfig.reason ? (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--dim)]">Alasan</dt>
                  <dd className="text-right font-medium text-[var(--text)]">{basisConfig.reason}</dd>
                </div>
              ) : null}
            </dl>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={labelCls}>
                Tanggal kedaluwarsa key Garmin
                <input type="date" aria-label="Tanggal kedaluwarsa key Garmin" value={keyDate} onChange={(e) => setKeyDate(e.target.value)} disabled={pending} className={inputCls} />
                <span className="mt-1 block text-2xs font-normal text-[var(--dim)]">Hanya tanggalnya — key-nya sendiri tidak pernah disimpan atau tampil di sini.</span>
              </label>
              <div className="text-xs leading-relaxed text-[var(--dim)]">
                <p className="font-medium text-[var(--text)]">Sinkron susulan pagi (baca-saja)</p>
                <p className="mt-1">Batas jam pagi: <strong className="text-[var(--text)]">{basisConfig.susulan.batasJamPagi} WIB</strong></p>
                <p>Interval antarpercobaan: <strong className="text-[var(--text)]">{basisConfig.susulan.intervalMenit} menit</strong></p>
                <p>Maks percobaan per hari: <strong className="text-[var(--text)]">{basisConfig.susulan.maksPercobaan}×</strong></p>
              </div>
            </div>
          </div>

          {formError ? <p className="text-sm font-medium text-[var(--rose)]" role="alert">{formError}</p> : null}

          <div className="flex flex-wrap items-center gap-2">
            {dirty ? (
              <button
                type="button"
                aria-label="Simpan perubahan pengaturan ke config terpusat"
                disabled={pending || save.isPending}
                onClick={submit}
                className="min-h-[44px] rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
              >
                {save.isPending ? "Menyimpan…" : "Simpan Perubahan"}
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Kembalikan pengaturan ke nilai default"
              disabled={pending || reset.isPending}
              onClick={() => setConfirmReset(true)}
              className="rounded-full bg-[var(--surface)] px-5 py-2.5 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
            >
              Kembalikan default
            </button>
          </div>

          {confirmReset ? (
            <div className="rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-2 ring-[var(--amber)]" role="alertdialog" aria-label="Konfirmasi kembalikan default">
              <p className="text-sm font-semibold text-[var(--text)]">Kembalikan semua nilai ke default?</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                Reset ini <strong className="text-[var(--text)]">aman</strong>: ambang kelengkapan hasil kalibrasi aktif <strong className="text-[var(--text)]">dipertahankan</strong> (termasuk standar {fmtIdNumber(basisConfig.kelengkapan.siang_standar_jam)} jam) dan tanggal kedaluwarsa key tidak berubah. Nilai lain — pribadi, kesegaran, dan kamus label — kembali ke default Garmin. Reset dijalankan agen lewat config terpusat pada sinkron berikutnya, bukan seketika.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-label="Ya, kembalikan ke default lewat config terpusat"
                  disabled={reset.isPending}
                  onClick={() => reset.mutate()}
                  className="rounded-full bg-[var(--amber)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {reset.isPending ? "Mencatat…" : "Ya, kembalikan default"}
                </button>
                <button
                  type="button"
                  aria-label="Batalkan kembalikan default"
                  disabled={reset.isPending}
                  onClick={() => setConfirmReset(false)}
                  className="rounded-full bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
                >
                  Batal
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}

      <GeminiKeySection />
    </section>
  );
}

// ---------- Step 0.9 (D36): tab Jurnal life_events ----------
// Daftar event tersimpan (dari blok lifeEvents snapshot — ditulis
// pipeline) + formulir permintaan BARU / HAPUS dengan pola agen yang
// sama seperti Pengaturan: formulir TIDAK menulis data langsung,
// melainkan mencatat permintaan lewat markLifeEventRequest; agen
// menerapkannya lewat CLI life_events.py pada sinkron berikutnya.
// Step v1.0 (zero-emoji): ikon preset Jurnal garis tipis Lucide per id
// preset config (Thermometer Sakit, Plane Perjalanan, CircleDot Tenis
// malam, Coffee Kafein sore, Utensils Makan larut, Laptop Kerja larut,
// Sun Tidur siang, Smile Perasaan pagi, FileText Catatan bebas).
export function lifeEventPresetIcon(id: string): React.ReactNode {
  const props = { size: 14, strokeWidth: 1.75 } as const;
  switch (id) {
    case "sakit": return <Thermometer {...props} />;
    case "perjalanan": return <Plane {...props} />;
    case "tenis_malam": return <CircleDot {...props} />;
    case "kafein_sore": return <Coffee {...props} />;
    case "makan_larut": return <Utensils {...props} />;
    case "kerja_larut": return <Laptop {...props} />;
    case "tidur_siang": return <Sun {...props} />;
    case "perasaan_pagi": return <Smile {...props} />;
    case "peristiwa_emosi": return <Heart {...props} />;
    case "obat_suplemen": return <Pill {...props} />;
    case "lingkungan": return <CloudSun {...props} />;
    case "sosial": return <Users {...props} />;
    default: return <FileText {...props} />;
  }
}
