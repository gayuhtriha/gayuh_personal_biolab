// Berkas hasil penguraian monolit (WP-5, D174-G) — potongan 26 dari 27; perilaku identik, hanya struktur berkas.
import { z } from "@hatch/space-sdk";






import type { DiagnosticsPayload } from "./libS20";
import { CEK_BULAN_ID, CEK_BULAN_SINGKAT, CEK_KATA_REKOR, CEK_LEKSIKON, CEK_MAKS_ANGKA, CEK_MAKS_KARAKTER, CEK_POLA_ANGKA, CEK_POLA_BULAN, CEK_POLA_ISO, CEK_POLA_PISAH_KALIMAT, CEK_POLA_PISAH_KLAUSA, CEK_POLA_TANGGAL, CEK_TEKS_ARAH_MELENCENG, CEK_TEKS_SITASI_DITAHAN, CEK_VERSI_PEMERIKSA, bangunIndeksCek, cekDesimalDitampilkan, cekFmtId, cekIsoDari, cekIsoDariDate, cekKunci, cekNum, cekParseAngkaId, cekPasangArahPola, cekPeriksaArahKalimat, cekPeriksaSitasiKalimat, cekRec, cekTanggalDariAsof } from "./libS25";
import type { CekIndeks, CekSnap } from "./libS25";

export function indeksDariKonteksChatCek(konteks: Record<string, unknown> | null): CekIndeks {
  const idx: CekIndeks = new Map();
  const teks = typeof konteks?.indeksHarian === "string" ? konteks.indeksHarian : "";
  const kolom = ["hrv", "rhr", "tidur_jam", "skor_tidur", "stres", "langkah", "bb_maks", "respirasi_tidur"];
  for (const baris of teks.split("\n").slice(1)) {
    const sel = baris.split("|");
    if (sel.length < 9) continue;
    const tgl = (sel[0] ?? "").trim();
    kolom.forEach((metrik, i) => {
      const mentah = (sel[i + 1] ?? "").trim();
      if (mentah === "" || mentah === "-") return;
      const n = parseFloat(mentah.replace(",", "."));
      if (Number.isFinite(n)) idx.set(cekKunci(metrik, tgl), [n, "konteksChat.indeksHarian"]);
    });
  }
  // Penyelarasan D95-G (mengikuti cek_angka.py pipeline persis): baris
  // blok analisisOlahraga.terbaru diindeks untuk metrik beban_aktivitas
  // per tanggal aktivitas (kolom BEBAN = sel ke-3) agar klaim beban
  // pada jawaban chat tertelusur/dikoreksi. Fakta malam sesudahnya
  // pada baris yang sama TIDAK diindeks ulang di sini — nilai tidur/
  // HRV tanggal berikutnya sudah tertelusur lewat indeksHarian.
  const ao = cekRec(konteks?.analisisOlahraga);
  const terbaru = typeof ao.terbaru === "string" ? ao.terbaru : "";
  for (const baris of terbaru.split("\n").slice(1)) {
    const sel = baris.split("|");
    if (sel.length < 3) continue;
    const mentah = (sel[2] ?? "").trim();
    if (mentah === "" || mentah === "-") continue;
    const n = parseFloat(mentah.replace(",", "."));
    if (Number.isFinite(n)) idx.set(cekKunci("beban_aktivitas", (sel[0] ?? "").trim()), [n, "konteksChat.analisisOlahraga"]);
  }
  // WP-2 v4: pola W ringkas + pola P/W utuh dari berkas konteks.
  const kc = cekRec(konteks?.konteksChat);
  const ringkas = typeof kc.polaWawasanRingkas === "string" ? kc.polaWawasanRingkas
    : (typeof konteks?.polaWawasanRingkas === "string" ? konteks.polaWawasanRingkas : "");
  for (const baris of ringkas.split("\n").slice(1)) {
    const sel = baris.split("|");
    if (sel.length < 3) continue;
    const id = (sel[0] ?? "").trim();
    const rho = cekParseAngkaId((sel[1] ?? "").trim());
    if (!/^W\d/.test(id) || !Number.isFinite(rho)) continue;
    idx.set(cekKunci("kekuatan_pola", id), [Math.abs(rho), "konteksChat.polaWawasanRingkas"]);
    idx.set(cekKunci("kekuatan_pola_tanda", id), [rho, "konteksChat.polaWawasanRingkas"]);
    const np = cekParseAngkaId((sel[2] ?? "").trim());
    if (Number.isFinite(np)) idx.set(cekKunci("pasangan_pola", id), [np, "konteksChat.polaWawasanRingkas"]);
  }
  for (const [blokNama, blok] of [["penghubungKejadian", cekRec(konteks?.penghubungKejadian)], ["polaWawasan", cekRec(konteks?.polaWawasan)]] as const) {
    for (const praw of (Array.isArray(blok.pola) ? blok.pola : [])) {
      const po = cekRec(praw);
      const id = typeof po.id === "string" ? po.id : null;
      const rho = cekNum(po.kekuatan);
      if (!id) continue;
      if (rho != null) {
        idx.set(cekKunci("kekuatan_pola", id), [Math.abs(rho), `konteksChat.${blokNama}`]);
        idx.set(cekKunci("kekuatan_pola_tanda", id), [rho, `konteksChat.${blokNama}`]);
      }
      const np = cekNum(po.jumlahPasangan);
      if (np != null) idx.set(cekKunci("pasangan_pola", id), [np, `konteksChat.${blokNama}`]);
      const resmi = typeof po.kalimat === "string" ? po.kalimat : (typeof po.kutipan === "string" ? po.kutipan : "");
      if (resmi) cekPasangArahPola(idx, id, resmi, rho, `konteksChat.${blokNama}`);
    }
  }
  return idx;
}

