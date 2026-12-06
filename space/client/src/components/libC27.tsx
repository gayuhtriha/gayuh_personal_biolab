// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 27 dari 38; perilaku identik, hanya struktur berkas.
import { useState } from "react";
import { GRAPH_DATA, MULTIAGEN_DATA } from "../graphData";
import { RESEARCH_DATA, ROADMAP_DATA } from "../researchRoadmapData";
import { GRAPH_NODE_BY_ID, GRAPH_ROLE_CLASS, GRAPH_STAGES } from "./libC26";

export function GraphPanel() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = selectedId ? GRAPH_NODE_BY_ID.get(selectedId) ?? null : null;
  const edgeGroups = new Map<string, typeof GRAPH_DATA.edges>();
  for (const e of GRAPH_DATA.edges) {
    const arr = edgeGroups.get(e.jenis) ?? [];
    arr.push(e);
    edgeGroups.set(e.jenis, arr);
  }
  const edgeLabel = (e: (typeof GRAPH_DATA.edges)[number]) => `${Array.isArray(e.dari) ? e.dari.join(" + ") : e.dari} → ${e.ke}`;
  return (
    <div aria-label="Graph Engineering pipeline salinan ini">
      <div className="flex flex-wrap items-center gap-2" role="status" aria-label="Ringkasan graph pipeline">
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">Graph v{GRAPH_DATA.versi} · {GRAPH_DATA.tanggal}</span>
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{GRAPH_DATA.nodes.length} node</span>
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{GRAPH_DATA.edges.length} edge</span>
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{GRAPH_DATA.anchors.length} anchor beku</span>
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{GRAPH_DATA.tanpaEdge.length} keputusan tanpa-edge</span>
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{MULTIAGEN_DATA.agen.length} agen multi-agen</span>
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{RESEARCH_DATA.papers.length} paper terverifikasi</span>
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{ROADMAP_DATA.fitur.length} fitur roadmap</span>
        <span className="rounded-full bg-[var(--amber)] px-3 py-1 text-xs font-semibold text-black">Cron salinan: belum aktif — sinkron manual</span>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">{GRAPH_DATA.tujuan}</p>
      <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">{GRAPH_DATA.mode}</p>
      <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">{GRAPH_DATA.riwayatVersi}</p>
      <p className="mt-2 rounded-lg bg-[var(--surface2)] px-3 py-2 text-xs leading-relaxed text-[var(--text)] ring-1 ring-[var(--border)]" role="status">
        Sistem multi-agen SELESAI dibangun tim agen di garmin_base_graph (2026-12-02): {MULTIAGEN_DATA.agen.length} agen terdaftar di {MULTIAGEN_DATA.registriAgen} dengan dokumen per agen di folder agents/, sistem lengkapnya di {MULTIAGEN_DATA.dokumenSistem}, dan graph naik ke v{GRAPH_DATA.versi} — node, edge, dan 10 anchor tidak berubah dari v1.0. {MULTIAGEN_DATA.batasJujur}
      </p>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Alur Run Sinkron</h3>
      <ol className="mt-2 space-y-3">
        {GRAPH_STAGES.map((stage, si) => (
          <li key={stage.title} className="rounded-lg bg-[var(--surface2)] px-3 py-3 ring-1 ring-[var(--border)]">
            <p className="text-xs font-semibold text-[var(--text)]"><span className="text-[var(--accent)]">{si + 1}.</span> {stage.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{stage.note}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {stage.nodeIds.map((id) => {
                const n = GRAPH_NODE_BY_ID.get(id);
                if (!n) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={`Lihat detail node graph ${id}`}
                    aria-pressed={selectedId === id}
                    onClick={() => setSelectedId(selectedId === id ? null : id)}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2.5 py-1 text-2xs font-semibold ring-1 ${selectedId === id ? "bg-[var(--accent)] text-[#0f172a] ring-[var(--accent)]" : "bg-[var(--surface)] text-[var(--text)] ring-[var(--border)]"}`}
                  >
                    <span className={`rounded-full px-1.5 py-0.5 text-micro font-semibold ${GRAPH_ROLE_CLASS[n.peran] ?? "bg-[var(--dim)] text-black"}`}>{n.peran}</span>
                    {id}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ol>

      {selected ? (
        <div className="mt-3 rounded-lg bg-[var(--surface)] px-4 py-3 ring-2 ring-[var(--accent)]" aria-label={`Detail node graph ${selected.id}`}>
          <p className="text-sm font-semibold text-[var(--text)]">{selected.id} <span className={`ml-1 rounded-full px-2 py-0.5 text-micro font-semibold ${GRAPH_ROLE_CLASS[selected.peran] ?? "bg-[var(--dim)] text-black"}`}>{selected.peran}{selected.peran_tambahan ? ` + ${selected.peran_tambahan.join(" + ")}` : ""}</span></p>
          <p className="mt-1 text-xs text-[var(--dim)]">{selected.jenis}</p>
          <dl className="mt-2 space-y-1.5 text-xs leading-relaxed">
            <div><dt className="font-semibold text-[var(--dim)]">Tugas</dt><dd className="text-[var(--text)]">{selected.tugas}</dd></div>
            {selected.input ? <div><dt className="font-semibold text-[var(--dim)]">Input</dt><dd className="text-[var(--text)]">{selected.input}</dd></div> : null}
            {selected.output ? <div><dt className="font-semibold text-[var(--dim)]">Output</dt><dd className="text-[var(--text)]">{selected.output}</dd></div> : null}
            {selected.wilayah_kerja ? <div><dt className="font-semibold text-[var(--dim)]">Wilayah kerja</dt><dd className="text-[var(--text)]">{selected.wilayah_kerja}</dd></div> : null}
            {selected.catatan ? <div><dt className="font-semibold text-[var(--dim)]">Catatan</dt><dd className="text-[var(--text)]">{selected.catatan}</dd></div> : null}
          </dl>
        </div>
      ) : (
        <p className="mt-3 text-xs text-[var(--dim)]">Ketuk chip node untuk melihat tugas, input, output, dan wilayah kerjanya.</p>
      )}

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Direktori Node Graph per Peran</h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Setiap node graph adalah aktor sistem dengan peran, jenis, dan tugas yang tetap — diambil persis dari graph.yaml. Pemilik agennya ada di bagian Sistem Multi-Agen di bawah. Ketuk nama node untuk detail penuhnya di alur run di atas.</p>
      <div className="mt-2 space-y-3">
        {[...new Set(GRAPH_DATA.nodes.map((n) => n.peran))].map((peran) => (
          <div key={peran}>
            <p className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
              <span className={`rounded-full px-2 py-0.5 text-micro font-semibold ${GRAPH_ROLE_CLASS[peran] ?? "bg-[var(--dim)] text-black"}`}>{peran}</span>
              <span className="text-[var(--dim)]">{GRAPH_DATA.nodes.filter((n) => n.peran === peran).length} agen</span>
            </p>
            <ul className="mt-1.5 divide-y divide-[var(--border)]">
              {GRAPH_DATA.nodes.filter((n) => n.peran === peran).map((n) => (
                <li key={n.id} className="py-2">
                  <button
                    type="button"
                    aria-label={`Lihat detail agen graph ${n.id}`}
                    onClick={() => setSelectedId(selectedId === n.id ? null : n.id)}
                    className="min-h-[44px] text-left text-xs font-semibold text-[var(--accent)]"
                  >
                    {n.id}
                  </button>
                  <span className="text-xs text-[var(--dim)]"> — {n.jenis}</span>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{n.tugas}</p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Sistem Multi-Agen — {MULTIAGEN_DATA.agen.length} Agen (Graph v{MULTIAGEN_DATA.versiLayer})</h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{MULTIAGEN_DATA.cakupanNode} Daftar ini diambil dari {MULTIAGEN_DATA.registriAgen} dan {MULTIAGEN_DATA.dokumenSistem} di garmin_base_graph — setiap agen punya dokumen lengkap: peran graph, mandat, wilayah & isolasi, rules keras, protokol komunikasi, dan batas wewenang. Ketuk chip node untuk melihat detail node itu di alur run.</p>
      <ul className="mt-2 space-y-3">
        {MULTIAGEN_DATA.agen.map((a) => (
          <li key={a.id} className="rounded-lg bg-[var(--surface2)] px-3 py-3 ring-1 ring-[var(--border)]">
            <p className="text-xs font-semibold text-[var(--text)]">{a.nama} <span className="ml-1 rounded-full bg-[var(--accent)] px-2 py-0.5 text-micro font-semibold text-[#0f172a]">{a.peranGraph}</span></p>
            <p className="mt-1 text-xs text-[var(--dim)]">{a.jenis}</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]"><span className="font-semibold">Wilayah kerja:</span> <span className="text-[var(--text)]">{a.wilayahKerja}</span></p>
            {a.catatan ? <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{a.catatan}</p> : null}
            {a.nodeGraph.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {a.nodeGraph.map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-label={`Lihat detail node graph ${id} milik agen ${a.nama}`}
                    aria-pressed={selectedId === id}
                    onClick={() => setSelectedId(selectedId === id ? null : id)}
                    className={`inline-flex min-h-[44px] items-center rounded-full px-2.5 py-1 text-2xs font-semibold ring-1 ${selectedId === id ? "bg-[var(--accent)] text-[#0f172a] ring-[var(--accent)]" : "bg-[var(--surface)] text-[var(--text)] ring-[var(--border)]"}`}
                  >
                    {id}
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-2xs font-semibold text-[var(--dim)]">Tanpa node produksi — sengaja, di luar pipeline</p>
            )}
          </li>
        ))}
      </ul>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Protokol Komunikasi Antar Agen</h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Amplop pesan: <span className="font-semibold text-[var(--text)]">{MULTIAGEN_DATA.comms.amplop}</span>. Maks {MULTIAGEN_DATA.comms.maksHop} hop; matriks routing 9x9 dan aturan lengkapnya di {MULTIAGEN_DATA.dokumenSistem}.</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {MULTIAGEN_DATA.comms.jenisPesan.map((j) => (
          <span key={j} className="rounded-full bg-[var(--surface2)] px-2.5 py-1 text-2xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{j}</span>
        ))}
      </div>
      <ul className="mt-2 list-disc space-y-1.5 pl-5">
        {MULTIAGEN_DATA.comms.aturan.map((t, i) => (
          <li key={i} className="text-xs leading-relaxed text-[var(--dim)]">{t}</li>
        ))}
      </ul>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Tiga Pipeline sebagai Graph</h3>
      <ol className="mt-2 space-y-2">
        {MULTIAGEN_DATA.pipelines.map((p, i) => (
          <li key={p.nama} className="rounded-lg bg-[var(--surface2)] px-3 py-2.5 ring-1 ring-[var(--border)]">
            <p className="text-xs font-semibold text-[var(--text)]"><span className="text-[var(--accent)]">{i + 1}.</span> {p.nama}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{p.alur}</p>
          </li>
        ))}
      </ol>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Riset Paper — {RESEARCH_DATA.papers.length} Terverifikasi</h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{RESEARCH_DATA.ringkasan}</p>
      <div className="mt-2 flex flex-wrap gap-2" role="status" aria-label="Ringkasan kelayakan paper">
        <span className="rounded-full bg-[var(--lime)] px-3 py-1 text-xs font-semibold text-black">{RESEARCH_DATA.bisaSekarang} BISA SEKARANG</span>
        <span className="rounded-full bg-[var(--sky)] px-3 py-1 text-xs font-semibold text-black">{RESEARCH_DATA.butuhDataBaru} BUTUH DATA BARU</span>
        <span className="rounded-full bg-[var(--rose)] px-3 py-1 text-xs font-semibold text-black">{RESEARCH_DATA.tidakBisaJujur} TIDAK BISA JUJUR</span>
        <span className="rounded-full bg-[var(--surface2)] px-3 py-1 text-xs font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{RESEARCH_DATA.tidakTerverifikasi} sitasi tidak terverifikasi — dilarang jadi dasar fitur</span>
      </div>
      <div className="mt-3 space-y-3">
        {[...new Set(RESEARCH_DATA.papers.map((p) => p.topik))].map((topik) => (
          <div key={topik}>
            <p className="text-xs font-semibold text-[var(--accent)]">Topik {topik}</p>
            <ul className="mt-1 divide-y divide-[var(--border)]">
              {RESEARCH_DATA.papers.filter((p) => p.topik === topik).map((p) => (
                <li key={p.id} className="py-2">
                  <p className="text-xs leading-relaxed text-[var(--text)]"><span className="mr-1.5 rounded bg-[var(--surface2)] px-1.5 py-0.5 text-micro font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{p.id}</span><span className="font-semibold">{p.judul}</span> <span className="text-[var(--dim)]">— {p.penulisTahun}</span></p>
                  <p className="mt-0.5 text-xs leading-relaxed"><span className={`font-semibold ${p.kelayakan.startsWith("BISA") ? "text-[var(--lime)]" : p.kelayakan.startsWith("BUTUH") ? "text-[var(--sky)]" : "text-[var(--rose)]"}`}>{p.kelayakan}</span></p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-[var(--dim)]">Dokumen lengkap: {RESEARCH_DATA.dokumen} — termasuk daftar {RESEARCH_DATA.tidakTerverifikasi} sitasi yang tidak terverifikasi di sumber primer dan tidak boleh dipakai sebagai dasar fitur, angka, atau klaim apa pun.</p>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Roadmap Fitur — {ROADMAP_DATA.fitur.length} Fitur dari Riset</h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Semua cara hitung deterministik oleh kode, angka dari field nyata; setiap fitur menyebut paper dasarnya, agen pemilik, dan verifiernya. Belum ada fitur roadmap yang dibangun — ini rencana berdasar paper, bukan implementasi. Dokumen lengkap: {ROADMAP_DATA.dokumen}.</p>
      <div className="mt-3 space-y-4">
        {(["SIAP DIBANGUN", "PERLU KEPUTUSAN USER", "PERLU DATA TAMBAHAN", "DITOLAK-JUJUR"] as const).map((status) => (
          <div key={status}>
            <p className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold text-black ${status === "SIAP DIBANGUN" ? "bg-[var(--lime)]" : status === "PERLU KEPUTUSAN USER" ? "bg-[var(--amber)]" : status === "PERLU DATA TAMBAHAN" ? "bg-[var(--sky)]" : "bg-[var(--rose)]"}`}>{status}</span>
              <span className="text-[var(--dim)]">{ROADMAP_DATA.fitur.filter((f) => f.status === status).length} fitur</span>
            </p>
            <ul className="mt-1.5 divide-y divide-[var(--border)]">
              {ROADMAP_DATA.fitur.filter((f) => f.status === status).map((f) => (
                <li key={f.id} className="py-2.5">
                  <p className="text-xs leading-relaxed text-[var(--text)]"><span className="mr-1.5 rounded bg-[var(--surface2)] px-1.5 py-0.5 text-micro font-semibold text-[var(--text)] ring-1 ring-[var(--border)]">{f.id}</span><span className="font-semibold">{f.nama}</span>{f.effort ? <span className="text-[var(--dim)]"> · effort {f.effort}</span> : null}<span className="text-[var(--dim)]"> · dasar: {f.paper}</span></p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{f.ringkasan}</p>
                  {f.pemilik ? <p className="mt-1 text-xs text-[var(--dim)]"><span className="font-semibold">Pemilik:</span> {f.pemilik}{f.verifier ? <> · <span className="font-semibold">Verifier:</span> {f.verifier}</> : null}</p> : null}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs font-semibold text-[var(--text)]">Urutan eksekusi yang disarankan (bila disetujui)</p>
      <ol className="mt-1 list-decimal space-y-1 pl-5">
        {ROADMAP_DATA.urutanEksekusi.map((t, i) => (
          <li key={i} className="text-xs leading-relaxed text-[var(--dim)]">{t}</li>
        ))}
      </ol>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Perlu Keputusan User</h3>
      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">Keputusan berikut hanya bisa diambil Human Gate (user) — agen tidak boleh memutuskannya sendiri. Sampaikan pilihanmu lewat chat; tidak ada tombol persetujuan di panel ini.</p>
      <ol className="mt-2 list-decimal space-y-2 pl-5">
        {ROADMAP_DATA.perluKeputusan.map((t, i) => (
          <li key={i} className="text-xs leading-relaxed text-[var(--text)]">{t}</li>
        ))}
      </ol>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Anchor Beku — Tidak Boleh Diubah Agen</h3>
      <ul className="mt-2 divide-y divide-[var(--border)]">
        {GRAPH_DATA.anchors.map((a) => (
          <li key={a.id} className="py-2.5">
            <p className="text-xs leading-relaxed text-[var(--text)]"><span className="mr-1.5 rounded bg-[var(--amber)] px-1.5 py-0.5 text-xs font-semibold text-black">{a.id}</span><span className="font-semibold">{a.nama}</span></p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">{a.isi}</p>
          </li>
        ))}
      </ul>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Edge — {GRAPH_DATA.edges.length} Aliran Terverifikasi</h3>
      <div className="mt-2 space-y-3">
        {[...edgeGroups.entries()].map(([jenis, edges]) => (
          <div key={jenis}>
            <p className="text-xs font-semibold text-[var(--accent)]">{jenis} · {edges.length}</p>
            <ul className="mt-1 space-y-1">
              {edges.map((e, i) => (
                <li key={`${jenis}-${i}`} className="text-xs leading-relaxed text-[var(--text)]">
                  <span className="font-semibold">{edgeLabel(e)}</span>
                  <span className="text-[var(--dim)]"> — {e.mengangkut}{e.maks_putaran != null ? ` (maks ${e.maks_putaran} putaran)` : ""}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Keputusan Tanpa-Edge</h3>
      <ul className="mt-2 list-disc space-y-1.5 pl-5">
        {GRAPH_DATA.tanpaEdge.map((t, i) => (
          <li key={i} className="text-xs leading-relaxed text-[var(--dim)]">{t}</li>
        ))}
      </ul>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Temuan Kesesuaian Graph</h3>
      <ul className="mt-2 list-disc space-y-1.5 pl-5">
        {GRAPH_DATA.temuan.map((t, i) => (
          <li key={i} className="text-xs leading-relaxed text-[var(--dim)]">{t}</li>
        ))}
      </ul>

      <h3 className="mt-5 font-display text-sm font-semibold uppercase tracking-wide text-[var(--text)]">Asal Salinan</h3>
      <dl className="mt-2 space-y-1.5 text-xs leading-relaxed">
        <div><dt className="font-semibold text-[var(--dim)]">Space asal</dt><dd className="text-[var(--text)]">{GRAPH_DATA.sumberSalinan.space_asal}</dd></div>
        <div><dt className="font-semibold text-[var(--dim)]">Pipeline asal</dt><dd className="text-[var(--text)]">{GRAPH_DATA.sumberSalinan.pipeline_asal}</dd></div>
        <div><dt className="font-semibold text-[var(--dim)]">Cadangan</dt><dd className="break-all text-[var(--text)]">{GRAPH_DATA.sumberSalinan.cadangan}</dd></div>
        <div><dt className="font-semibold text-[var(--dim)]">Bundel ZIP</dt><dd className="break-all text-[var(--text)]">{GRAPH_DATA.sumberSalinan.bundel_zip}</dd></div>
        <div><dt className="font-semibold text-[var(--dim)]">Sumber kebenaran graph</dt><dd className="text-[var(--text)]">garmin_base_graph/graph/graph.yaml (v1.1) — laporan: garmin_base_graph/docs/LAPORAN_GRAPH_ENGINEERING.md & LAPORAN_MULTIAGEN_DAN_RISET.md; sistem multi-agen: garmin_base_graph/docs/SISTEM_MULTIAGEN.md + agents.json; riset: garmin_base_graph/docs/research/PAPER_RESEARCH_2026.md; roadmap: garmin_base_graph/docs/FEATURE_ROADMAP.md</dd></div>
      </dl>
    </div>
  );
}
