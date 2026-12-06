// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 29 dari 38; perilaku identik, hanya struktur berkas.
import { Check, Play } from "lucide-react";
import { diagnosticsViewModel } from "../components/libC10";
import { SECTION_TITLE_CLASS, nf } from "../components/libC12";
import { hitungStatusHasil, kelasStatusPemeriksaan, teksRingkasanLiveProbe } from "../viewModels/libC05";
import { CheckMarkIcon, DiagAccordion, TestResultCard, fmtDateTimeId, fmtDurationMs, runStatusChip, statusBadgeClass, triggerLabel } from "../components/libC26";
import { Suspense, lazy } from "react";
// WP-5 (D174-G): panel Graph Engineering dimuat malas saat seksinya dibuka.
const GraphPanel = lazy(() => import("../components/libC27").then((m) => ({ default: m.GraphPanel })));
import { useDiagnosticsPanel } from "../components/libC28";

// D186-G Bagian 1(a): "Cek Kesehatan Runtime Space (Hidup)" — bagian
// pemeriksaan segar yang terpisah jelas dari arsip di bawah. Tombol
// "Periksa sekarang" memanggil action runLiveRuntimeProbe({}) yang
// benar-benar dieksekusi saat itu juga di aplikasi yang sedang berjalan
// (bukan dibaca dari arsip); hasilnya (ranAt segar + tiap cek: status +
// detail bahasa awam) tampil di sini. Bila belum pernah dipicu pada
// sesi ini DAN belum ada hasil tersimpan, tampil keadaan kosong yang
// jujur — bukan angka lama yang disajikan sebagai baru.
export function DiagLiveProbeSection({ d }: { d: ReturnType<typeof useDiagnosticsPanel> }) {
  const { runLiveProbe, liveProbe, liveProbeGagal } = d;
  return (
    <div className="mb-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]" aria-label="Cek Kesehatan Runtime Space (Hidup)">
      <h2 className={SECTION_TITLE_CLASS}>Cek Kesehatan Runtime Space (Hidup)</h2>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
        Pemeriksaan langsung keadaan aplikasi yang sedang berjalan sekarang — database, snapshot, laporan PDF, dan status cadangan GitHub diperiksa saat tombol ditekan, bukan dibaca dari arsip. “Runtime” artinya aplikasi yang sedang berjalan ini.
      </p>
      {liveProbe ? (
        <>
          <p className="mt-2 text-xs font-medium leading-relaxed text-[var(--text)]" role="status">
            Diperiksa: {fmtDateTimeId(liveProbe.ranAt)} · {teksRingkasanLiveProbe(liveProbe.checks)}
          </p>
          <ul className="mt-2 space-y-2">
            {liveProbe.checks.map((c) => (
              <li key={c.id} className="flex items-start gap-2.5 rounded-lg bg-[var(--surface2)] px-3 py-2 ring-1 ring-[var(--border)]">
                <span className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${kelasStatusPemeriksaan(c.status)}`}>{c.status}</span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold leading-relaxed text-[var(--text)]">{c.nama}</p>
                  <p className="text-xs leading-relaxed text-[var(--dim)]">{c.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">Belum pernah diperiksa pada sesi ini — tekan “Periksa sekarang” untuk memeriksa keadaan aplikasi saat ini.</p>
      )}
      <button
        type="button"
        aria-label="Periksa kesehatan runtime Space sekarang"
        disabled={runLiveProbe.isPending}
        onClick={() => runLiveProbe.mutate()}
        className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[#0f172a] disabled:opacity-50"
      >
        <Play size={14} strokeWidth={1.5} aria-hidden /> {runLiveProbe.isPending ? "Memeriksa…" : "Periksa sekarang"}
      </button>
      {liveProbeGagal ? (
        <p className="mt-2 text-xs leading-relaxed text-[var(--rose)]" role="alert">Pemeriksaan gagal: {liveProbeGagal} — coba lagi sebentar lagi.</p>
      ) : null}
    </div>
  );
}

export function DiagHeaderSection({ d }: { d: ReturnType<typeof useDiagnosticsPanel> }) {
  const { diag, notice, copied, runAll, selfTest, rerunPipeline, snapshotAsOf, konteksChatDiag, penghubungRingkasan, analisisKeadaanVM, chatContextAsOf, konteksAsOfCocok, waktuJawab, x01, allResults, counts, lastRunAt, copyResults, gateBlocked, gateWarn, gateBannerText } = d;
  return (<>
      {/* Step v1.0: banner ringkasan 1 baris + sorotan Perlu Perhatian
          (diagnosticsViewModel — hanya WARN/FAIL; dibuktikan AG25). */}
      {(() => {
        const vm = diagnosticsViewModel(allResults.map((r) => ({ id: r.id, name: r.name, status: r.status })));
        return (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-1 ring-[var(--border)]" role="status" aria-label="Ringkasan kesehatan sistem diagnostik">
              <p className="text-sm font-semibold text-[var(--text)]">{vm.bannerText}</p>
              <span className="text-xs text-[var(--dim)]">{lastRunAt ? `Uji terakhir: ${fmtDateTimeId(lastRunAt)}` : "Belum ada tes yang dijalankan"}</span>
              <button
                type="button"
                aria-label="Lihat hasil tes Space terakhir yang tersimpan"
                disabled={runAll.isPending}
                onClick={() => runAll.mutate()}
                className="ml-auto inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[#0f172a] disabled:opacity-50"
              >
                <Play size={13} strokeWidth={1.5} aria-hidden />
                {runAll.isPending ? "Memuat arsip…" : "Lihat Hasil Terakhir"}
              </button>
            </div>
            {vm.perluPerhatian.length > 0 ? (
              <div className="mb-4 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-2 ring-[var(--amber)]" aria-label="Item diagnostik yang perlu perhatian">
                <p className="text-xs font-semibold tracking-wider text-[var(--amber)] uppercase">Perlu Perhatian</p>
                <ul className="mt-2 space-y-1.5">
                  {vm.perluPerhatian.map((p) => (
                    <li key={p.id} className="flex items-start gap-2.5 text-xs leading-relaxed">
                      <span className={`mt-0 shrink-0 rounded-full px-2 py-0.5 text-micro font-semibold ${statusBadgeClass(p.status)}`}>{p.status}</span>
                      <span className="text-[var(--text)]"><span className="font-semibold">{p.id}</span> — {p.name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        );
      })()}

      {gateBannerText ? (
        <div className={`mb-4 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ${gateBlocked ? "ring-2 ring-[var(--rose)]" : gateWarn ? "ring-2 ring-[var(--amber)]" : "ring-1 ring-[var(--lime)]"}`} role={gateBlocked ? "alert" : "status"} aria-label="Status gerbang sinkron terakhir">
          <p className={`text-sm font-semibold leading-snug ${gateBlocked ? "text-[var(--rose)]" : gateWarn ? "text-[var(--amber)]" : "text-[var(--lime)]"}`}>{gateBannerText}</p>
          <p className="mt-0.5 text-2xs leading-relaxed text-[var(--dim)]">Gerbang = pemeriksaan otomatis: data sinkron baru hanya tampil bila lolos; bila gagal, data lama yang sudah terbukti baik tetap tampil.</p>
        </div>
      ) : null}

      <div className="rounded-[var(--radius)] bg-[var(--surface)] p-3 ring-1 ring-[var(--border)]">
        <h2 className={SECTION_TITLE_CLASS}>Diagnostik</h2>
        <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
          Dua lapis tes dengan peran berbeda: tes pipeline membandingkan history.db (sumber kebenaran) dengan Fakta Acuan beku per 27 Nov 2026 lewat fungsi pipeline yang sama; tes Space memeriksa konsistensi Space terhadap history.db untuk rentang dan tanggal yang sama. Tes yang tanggal acuannya sudah di luar jendela 14 hari berstatus SKIP (abu-abu), bukan WARN. Hasil di bawah ini adalah arsip terakhir yang tersimpan — bukan tes yang baru dijalankan; pemeriksaan segar ada di Cek Kesehatan Runtime Space (Hidup) di atas.
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
          Gerbang adalah pemeriksaan otomatis yang harus dilewati data baru sebelum boleh tampil; snapshot adalah salinan data pada satu waktu yang sedang ditampilkan aplikasi. Arti istilah lain ada di tab Lainnya, bagian Arti istilah.
        </p>
        {/* Gelombang 5 (D7 + A): keadaan bahan chat AI — baca-saja,
            teks awam; asOf konteks di samping asOf snapshot, tidak
            cocok = peringatan terbaca. */}
        <div className="mt-4 rounded-lg bg-[var(--surface2)] px-3.5 py-3 ring-1 ring-[var(--border)]" aria-label="Keadaan bahan chat AI">
          <p className="text-xs font-semibold text-[var(--text)]">Bahan chat AI</p>
          <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-[var(--dim)]">
            {konteksChatDiag ? (
              <li>Bahan chat: {konteksChatDiag.perkiraanToken != null ? nf.format(konteksChatDiag.perkiraanToken) : "—"} dari anggaran {konteksChatDiag.anggaranToken != null ? nf.format(konteksChatDiag.anggaranToken) : "—"} satuan baca mesin (token)</li>
            ) : (
              <li>Bahan chat: berkas konteks padat belum tersimpan — chat memakai konteks cadangan dari snapshot</li>
            )}
            {penghubungRingkasan ? (
              <li>Pola antarhari yang terbukti: {penghubungRingkasan.terbit} terbit, {penghubungRingkasan.ditahan} ditahan</li>
            ) : null}
            <li>
              Data snapshot per {snapshotAsOf ? fmtDateTimeId(snapshotAsOf) : "—"} · bahan chat per {chatContextAsOf ? fmtDateTimeId(chatContextAsOf) : "belum tersimpan"}
            </li>
            {konteksAsOfCocok === false ? (
              <li className="font-semibold text-[var(--amber)]" role="alert">Peringatan: waktu bahan chat tidak sama dengan waktu snapshot — jalankan Perbarui agar keduanya segar bersama.</li>
            ) : null}
            {waktuJawab && waktuJawab.jumlah > 0 ? (
              <li>
                Waktu jawab pertanyaan terakhir-terakhir (nilai tengah): total {waktuJawab.medianTotalMs != null ? `${nf.format(Math.round(waktuJawab.medianTotalMs / 100) / 10)} detik` : "—"}
                {waktuJawab.medianModelMs != null ? <> · menunggu model {nf.format(Math.round(waktuJawab.medianModelMs / 100) / 10)} detik</> : null}
                {" "}dari {waktuJawab.jumlah} pertanyaan terakhir
              </li>
            ) : null}
          </ul>
        </div>
        {/* Gelombang agen ke-10 (D92-G): keadaan analisis pasca-olahraga
            — baca-saja, teks awam; catatan kejujuran blok peristiwa
            dirender apa adanya dari pipeline. */}
        {analisisKeadaanVM ? (
          <div className="mt-4 rounded-lg bg-[var(--surface2)] px-3.5 py-3 ring-1 ring-[var(--border)]" aria-label="Keadaan analisis sesudah olahraga">
            <p className="text-xs font-semibold text-[var(--text)]">Analisis sesudah olahraga</p>
            <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-[var(--dim)]">
              <li>{analisisKeadaanVM.ringkasanTeks}</li>
              {analisisKeadaanVM.pindaiTeks ? <li>{analisisKeadaanVM.pindaiTeks}</li> : null}
              {analisisKeadaanVM.peristiwaTeks ? <li>{analisisKeadaanVM.peristiwaTeks}</li> : null}
              {analisisKeadaanVM.catatanKejujuran ? <li>{analisisKeadaanVM.catatanKejujuran}</li> : null}
            </ul>
          </div>
        ) : null}
        <div className="mt-4 flex flex-wrap items-center gap-2" role="status" aria-label="Ringkasan hasil tes">
          <span className="rounded-full bg-[var(--lime)] px-3 py-1 text-xs font-semibold text-black">{counts.pass} PASS</span>
          <span className="rounded-full bg-[var(--amber)] px-3 py-1 text-xs font-semibold text-black">{counts.warn} WARN</span>
          <span className="rounded-full bg-[var(--rose)] px-3 py-1 text-xs font-semibold text-black">{counts.fail} FAIL</span>
          <span className="rounded-full bg-[var(--dim)] px-3 py-1 text-xs font-semibold text-black">{counts.skip} SKIP</span>
          {x01 ? (
            <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">
              Uji runner: X01 {x01.status}{x01.status === "FAIL" ? " (sesuai harapan)" : ""}
            </span>
          ) : null}
          <span className="text-xs text-[var(--dim)]">{lastRunAt ? `Terakhir dijalankan: ${fmtDateTimeId(lastRunAt)}` : "Belum ada tes yang dijalankan"}</span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            aria-label="Tampilkan hasil tes Space terakhir yang tersimpan"
            disabled={runAll.isPending}
            onClick={() => runAll.mutate()}
            className="min-h-[44px] rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[#0f172a] disabled:opacity-50"
          >
            {runAll.isPending ? "Memuat arsip…" : <span className="inline-flex items-center gap-1.5"><Play size={14} strokeWidth={1.5} aria-hidden /> Lihat hasil tes terakhir</span>}
          </button>
          <button
            type="button"
            aria-label="Jalankan ulang tes pipeline saja tanpa menarik data baru"
            disabled={rerunPipeline.isPending}
            onClick={() => rerunPipeline.mutate()}
            className="min-h-[44px] rounded-full bg-[var(--surface2)] px-4 py-2.5 text-sm font-semibold text-[var(--accent)] ring-1 ring-[var(--border)] disabled:opacity-50"
          >
            {rerunPipeline.isPending ? "Meminta…" : "Jalankan ulang tes pipeline"}
          </button>
          <button
            type="button"
            aria-label="Uji runner dengan satu tes yang sengaja gagal"
            disabled={selfTest.isPending}
            onClick={() => selfTest.mutate()}
            className="min-h-[44px] rounded-full bg-[var(--surface2)] px-4 py-2.5 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
          >
            {selfTest.isPending ? "Menjalankan…" : "Uji runner (tes sengaja FAIL)"}
          </button>
          <button
            type="button"
            aria-label="Salin semua hasil tes sebagai teks"
            onClick={() => void copyResults()}
            className="min-h-[44px] rounded-full bg-[var(--surface2)] px-4 py-2.5 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)]"
          >
            {copied ? <span className="inline-flex items-center gap-1.5"><Check size={14} strokeWidth={1.5} aria-hidden /> Tersalin</span> : "Salin hasil"}
          </button>
        </div>
        {notice ? (
          <p className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs leading-relaxed text-[var(--text)]" role="status">{notice}</p>
        ) : null}
        {diag.isPending ? <p className="mt-3 text-xs text-[var(--dim)]">Memuat hasil tes tersimpan…</p> : null}
        {diag.error ? <p className="mt-3 text-xs text-[var(--rose)]" role="alert">Hasil tes tersimpan belum bisa dimuat. Coba jalankan tes lagi.</p> : null}
      </div>

      {/* Kartu Laporan PDF kini di Dashboard dengan unduhan sungguhan
          (perintah user 2026-12-03) — info ketersediaan lama di sini
          digantikan kartu itu. */}

  </>);
}

export function DiagGraphSection({ d }: { d: ReturnType<typeof useDiagnosticsPanel> }) {
  const {  } = d;
  return (<>
      <DiagAccordion id="graph" title="Graph Engineering — Peta Pipeline">
        <div className="pt-4">
          <Suspense fallback={null}><GraphPanel /></Suspense>
        </div>
      </DiagAccordion>

  </>);
}

export function DiagGerbangSection({ d }: { d: ReturnType<typeof useDiagnosticsPanel> }) {
  const { confirmAccept, setConfirmAccept, acceptDrop, runs, syncGate, syncLog, settings, blockedRunTests, g01Missing, durWarnMs, runDurationMs, latestBlocked } = d;
  return (<>
      <DiagAccordion id="gerbang" title="Gerbang Sinkronisasi Terakhir">
      <div className="mb-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]" aria-label="Hasil tes run yang diblokir gerbang">
        {blockedRunTests ? (
          <>
            <p className="text-sm font-semibold leading-snug text-[var(--text)]">Hasil tes run diblokir — sync #{blockedRunTests.syncId}, {fmtDateTimeId(blockedRunTests.at)}</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
              Run ini diblokir gerbang sehingga snapshotnya tidak terbit; hasil tes pipeline-nya disimpan dari sync_status.json. {blockedRunTests.results.filter((r) => r.status === "PASS").length} dari {blockedRunTests.results.length} tes PASS pada run itu.
            </p>
            <ul className="mt-3 divide-y divide-[var(--border)]">
              {blockedRunTests.results.map((r, i) => (
                <li key={`blocked-${r.id}-${i}`} className={`py-2 ${r.status !== "PASS" ? "rounded-lg bg-[var(--surface2)] px-3 ring-1 ring-[var(--rose)]" : ""}`}>
                  <div className="flex items-start gap-2.5">
                    <span className={`mt-0.5 shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(r.status)}`}>{r.status}</span>
                    <div className="min-w-0">
                      <p className="text-xs leading-relaxed text-[var(--text)]"><span className="font-semibold">{r.id}</span> — {r.name}</p>
                      {r.status !== "PASS" ? (
                        <div className="mt-1 space-y-1 text-xs leading-relaxed">
                          <p className="text-[var(--text)]"><span className="font-semibold text-[var(--dim)]">Diharapkan: </span>{r.expected}</p>
                          <p className="text-[var(--text)]"><span className="font-semibold text-[var(--dim)]">Aktual: </span>{r.actual}</p>
                          {(r.checks ?? []).map((c, ci) => {
                            return (
                              <p key={`blocked-${r.id}-check-${ci}`} className="flex items-start gap-2 text-[var(--text)]">
                                <CheckMarkIcon level={c.level} ok={c.ok} />
                                <span><span className="font-medium">{c.label}:</span> diharapkan {c.expected} · aktual {c.actual}</span>
                              </p>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <p className="text-sm font-semibold leading-snug text-[var(--text)]">Run diblokir</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">Belum ada run diblokir yang tercatat sejak fitur ini aktif. Run #20 (29 Nov 06:30) diblokir sebelum fitur ini ada; rincian tesnya tidak tersimpan, hanya alasan S01 di log sinkron.</p>
          </>
        )}
      </div>

      {syncGate?.status === "lulus_dengan_peringatan" || (syncGate?.peringatan ?? []).length > 0 ? (
        <div className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-2 ring-[var(--rose)]" role="alert">
          <p className="text-sm font-semibold text-[var(--rose)]">Sinkron terakhir lulus dengan PERINGATAN (kelas PERINGATAN, D9)</p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">Snapshot baru tetap diterbitkan. Selisih dari Fakta Acuan berikut ditandai merah — periksa tes pipeline terkait:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[var(--text)]">
            {(syncGate?.peringatan ?? []).map((p, i) => <li key={`peringatan-${i}`}>{p}</li>)}
          </ul>
        </div>
      ) : null}
      {latestBlocked ? (
        <div className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-2 ring-[var(--rose)]" role="alert">
          <p className="text-sm font-semibold text-[var(--rose)]">Sinkron #{latestBlocked.id} DIBLOKIR (kelas BLOKIR, D9) — snapshot lama tetap dipakai</p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">{latestBlocked.error ?? "Gerbang integritas/keamanan gagal."} Sinkron dihentikan dengan exit code ≠ 0; tidak ada snapshot baru yang disimpan dari run itu.</p>
        </div>
      ) : null}

      {g01Missing ? (
        <div className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-2 ring-[var(--rose)]" role="alert" aria-label="Record hilang yang diblokir gerbang G01">
          <p className="text-sm font-semibold text-[var(--rose)]">Record hilang (G01)</p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text)]">
            Gerbang G01 memblokir sinkron terakhir karena record berikut ada di sinkron sukses terakhir tetapi tidak ada lagi di history.db sekarang. Snapshot lama tetap dipakai sampai kamu memutuskan: perbaiki datanya (sinkron ulang), atau terima penurunan ini sebagai keadaan yang benar.
          </p>
          {g01Missing.dates.length ? (
            <p className="mt-2 text-xs leading-relaxed text-[var(--text)]"><span className="font-semibold">Tanggal hilang ({g01Missing.dates.length}):</span> {g01Missing.dates.join(", ")}</p>
          ) : null}
          {g01Missing.activityIds.length ? (
            <p className="mt-1 text-xs leading-relaxed text-[var(--text)]"><span className="font-semibold">ID aktivitas hilang ({g01Missing.activityIds.length}):</span> {g01Missing.activityIds.join(", ")}</p>
          ) : null}
          {!confirmAccept ? (
            <button
              type="button"
              aria-label="Terima penurunan record G01 dan perbarui baseline"
              disabled={acceptDrop.isPending}
              onClick={() => setConfirmAccept(true)}
              className="mt-3 rounded-full bg-[var(--rose)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              Terima penurunan
            </button>
          ) : (
            <div className="mt-3 rounded-lg bg-[var(--surface2)] px-3 py-2.5 ring-1 ring-[var(--border)]">
              <p className="text-xs leading-relaxed text-[var(--text)]">
                <strong>Konfirmasi:</strong> baseline G01 akan diperbarui ke keadaan history.db sekarang (record di atas dianggap memang hilang) dan kejadiannya dicatat di CHANGELOG pipeline. Data yang hilang <strong>tidak</strong> dipulihkan oleh tindakan ini.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-label="Ya, terima penurunan dan perbarui baseline G01"
                  disabled={acceptDrop.isPending}
                  onClick={() => acceptDrop.mutate()}
                  className="rounded-full bg-[var(--rose)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {acceptDrop.isPending ? "Meminta…" : "Ya, terima penurunan"}
                </button>
                <button
                  type="button"
                  aria-label="Batalkan penerimaan penurunan"
                  disabled={acceptDrop.isPending}
                  onClick={() => setConfirmAccept(false)}
                  className="rounded-full bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)] ring-1 ring-[var(--border)] disabled:opacity-50"
                >
                  Batal
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}

      <h3 className="mt-4 font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">Status run</h3>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        Setiap run dari tombol Perbarui, Jalankan ulang tes pipeline, Sinkron ulang, dan penyelarasan key tercatat di sini dan selalu berakhir selesai atau gagal dengan pesan — run tanpa kabar lebih dari 10 menit ditandai gagal otomatis. Run sinkron yang digagalkan sweep diulang otomatis tepat satu kali (tercatat dua arah); durasi di atas ambang pengaturan diberi lencana WARN.
      </p>
      {runs.length ? (
        <ul className="mt-3 space-y-2">
          {runs.slice(0, 10).map((r) => {
            const rd = runDurationMs(r);
            return (
            <li key={r.id} className="rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-1 ring-[var(--border)]">
              <div className="flex flex-wrap items-center gap-2">
                {runStatusChip(r)}
                <p className="text-xs font-semibold text-[var(--text)]">{r.label}</p>
                {rd != null && rd > durWarnMs ? (
                  <span className="rounded-full bg-[var(--amber)] px-2.5 py-0.5 text-xs font-semibold text-black">WARN · durasi &gt; {settings.durationWarnMinutes} menit</span>
                ) : null}
              </div>
              <p className="mt-1 text-2xs text-[var(--dim)]">
                Mulai {fmtDateTimeId(r.startedAt)}{r.finishedAt ? ` · berakhir ${fmtDateTimeId(r.finishedAt)}` : " · masih berjalan…"}
                {rd != null ? ` · durasi ${fmtDurationMs(rd)}` : ""}
                {r.trigger ? ` · pemicu ${triggerLabel(r.trigger)}` : ""}
                {r.retryOf ? " · coba ulang otomatis dari run sebelumnya" : ""}
                {r.retriedBy ? " · diulang otomatis satu kali" : ""}
                {r.sweepFailed ? " · digagalkan sweep 10 menit" : ""}
              </p>
              {r.message ? <p className={`mt-1 text-xs leading-relaxed ${r.status === "gagal" ? "text-[var(--rose)]" : "text-[var(--text)]"}`}>{r.message}</p> : null}
            </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--dim)] ring-1 ring-[var(--border)]">Belum ada run tercatat dari Space.</p>
      )}

      <h3 className="mt-4 font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">Log sinkron</h3>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        {syncLog.length ? `${syncLog.length} sinkron terakhir dari history.db (log ditulis sync.py: waktu mulai/selesai, durasi, pemicu, endpoint, jumlah record baru/berubah/sama, dan error).` : "Belum ada log sinkron tersimpan — log ditulis sync.py pada setiap sinkron dan tiba di sini bersama payload tes pipeline."}
      </p>
      {syncLog.length ? (
        <ul className="mt-3 space-y-2">
          {syncLog.map((e) => (
            <li key={`sync-log-${e.id}`} className="rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-1 ring-[var(--border)]">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold text-black ${e.status === "sukses" ? "bg-[var(--lime)]" : e.status === "berjalan" ? "bg-[var(--amber)]" : "bg-[var(--rose)]"}`}>{e.status.toUpperCase()}</span>
                <p className="text-xs font-semibold text-[var(--text)]">Sinkron #{e.id} · {triggerLabel(e.trigger_source)}{e.gate ? ` · gerbang: ${e.gate}` : ""}</p>
                {e.duration_ms != null && e.duration_ms > durWarnMs ? (
                  <span className="rounded-full bg-[var(--amber)] px-2.5 py-0.5 text-xs font-semibold text-black">WARN · durasi &gt; {settings.durationWarnMinutes} menit</span>
                ) : null}
              </div>
              <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">
                {e.started_at ? fmtDateTimeId(e.started_at) : "—"}{e.finished_at ? ` → ${fmtDateTimeId(e.finished_at)}` : ""} · durasi {fmtDurationMs(e.duration_ms)} · record baru {e.new_records ?? "—"} · berubah {e.changed_records ?? "—"} · sama {e.same_records ?? "—"} · {(e.endpoints ?? []).length} endpoint
              </p>
              {(e.endpoints ?? []).length ? (
                <p className="mt-1 break-all text-2xs leading-relaxed text-[var(--dim)]">{(e.endpoints ?? []).join(" · ")}</p>
              ) : null}
              {e.error ? <p className="mt-1 text-xs leading-relaxed text-[var(--rose)]" role="alert">{e.error}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}
      </DiagAccordion>

  </>);
}

export function DiagAntarmukaSection({ d }: { d: ReturnType<typeof useDiagnosticsPanel> }) {
  const { spaceRun, clientErrors, clientErrors24h } = d;
  // D186-G Bagian 1(b): hitungan arsip — diturunkan dari hasil tersimpan
  // (bukan angka beku): keadaan live saat keputusan ini dicatat adalah
  // 114 PASS / 1 WARN (S04) / 0 FAIL dari 115 tes, dicatat 4 Des 11:03 WIB.
  const arsipHitung = hitungStatusHasil(spaceRun?.results ?? []);
  return (<>
      <DiagAccordion id="antarmuka" title="Antarmuka Space">
      <h3 className="mt-4 font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">Suite Uji Sumber &amp; Pipeline (bun test + deploy gate)</h3>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        {spaceRun ? `Arsip — terakhir dicatat ${fmtDateTimeId(spaceRun.ranAt)} · ${arsipHitung.pass} PASS · ${arsipHitung.warn} WARN · ${arsipHitung.fail} FAIL dari ${arsipHitung.total} tes. Ini arsip sejak WP-5/D174-G: rangkaian tes otomatis (bun test) dipindah keluar dari aplikasi dan hasilnya dibaca dari simpanan — bukan hasil baru. “Deploy gate” adalah pemeriksaan otomatis sebelum Space diterbitkan.` : "Belum ada arsip tes Space tersimpan."}
      </p>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        {spaceRun ? `Dicatat ${fmtDateTimeId(spaceRun.ranAt)} · total ${spaceRun.durationMs} ms · memeriksa database Space lewat query yang sama dengan dashboard.` : null}
      </p>
      <div className="mt-3 space-y-3">
        {(spaceRun?.results ?? []).map((r) => <TestResultCard key={`space-${r.id}`} r={r} />)}
      </div>

      <h3 className="mt-4 font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">Error klien (peramban)</h3>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        Error JavaScript dari skrip aplikasi ini dicatat otomatis (window.onerror &amp; unhandledrejection) dan disimpan 50 terakhir; error dari ekstensi peramban disaring dan tidak dicatat. {clientErrors24h.length} error dalam 24 jam terakhir — tes R06 mensyaratkan 0.
      </p>
      {clientErrors.length ? (
        <ul className="mt-3 space-y-2">
          {clientErrors.map((e, i) => (
            <li key={`client-error-${i}`} className="rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-1 ring-[var(--border)]">
              <p className="text-xs font-semibold text-[var(--rose)]">{e.message}</p>
              <p className="mt-0.5 text-2xs text-[var(--dim)]">{fmtDateTimeId(e.at)} · {e.source}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--dim)] ring-1 ring-[var(--border)]">Tidak ada error klien tercatat.</p>
      )}
      </DiagAccordion>

  </>);
}