export function cekLabTercatat(snap: CekSnap, metrikLab: string): number | null {
  const kunci = (metrikLab.split(":")[1] ?? "").replace(/_/g, " ");
  const records = cekRec(snap.healthRecords).records;
  if (!Array.isArray(records)) return null;
  for (const rraw of records) {
    const r = cekRec(rraw);
    const param = String(r.parameter ?? "").toLowerCase();
    if (param && (kunci.includes(param) || param.includes(kunci))) {
      const nilai = r.nilai ?? r.value ?? r.nilaiAngka;
      const n = cekNum(nilai);
      return n;
    }
  }
  return null;
}

export interface CekVonis {
  token: string; nilai: number; metrik: string | null; tanggal: string | null;
  vonis: string | null; acuan: number | null; asalBlok: string | null;
  tindakan: string | null; catatan: string;
}

export interface CekHasil {
  teksFinal: string;
  ringkasan: { diperiksa: number; cocok: number; dikoreksi: number; diblokir: number; takTertelusur: number };
  jejakJson: string;
  jejakBaris: string;
  dibatasi: boolean;
}

export function cekResolusiKunci(klausa: string, kalimat: string, tanggalAcuan: Date | null): string | null {
  CEK_POLA_TANGGAL.lastIndex = 0;
  const m = CEK_POLA_TANGGAL.exec(klausa) ?? CEK_POLA_TANGGAL.exec(kalimat);
  if (m) return cekIsoDari(m);
  CEK_POLA_ISO.lastIndex = 0;
  const mi = CEK_POLA_ISO.exec(klausa) ?? CEK_POLA_ISO.exec(kalimat);
  if (mi) return mi[0];
  const gab = `${klausa.toLowerCase()} ${kalimat.toLowerCase()}`;
  if (tanggalAcuan) {
    const geser = (hari: number) => {
      const d = new Date(tanggalAcuan.getTime() + hari * 86400000);
      return cekIsoDariDate(d);
    };
    if (gab.includes("kemarin")) return geser(-1);
    if (gab.includes("besok")) return geser(1);
    if (gab.includes("hari ini") || gab.includes("semalam") || gab.includes("tadi malam") || gab.includes("malam ini")) return geser(0);
  }
  CEK_POLA_BULAN.lastIndex = 0;
  const mb = CEK_POLA_BULAN.exec(klausa) ?? CEK_POLA_BULAN.exec(kalimat);
  if (mb) {
    const bln = CEK_BULAN_ID[(mb[1] ?? "").toLowerCase()] ?? 0;
    return `bulan:${mb[2]}-${String(bln).padStart(2, "0")}`;
  }
  if (gab.includes("biasanya") || gab.includes("kebiasaan") || gab.includes("pada umumnya")) return "kebiasaan";
  return null;
}

