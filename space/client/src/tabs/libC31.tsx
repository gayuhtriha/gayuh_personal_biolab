// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 31 dari 38; perilaku identik, hanya struktur berkas.
import { api } from "../api";
import type { ApiRequest } from "../api";
import { FIELDS } from "../viewModels/libC01";
import { fmtDateFull, nf } from "../components/libC12";
import { DiagAccordion, fmtDateTimeId, fmtDurationMs } from "../components/libC26";
import { useDiagnosticsPanel } from "../components/libC28";
import { DiagAntarmukaSection, DiagGerbangSection, DiagGraphSection, DiagHeaderSection, DiagLiveProbeSection } from "./libC29";
import { DiagPipelineSection } from "./libC30";

export function DiagKeamananSection({ d }: { d: ReturnType<typeof useDiagnosticsPanel> }) {
  const { setNotice, resyncDays, setResyncDays, keyDate, setKeyDate, greenH, setGreenH, yellowH, setYellowH, durWarn, setDurWarn, resync, saveKeyDate, saveSettings, keyInfo, saveRecords, settings, settingsRequest, lifeEventRequests, pendingJurnal, healthRecordRequests, pendingMedis, failedAfterRetry, keyWarn } = d;
  return (<>
      <DiagAccordion id="keamanan" title="Keamanan Sandbox & Kontrak Skema">
      <h3 className="mt-4 font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">Pengaturan kesegaran &amp; durasi</h3>
      <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
        <p className="text-xs leading-relaxed text-[var(--dim)]">
          Ambang warna badge &quot;Sinkron terakhir&quot; di header dan ambang peringatan durasi kini <strong className="text-[var(--text)]">dikelola di halaman Pengaturan lewat config terpusat</strong> (satu-satunya sumber kebenaran, Step 0.6a) — nilai aktif di bawah ini dibaca dari config.kesegaran bila config tersimpan. Formulir ini mencatat <strong className="text-[var(--text)]">permintaan perubahan</strong> yang menunggu: agen menerapkannya lewat config terpusat pada refresh berikutnya, lalu snapshot baru menerbitkan ambang barunya. Badge: hijau ≤ ambang hijau, kuning sampai ambang kuning, merah di atasnya. Entri log sinkron &amp; run yang durasinya melewati ambang durasi diberi lencana WARN.
        </p>
        {settingsRequest ? (
          <p className="mt-2 text-xs leading-relaxed text-[var(--text)]" role="status">
            Permintaan pengaturan terakhir: <strong>{settingsRequest.kind === "reset" ? "Kembalikan default" : "Perubahan nilai"}</strong> · status{" "}
            <strong>{settingsRequest.status === "menunggu" ? "menunggu dieksekusi agen" : settingsRequest.status}</strong>
            {settingsRequest.message ? ` · ${settingsRequest.message}` : ""}
          </p>
        ) : null}
        {lifeEventRequests.length > 0 ? (
          <div className="mt-2 text-xs leading-relaxed text-[var(--text)]" role="status" aria-label="Permintaan Jurnal yang tercatat">
            <p>
              Permintaan Jurnal (Step 0.9): <strong>{pendingJurnal.length} menunggu</strong> dari {lifeEventRequests.length} tercatat — dieksekusi agen lewat CLI life_events.py pada sinkron berikutnya.
            </p>
            {pendingJurnal.length > 0 ? (
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {pendingJurnal.map((r) => (
                  <li key={r.id}>
                    {r.kind === "hapus" ? `Hapus event #${r.eventId ?? "—"}` : `${r.label ?? r.tipe ?? "Catatan"} · ${r.tanggal ?? "—"}${r.nilaiAngka != null ? ` · nilai ${r.nilaiAngka}` : ""}${r.kecualikanBaseline ? " · dikecualikan dari baseline" : ""}`}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        {healthRecordRequests.length > 0 ? (
          <div className="mt-2 text-xs leading-relaxed text-[var(--text)]" role="status" aria-label="Permintaan rekam medis yang tercatat">
            <p>
              Permintaan Rekam Medis (Step 0.10): <strong>{pendingMedis.length} menunggu</strong> dari {healthRecordRequests.length} tercatat — dieksekusi agen lewat CLI health_records.py pada sinkron berikutnya.
            </p>
            {pendingMedis.length > 0 ? (
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {pendingMedis.map((r) => (
                  <li key={r.id}>
                    {r.type === "hapus" ? `Hapus rekaman #${r.recordId ?? "—"}` : `Tambah ${r.records.length} baris: ${r.records.map((x) => x.parameter).join(", ")}`}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-xs font-medium text-[var(--text)]">
            Hijau ≤ (jam)
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={72}
              aria-label="Ambang hijau badge kesegaran dalam jam"
              value={greenH || String(settings.greenHours)}
              onChange={(e) => setGreenH(e.target.value)}
              className="mt-1 block w-24 rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
            />
          </label>
          <label className="text-xs font-medium text-[var(--text)]">
            Kuning ≤ (jam)
            <input
              type="number"
              inputMode="numeric"
              min={2}
              max={336}
              aria-label="Ambang kuning badge kesegaran dalam jam"
              value={yellowH || String(settings.yellowHours)}
              onChange={(e) => setYellowH(e.target.value)}
              className="mt-1 block w-24 rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
            />
          </label>
          <label className="text-xs font-medium text-[var(--text)]">
            WARN durasi &gt; (menit)
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={120}
              aria-label="Ambang peringatan durasi sinkron dalam menit"
              value={durWarn || String(settings.durationWarnMinutes)}
              onChange={(e) => setDurWarn(e.target.value)}
              className="mt-1 block w-24 rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
            />
          </label>
          <button
            type="button"
            aria-label="Simpan pengaturan kesegaran dan durasi"
            disabled={saveSettings.isPending}
            onClick={() => {
              const g = Math.round(Number(greenH || settings.greenHours));
              const y = Math.round(Number(yellowH || settings.yellowHours));
              const d = Math.round(Number(durWarn || settings.durationWarnMinutes));
              if (!Number.isFinite(g) || !Number.isFinite(y) || !Number.isFinite(d)) {
                setNotice("Pengaturan tidak valid: isi ketiga ambang dengan angka.");
                return;
              }
              if (y <= g) {
                setNotice("Pengaturan tidak valid: ambang kuning harus lebih besar dari ambang hijau.");
                return;
              }
              saveSettings.mutate({ greenHours: g, yellowHours: y, durationWarnMinutes: d });
            }}
            className="rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[#0f172a] disabled:opacity-50"
          >
            {saveSettings.isPending ? "Menyimpan…" : "Simpan ambang kesegaran"}
          </button>
        </div>
        {failedAfterRetry ? (
          <p className="mt-3 text-xs font-semibold text-[var(--rose)]" role="alert">
            Coba ulang otomatis terakhir juga gagal ({fmtDateTimeId(failedAfterRetry.at)}) — badge kesegaran merah sampai ada refresh yang berhasil.
          </p>
        ) : null}
      </div>

      <h3 className="mt-4 font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">Kunci API &amp; sinkron ulang</h3>
      <div className={`mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 ring-1 ${keyWarn ? "ring-2 ring-[var(--amber)]" : "ring-[var(--border)]"}`}>
        <p className="text-sm font-semibold text-[var(--text)]">
          Key Garmin kedaluwarsa: {keyInfo.expiryDate ? fmtDateFull(keyInfo.expiryDate) : "belum diatur"}
          {keyInfo.daysRemaining != null ? <span className={keyWarn ? "text-[var(--amber)]" : "text-[var(--dim)]"}> · sisa {nf.format(keyInfo.daysRemaining)} hari</span> : null}
        </p>
        {keyWarn ? (
          <p className="mt-1 text-xs font-semibold text-[var(--amber)]" role="alert">
            {keyInfo.daysRemaining != null && keyInfo.daysRemaining < 0
              ? "Key SUDAH kedaluwarsa — sinkron akan gagal dengan HTTP 401. Perbarui sesi OAuth2 Garmin lewat skrip /api/sambung agar disimpan terenkripsi di Cloudflare VAULT_R2."
              : "Key kedaluwarsa dalam ≤ 14 hari — segera perbarui sesi OAuth2 Garmin lewat skrip /api/sambung sebelum sesi kedaluwarsa."}
          </p>
        ) : null}
        <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
          Sesi OAuth2 tersimpan terenkripsi AES-256 di Cloudflare VAULT_R2 (tidak pernah tampil di UI/log/data mentah). Token akses 24 jam diminta baru di setiap sinkron; error 401/403/429/5xx ditangani pipeline dengan pesan Bahasa Indonesia dan retry terbatas.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-xs font-medium text-[var(--text)]">
            Tanggal kedaluwarsa key
            <input
              {...FIELDS.setKeyExpiryDate.date}
              type="date"
              aria-label="Tanggal kedaluwarsa key Garmin"
              value={keyDate || keyInfo.expiryDate || ""}
              onChange={(e) => setKeyDate(e.target.value)}
              className="mt-1 block rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
            />
          </label>
          <button
            type="button"
            aria-label="Simpan tanggal kedaluwarsa key dan selaraskan ke pipeline"
            disabled={saveKeyDate.isPending || !(keyDate || keyInfo.expiryDate)}
            onClick={() => {
              const d = keyDate || keyInfo.expiryDate;
              if (d) saveKeyDate.mutate(d);
            }}
            className="rounded-full bg-[var(--surface2)] px-4 py-2.5 text-sm font-semibold text-[var(--accent)] ring-1 ring-[var(--border)] disabled:opacity-50"
          >
            {saveKeyDate.isPending ? "Menyimpan…" : "Simpan tanggal"}
          </button>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-[var(--border)] pt-3">
          <label className="text-xs font-medium text-[var(--text)]">
            Sinkron ulang N hari terakhir
            <input
              {...FIELDS.resyncRecentDays.days}
              type="number"
              inputMode="numeric"
              aria-label="Jumlah hari untuk sinkron ulang"
              value={resyncDays}
              onChange={(e) => setResyncDays(e.target.value)}
              className="mt-1 block w-24 rounded-lg bg-[var(--surface2)] px-3 py-2 text-sm text-[var(--text)] ring-1 ring-[var(--border)]"
            />
          </label>
          <button
            type="button"
            aria-label="Sinkron ulang N hari terakhir untuk menangkap data yang diperbarui Garmin belakangan"
            disabled={resync.isPending}
            onClick={() => {
              const n = Math.min(31, Math.max(1, Math.round(Number(resyncDays) || 3)));
              setResyncDays(String(n));
              resync.mutate(n);
            }}
            className="rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[#0f172a] disabled:opacity-50"
          >
            {resync.isPending ? "Meminta…" : "Sinkron ulang"}
          </button>
          <p className="text-2xs leading-relaxed text-[var(--dim)]">Menangkap data yang diperbarui Garmin belakangan (mis. tidur atau variasi detak jantung yang dikoreksi). Data yang sama tidak akan tersimpan ganda; versi lama tetap tersimpan sebagai riwayat.</p>
        </div>
      </div>

      <h3 className="mt-4 font-display text-lg font-semibold uppercase tracking-wide text-[var(--text)]">Penyimpanan snapshot</h3>
      <p className="mt-0.5 text-xs text-[var(--dim)]">
        Jalur simpan aman (Step 0.4b): agen hanya mengirim referensi kecil (nomor sync, hash SHA-256, ukuran byte) dari sync_status.json — Space membaca sendiri berkas snapshot.json dan menyimpan HANYA bila hash yang dihitung ulang di sisi Space cocok persis dengan hash pipeline. Isi payload tidak lagi melewati output model. Setiap percobaan tercatat di sini (20 terakhir); simpanan yang ditolak tidak mengubah snapshot lama sama sekali.
      </p>
      {saveRecords.length ? (
        <ul className="mt-3 space-y-2">
          {saveRecords.map((s, i) => (
            <li key={`save-record-${i}`} className="rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 ring-1 ring-[var(--border)]">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold text-black ${s.rejected ? "bg-[var(--rose)]" : "bg-[var(--lime)]"}`}>{s.rejected ? "DITOLAK" : "TERVERIFIKASI"}</span>
                <p className="text-xs font-semibold text-[var(--text)]">Sync {s.syncId ?? "—"} · {(s.payloadBytes / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} KB · durasi simpan {fmtDurationMs(s.saveDurationMs)}</p>
              </div>
              <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">
                {fmtDateTimeId(s.at)} · {s.payloadBytes.toLocaleString("id-ID")} byte
                {s.expectedSha256 ? ` · hash pipeline ${s.expectedSha256.slice(0, 16)}…` : ""}
                {s.receivedSha256 ? ` · hash diterima ${s.receivedSha256.slice(0, 16)}…` : ""}
              </p>
              {s.prunedRows ? (
                <p className="mt-1 text-2xs leading-relaxed text-[var(--dim)]">
                  Baris basi terpangkas (di luar jendela snapshot): harian {s.prunedRows.daily_health} · aktivitas {s.prunedRows.activities} · detail aktivitas {s.prunedRows.activity_details}
                </p>
              ) : null}
              {s.rejected && s.reason ? <p className="mt-1 text-xs leading-relaxed text-[var(--rose)]" role="alert">Alasan penolakan: {s.reason} — snapshot lama tetap dipakai.</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--dim)] ring-1 ring-[var(--border)]">Belum ada catatan simpan sejak jalur baru aktif — catatan pertama muncul pada refresh berikutnya.</p>
      )}
      </DiagAccordion>
  </>);
}

export function DiagnosticsPanel() {
  const d = useDiagnosticsPanel();
  return (
    <section aria-label="Diagnostik dan tes regresi" className="mt-4">
      <DiagLiveProbeSection d={d} />
      <DiagHeaderSection d={d} />
      <DiagGraphSection d={d} />
      <DiagGerbangSection d={d} />
      <DiagAntarmukaSection d={d} />
      <DiagPipelineSection d={d} />
      <DiagKeamananSection d={d} />
    </section>
  );
}

// ---------- Step 0.6a: halaman Pengaturan (config terpusat) ----------
// Nilai yang tampil adalah blok config dari snapshot terakhir (diterbitkan
// pipeline dari config.json — satu-satunya sumber kebenaran, D5 v2/D26).
// D187-G Bagian 2 (E-35): tombol Simpan TIDAK menulis config langsung —
// ia menerapkan perubahan SECARA SINKRON lewat jembatan privileged ke
// config_store.py (gerbang expected_version terhadap config.json AKTUAL)
// dan hanya menampilkan "Tersimpan" beserta versi baru bila komit sukses;
// konflik/gagal menampilkan banner + tombol muat ulang versi terbaru.
export type SaveSettingsPayload = ApiRequest<typeof api, "saveSettings">;

export type SettingsChangesInput = SaveSettingsPayload["changes"];

export function parseIdNumber(raw: string): number | null {
  const t = raw.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function fmtIdNumber(v: number | null | undefined): string {
  if (v == null) return "";
  return v.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}
