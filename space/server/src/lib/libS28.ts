// Berkas domain baru (D183-G Bagian 1d): kontrak hasil kesegaran
// laporan PDF + pengurai keluarannya. Eksekusi host (menjalankan
// laporan_kesegaran.py) hidup di server/src/privileged.ts — berkas
// ini MURNI (tanpa API host / global process) karena ia terjangkau
// action lewat barrel lib; tes ag68 mengimpor pengurainya langsung.
//
// Kontrak skrip pipeline laporan_kesegaran.py (TETAP, jangan diubah):
// dipanggil TANPA argumen, mencetak SATU baris JSON
// {"ok","diperbarui","sync_id","data_sampai","alasan"} dan exit 0 untuk
// semua keadaan bisnis. Regenerasi 3 PDF bisa makan waktu jauh di atas
// batas 4 detik execPipelineTool — karena itu jalur ini punya timeout
// sendiri 180 detik dan kontrak privileged KHUSUS (bukan anggota union
// execPipelineTool). Semua kegagalan (timeout, exit bukan 0,
// JSON tidak sah) dikembalikan sebagai ok=false + alasan: pemanggil
// (loadLaporanPdfUnduhan) memperlakukannya gagal-lunak dan tetap
// menyajikan berkas penunjuk apa adanya.

export interface HasilKesegaranLaporan {
  ok: boolean;
  diperbarui: boolean;
  sync_id: number | null;
  data_sampai: string | null;
  alasan: string | null;
}

// Mengurai keluaran laporan_kesegaran.py: tepat satu baris JSON di
// stdout (baris terakhir non-kosong dipakai, jaga-jaga ada derau).
// Keluaran yang tidak sah -> null (pemanggil gagal-lunak).
export function uraiHasilKesegaran(stdout: string): HasilKesegaranLaporan | null {
  const baris = stdout.trim().split("\n").filter((b) => b.trim().length > 0).pop() ?? "";
  if (!baris) return null;
  try {
    const j = JSON.parse(baris) as Record<string, unknown>;
    if (typeof j.ok !== "boolean" || typeof j.diperbarui !== "boolean") return null;
    return {
      ok: j.ok,
      diperbarui: j.diperbarui,
      sync_id: typeof j.sync_id === "number" && Number.isFinite(j.sync_id) ? j.sync_id : null,
      data_sampai: typeof j.data_sampai === "string" && /^\d{4}-\d{2}-\d{2}$/.test(j.data_sampai) ? j.data_sampai : null,
      alasan: typeof j.alasan === "string" ? j.alasan : null,
    };
  } catch {
    return null;
  }
}