export function cekRentangTanggal(teks: string): [number, number][] {
  const rentang: [number, number][] = [];
  for (const pola of [CEK_POLA_TANGGAL, CEK_POLA_ISO]) {
    pola.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pola.exec(teks)) != null) rentang.push([m.index, m.index + m[0].length]);
  }
  return rentang;
}

export function periksaJawabanCek(teksIn: string, snap: CekSnap, hasilLapis3: Record<string, unknown> | null, indeksTambahan: CekIndeks | null): CekHasil {
  const teks = String(teksIn ?? "");
  if (teks.length > CEK_MAKS_KARAKTER) {
    const inti = periksaJawabanCek(teks.slice(0, CEK_MAKS_KARAKTER), snap, hasilLapis3, indeksTambahan);
    inti.teksFinal = inti.teksFinal + teks.slice(CEK_MAKS_KARAKTER);
    inti.dibatasi = true;
    return inti;
  }
  const idx = bangunIndeksCek(snap);
  if (indeksTambahan) {
    for (const [k, v] of indeksTambahan) if (!idx.has(k)) idx.set(k, v);
  }
  const tanggalAcuan = cekTanggalDariAsof(snap.generatedForDate ?? snap.asOf);
  const hrRecords = cekRec(snap.healthRecords).records;
  const hrKosong = !Array.isArray(hrRecords) || hrRecords.length === 0;
  const vonis: CekVonis[] = [];
  const potongan: { kalimat: string; klausaList: [number, string, string][]; aksi: [number, string, unknown][] }[] = [];
  let totalAngka = 0;
  for (const kalimat of teks.split(CEK_POLA_PISAH_KALIMAT)) {
    if (!kalimat) continue;
    // WP-2 v4: sitasi bernegasi / tak dikenal / tanpa irisan
    // konsep -> seluruh kalimat ditahan gagal-tertutup.
    const vonisSitasi = cekPeriksaSitasiKalimat(kalimat);
    if (vonisSitasi) {
      vonis.push({ token: "", nilai: NaN, metrik: null, tanggal: null, vonis: vonisSitasi.startsWith("berlawanan") ? "berlawanan (negasi)" : "tak tertelusur", acuan: null, asalBlok: null, tindakan: "diblokir", catatan: `sitasi: ${vonisSitasi}` });
      potongan.push({ kalimat, klausaList: [[0, CEK_TEKS_SITASI_DITAHAN, ""]], aksi: [] });
      continue;
    }
    // WP-2 v4: arah klaim pola W/P berlawanan kalimat resmi ->
    // seluruh kalimat ditahan.
    if (cekPeriksaArahKalimat(kalimat, idx) === "melenceng") {
      vonis.push({ token: "", nilai: NaN, metrik: null, tanggal: null, vonis: "melenceng", acuan: null, asalBlok: null, tindakan: "diblokir", catatan: "arah klaim berlawanan kalimat resmi pola (cek-angka v4)" });
      potongan.push({ kalimat, klausaList: [[0, CEK_TEKS_ARAH_MELENCENG, ""]], aksi: [] });
      continue;
    }
    const rentangTgl = cekRentangTanggal(kalimat);
    const klausaList: [number, string, string][] = [];
    let awal = 0;
    CEK_POLA_PISAH_KLAUSA.lastIndex = 0;
    let mk: RegExpExecArray | null;
    while ((mk = CEK_POLA_PISAH_KLAUSA.exec(kalimat)) != null) {
      klausaList.push([awal, kalimat.slice(awal, mk.index), mk[0]]);
      awal = mk.index + mk[0].length;
    }
    klausaList.push([awal, kalimat.slice(awal), ""]);
    const aksi: [number, string, unknown][] = [];
    klausaList.forEach(([pos, isiK], ik) => {
      const kunci = cekResolusiKunci(isiK, kalimat, tanggalAcuan);
      CEK_POLA_ANGKA.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = CEK_POLA_ANGKA.exec(isiK)) != null) {
        if (totalAngka >= CEK_MAKS_ANGKA) break;
        const mIndex = m.index;
        if (rentangTgl.some(([a, b]) => a <= pos + mIndex && pos + mIndex < b)) continue;
        if (mIndex > 0 && /[a-zA-Z]/.test(isiK[mIndex - 1] ?? "")) continue;
        totalAngka += 1;
        const token = m[0];
        const nilai = cekParseAngkaId(token);
        const konteks = isiK.slice(0, m.index).toLowerCase();
        // WP-2 v4: klaim angka pola W/P — id pola di kalimat
        // menentukan metrik pola token ini (cermin cek_angka.py).
        const mPolaId = /\b([WP]\d+[a-z]?)\b/.exec(kalimat);
        let metrikPola: string | null = null;
        if (mPolaId) {
          const rendahKal = kalimat.toLowerCase();
          const sesudah = isiK.slice(m.index + token.length, m.index + token.length + 40).toLowerCase();
          if (sesudah.includes("pasangan") || /pasangan\s*$/.test(konteks) || /dari\s+$/.test(konteks)) metrikPola = "pasangan_pola";
          else if (/^[-+−]/.test(token) || rendahKal.includes("korelasi") || rendahKal.includes("rho")) metrikPola = "kekuatan_pola_tanda";
          else if (rendahKal.includes("kekuatan")) metrikPola = "kekuatan_pola";
        }
        let metrik: string | null = null;
        let terbaik: [number, number] = [-1, -1];
        for (const [pola, nama] of CEK_LEKSIKON) {
          const g = new RegExp(pola.source, "g");
          let mm: RegExpExecArray | null;
          while ((mm = g.exec(konteks)) != null) {
            const kb: [number, number] = [mm.index + mm[0].length, mm[0].length];
            if (kb[0] > terbaik[0] || (kb[0] === terbaik[0] && kb[1] > terbaik[1])) {
              terbaik = kb;
              metrik = nama;
            }
          }
        }
        if (metrikPola) metrik = metrikPola;
        const entri: CekVonis = {
          token, nilai, metrik, tanggal: null, vonis: null, acuan: null,
          asalBlok: null, tindakan: null, catatan: "",
        };
        if (metrik == null) {
          entri.vonis = "tak tertelusur";
          entri.tindakan = "diabaikan";
          entri.catatan = "tidak ada kata kunci metrik di dekat angka; bukan klaim data yang dinilai";
          vonis.push(entri);
          continue;
        }
        if (kunci && !metrikPola && /^\d{4}-\d{2}-\d{2}$/.test(kunci)) entri.tanggal = kunci;
        if (metrik === "tidak_tersedia") {
          entri.vonis = "tak tertelusur";
          entri.tindakan = "diblokir";
          entri.catatan = "metrik tidak diekspos Garmin (A7)";
          aksi.push([ik, "blokir", "Ukuran itu tidak tersedia dari data Garmin."]);
          vonis.push(entri);
          continue;
        }
        if (metrik.startsWith("lab:")) {
          entri.tanggal = null;
          if (hrKosong) {
            entri.vonis = "tak tertelusur";
            entri.asalBlok = "healthRecords";
            entri.tindakan = "diblokir";
            entri.catatan = "healthRecords kosong -> angka lab wajib 'belum tercatat' (A7)";
            aksi.push([ik, "blokir", "Nilai itu belum tercatat."]);
            vonis.push(entri);
            continue;
          }
          const acuan = cekLabTercatat(snap, metrik);
          if (acuan == null) {
            entri.vonis = "tak tertelusur";
            entri.asalBlok = "healthRecords";
            entri.tindakan = "diblokir";
            entri.catatan = "parameter lab tidak ada di healthRecords";
            aksi.push([ik, "blokir", "Nilai itu belum tercatat."]);
            vonis.push(entri);
            continue;
          }
          entri.acuan = acuan;
          entri.asalBlok = "healthRecords";
          const tol = 0.5 * Math.pow(10, -cekDesimalDitampilkan(token));
          if (Math.abs(nilai - acuan) <= tol) {
            entri.vonis = "cocok";
            entri.tindakan = "tampil";
          } else {
            entri.vonis = "melenceng";
            entri.tindakan = "diblokir";
            entri.catatan = "angka lab melenceng dari catatan; klausa diblokir, bukan dikoreksi";
            aksi.push([ik, "blokir", "Nilai itu belum tercatat."]);
          }
          vonis.push(entri);
          continue;
        }
        const bukti = metrikPola && mPolaId ? idx.get(cekKunci(metrik, mPolaId[1] ?? "")) : (kunci ? idx.get(cekKunci(metrik, kunci)) : undefined);
        if (!bukti) {
          entri.vonis = "tak tertelusur";
          entri.tindakan = "berlabel";
          entri.catatan = "metrik+tanggal tidak ada di indeks bukti";
          aksi.push([ik, "label", null]);
          vonis.push(entri);
          continue;
        }
        const [acuan, asal] = bukti;
        entri.acuan = acuan;
        entri.asalBlok = asal;
        let tol = 0.5 * Math.pow(10, -cekDesimalDitampilkan(token));
        if (metrik === "tidur_jam") tol += 0.01;
        const selisih = Math.abs(nilai - acuan);
        if (selisih <= tol) {
          entri.vonis = "cocok";
          entri.tindakan = "tampil";
          entri.catatan = `selisih ${selisih} <= toleransi ${tol}`;
        } else {
          entri.vonis = "melenceng";
          entri.catatan = `selisih ${selisih} > toleransi ${tol}`;
          const rendah = isiK.toLowerCase();
          if (CEK_KATA_REKOR.some((k) => rendah.includes(k))) {
            entri.tindakan = "diblokir";
            entri.catatan += "; klaim rekor tidak dikoreksi diam-diam";
            aksi.push([ik, "blokir", "Angka itu tidak dapat dipastikan dari data."]);
          } else {
            entri.tindakan = "dikoreksi";
            const des = cekDesimalDitampilkan(token);
            const ganti = Number.isInteger(acuan) && des === 0
              ? cekFmtId(acuan, 0)
              : cekFmtId(acuan, Math.max(des, 1));
            aksi.push([ik, "koreksi", [mIndex, mIndex + token.length, ganti]]);
          }
        }
        vonis.push(entri);
      }
    });
    potongan.push({ kalimat, klausaList, aksi });
  }
  const hasilKalimat: string[] = [];
  for (const { klausaList, aksi } of potongan) {
    const blokir = new Map<number, string>();
    const label = new Set<number>();
    const koreksi = new Map<number, [number, number, string][]>();
    for (const [ik, jenis, data] of aksi) {
      if (jenis === "blokir") { if (!blokir.has(ik)) blokir.set(ik, data as string); }
      else if (jenis === "label") label.add(ik);
      else if (jenis === "koreksi") {
        const arr = koreksi.get(ik) ?? [];
        arr.push(data as [number, number, string]);
        koreksi.set(ik, arr);
      }
    }
    const bagian: string[] = [];
    klausaList.forEach(([, isiK, sep], ik) => {
      if (blokir.has(ik)) {
        let ganti = blokir.get(ik) ?? "";
        if (ik > 0 && ganti) ganti = ganti.charAt(0).toLowerCase() + ganti.slice(1);
        bagian.push(ganti, sep);
        return;
      }
      let isi = isiK;
      const daftar = (koreksi.get(ik) ?? []).slice().sort((a, b) => b[0] - a[0]);
      for (const [a, b, ganti] of daftar) isi = isi.slice(0, a) + ganti + isi.slice(b);
      if (label.has(ik) && !isi.includes("tidak dapat dipastikan dari data")) {
        isi = `${isi.replace(/\s+$/, "")} (tidak dapat dipastikan dari data)`;
      }
      bagian.push(isi, sep);
    });
    hasilKalimat.push(bagian.join(""));
  }
  const teksFinal = hasilKalimat.join(" ");
  const dinilai = vonis.filter((v) => v.tindakan !== "diabaikan");
  const ringkasan = {
    diperiksa: dinilai.length,
    cocok: dinilai.filter((v) => v.vonis === "cocok").length,
    dikoreksi: dinilai.filter((v) => v.tindakan === "dikoreksi").length,
    diblokir: dinilai.filter((v) => v.tindakan === "diblokir").length,
    takTertelusur: dinilai.filter((v) => v.vonis === "tak tertelusur").length,
  };
  const blokTerpakai = [...new Set(dinilai.map((v) => v.asalBlok).filter((b): b is string => b != null))].sort();
  const tanggalTerpakai = [...new Set(dinilai.map((v) => v.tanggal).filter((t): t is string => t != null))].sort();
  const asof = snap.asOf;
  const jejak = {
    v: 1,
    asOf: asof ?? null,
    blok: blokTerpakai,
    tanggal: tanggalTerpakai,
    lapis3: hasilLapis3,
    cek: {
      n: ringkasan.diperiksa,
      cocok: ringkasan.cocok,
      melenceng: dinilai.filter((v) => v.vonis === "melenceng").length,
      takTertelusur: ringkasan.takTertelusur,
    },
    guard: `aiGuardrails@${String(asof ?? "")}`,
    pemeriksa: CEK_VERSI_PEMERIKSA,
  };
  const jejakJson = JSON.stringify(jejak);
  const tglAsof = cekTanggalDariAsof(asof);
  let stempel: string;
  if (tglAsof) {
    stempel = `${tglAsof.getUTCDate()} ${CEK_BULAN_SINGKAT[tglAsof.getUTCMonth() + 1] ?? ""} ${tglAsof.getUTCFullYear()}`;
    const jam = typeof asof === "string" && asof.length >= 16 ? asof.slice(11, 16).replace(":", ".") : "";
    if (jam) stempel += ` pukul ${jam} WIB`;
  } else {
    stempel = String(asof ?? "");
  }
  const potonganBaris = [`${ringkasan.cocok} cocok`];
  if (ringkasan.dikoreksi) potonganBaris.push(`${ringkasan.dikoreksi} dikoreksi ke data`);
  if (ringkasan.diblokir) potonganBaris.push(`${ringkasan.diblokir} diblokir`);
  const nLabel = dinilai.filter((v) => v.tindakan === "berlabel").length;
  if (nLabel) potonganBaris.push(`${nLabel} tidak dapat dipastikan dari data`);
  const lapis3Teks = hasilLapis3 ? `Lapis 3 dipakai (${String(hasilLapis3.fungsi ?? "")})` : "tanpa Lapis 3";
  const jejakBaris = `Sumber: blok ${blokTerpakai.join(" + ") || "-"} (snapshot ${stempel}) · ${ringkasan.diperiksa} angka diperiksa: ${potonganBaris.join(", ")} · ${lapis3Teks} · pagar: aiGuardrails versi snapshot.`;
  return { teksFinal, ringkasan, jejakJson, jejakBaris, dibatasi: false };
}

// Wrapper GAGAL-TERTUTUP (SPEC Gelombang 5 Bagian 2): pemeriksa
// gagal jalan -> draf hanya boleh tampil bila TIDAK memuat angka
// sama sekali; selain itu jawaban ditahan dengan pengakuan jujur.
export const CEK_PESAN_DITAHAN = "Maaf, pemeriksaan angka untuk jawaban ini sedang gagal, jadi jawabannya saya tahan dulu agar tidak ada angka yang keliru tampil. Coba tanyakan lagi sebentar ya.";

export interface CekTerapHasil {
  teksFinal: string;
  ringkasan: { diperiksa: number; cocok: number; dikoreksi: number; diblokir: number; takTertelusur: number };
  jejakJson: string | null;
  jejakBaris: string | null;
  gagal: boolean;
  ditahan: boolean;
}

export function terapkanCekAngka(draf: string, snap: CekSnap, konteksChat: Record<string, unknown> | null, hasilLapis3: Record<string, unknown> | null): CekTerapHasil {
  const kosong = { diperiksa: 0, cocok: 0, dikoreksi: 0, diblokir: 0, takTertelusur: 0 };
  try {
    const tambahan = indeksDariKonteksChatCek(konteksChat);
    const hasil = periksaJawabanCek(draf, snap, hasilLapis3, tambahan);
    return {
      teksFinal: hasil.teksFinal,
      ringkasan: hasil.ringkasan,
      jejakJson: hasil.jejakJson,
      jejakBaris: hasil.jejakBaris,
      gagal: false,
      ditahan: false,
    };
  } catch {
    if (!/\d/.test(draf)) {
      return { teksFinal: draf, ringkasan: kosong, jejakJson: null, jejakBaris: null, gagal: true, ditahan: false };
    }
    return { teksFinal: CEK_PESAN_DITAHAN, ringkasan: kosong, jejakJson: null, jejakBaris: null, gagal: true, ditahan: true };
  }
}

// Snapshot pemeriksa dibangun dari simpanan Space (tabel harian +
// payload atAGlance/layers mentah + blok diagnostics) — bentuk yang
// sama dengan yang dibaca bangunIndeksCek (daftar putih blok yang
// sama dengan cek_angka.py).
export function buildCheckerSnapshot(args: {
  diag: DiagnosticsPayload;
  days: { date: string; steps: number | null; restingHeartRate: number | null; stressAvg: number | null; sleepSeconds: number | null; sleepScore: number | null; hrvLastNightAvg: number | null; bodyBatteryLatest: number | null; bodyBatteryMax: number | null; bodyBatteryCharged: number | null; respirasiTidur: number | null; distanceMeters: number | null; caloriesTotal: number | null }[];
  glanceRaw: Record<string, unknown> | null;
  layersRaw: Record<string, unknown> | null;
  generatedForDate: string | null;
}): CekSnap {
  const hr = args.diag.healthRecords;
  return {
    asOf: args.diag.snapshotAsOf,
    generatedForDate: args.generatedForDate,
    days: args.days,
    atAGlance: args.glanceRaw,
    dailyHistoryCompact: args.diag.dailyHistoryCompact,
    layers: args.layersRaw,
    monthlyAggregates: args.diag.monthlyAggregates ?? [],
    baselines: args.diag.baselines ?? {},
    fiturGelombang1: args.diag.fiturGelombang1 ?? {},
    physicalStrainNeuralRecovery: args.diag.physicalStrain ?? {},
    polaWawasan: args.diag.polaWawasan ?? null,
    penghubungKejadian: args.diag.penghubungKejadian ?? null,
    healthRecords: {
      records: (hr?.records ?? []).map((r) => ({
        parameter: r.parameter,
        nilai: r.nilaiAngka ?? null,
        value: r.nilaiAngka ?? null,
      })),
    },
  };
}

export const chatMessageOut = z.object({
  id: z.number(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  // v0.10.2c: asal jawaban ("bawaan" / "direct:<modelId>") untuk pesan
  // assistant; null untuk pesan user & pesan lama pra-fitur.
  origin: z.string().nullable(),
  createdAt: z.string(),
  // Gelombang 5 (D87-G): baris sumber terlipat dari jejak pemeriksa
  // angka (jejakBaris) + ringkasan hitungan pemeriksa untuk kartu
  // Bukti. Null untuk pesan user, pesan lama, dan jawaban yang
  // pemeriksanya gagal-tertutup tanpa jejak.
  jejakBaris: z.string().nullable().optional(),
  cekRingkasan: z.object({
    diperiksa: z.number(),
    cocok: z.number(),
    dikoreksi: z.number(),
    diblokir: z.number(),
    takTertelusur: z.number(),
  }).nullable().optional(),
});
