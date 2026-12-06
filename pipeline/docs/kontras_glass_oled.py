#!/usr/bin/env python3
"""Audit kontras WCAG 2.1 untuk sistem desain Glassmorphism + Dark OLED
Space salinan Gayuh BioLab Graph.

Cara jalan:  python3 kontras_glass_oled.py

Metode (WCAG 2.1, rumus luminance relatif):
- Setiap kanal sRGB diubah ke nilai linear:
  c/12,92 bila c <= 0,04045; selain itu ((c+0,055)/1,055)^2,4.
- Luminance relatif L = 0,2126*R + 0,7152*G + 0,0722*B.
- Rasio kontras = (L_terang + 0,05) / (L_gelap + 0,05).
- Warna efektif permukaan kaca dihitung dengan alpha-compositing
  (campuran lurus per kanal, dibulatkan ke bilangan bulat terdekat):
  efektif = alpha*isi_kaca + (1-alpha)*latar_di_belakangnya.

Tiga latar di belakang kaca yang diuji (kaca berada di atas isi yang
bergulir, jadi latar efektifnya berubah-ubah):
  (a) #000000  hitam OLED murni (keadaan paling umum),
  (b) #111827  abu gelap khas isi kartu/grafik,
  (c) #9CA3AF  kasus terburuk terang yang realistis di aplikasi gelap ini
               (elemen grafik terang / area peta rute aktivitas).

Syarat lulus proyek: teks isi dan teks sekunder >= 4,5:1 di SEMUA latar.
"""

def srgb_ke_linear(kanal_0_255):
    c = kanal_0_255 / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def luminance(rgb):
    r, g, b = (srgb_ke_linear(x) for x in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def kontras(rgb_a, rgb_b):
    la, lb = luminance(rgb_a), luminance(rgb_b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


def hex_ke_rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def rgb_ke_hex(rgb):
    return '#%02X%02X%02X' % rgb


def composite(isi, alpha, latar):
    return tuple(round(alpha * f + (1 - alpha) * b)
                 for f, b in zip(isi, latar))


LATAR = {
    '(a) hitam OLED #000000': (0, 0, 0),
    '(b) abu isi #111827': hex_ke_rgb('#111827'),
    '(c) terang terburuk #9CA3AF': hex_ke_rgb('#9CA3AF'),
}

TEKS = {
    'Teks utama #F8FAFC': '#F8FAFC',
    'Teks sekunder #94A3B8': '#94A3B8',
    'Aksen #22C55E': '#22C55E',
    'Status baik (lime) #A3E635': '#A3E635',
    'Status perhatian (amber) #FBBF24': '#FBBF24',
    'Status prioritas (rose) #FB7185': '#FB7185',
    'Seri grafik utama (biru langit) #38BDF8': '#38BDF8',
    'Seri grafik kedua (ungu) #A78BFA': '#A78BFA',
    'Merah destruktif skill #EF4444 (pembanding)': '#EF4444',
}


def tabel(judul, isi, alpha):
    print(f"\n=== {judul}: rgba{isi + (alpha,)} ===")
    efektif = {nama: composite(isi, alpha, latar)
               for nama, latar in LATAR.items()}
    for nama, eff in efektif.items():
        print(f"  Warna efektif di atas {nama}: {rgb_ke_hex(eff)} {eff}")
    for nama_teks, hx in TEKS.items():
        rgb = hex_ke_rgb(hx)
        rasio = [kontras(rgb, eff) for eff in efektif.values()]
        status = 'LULUS' if min(rasio) >= 4.5 else 'GAGAL'
        print(f"  {nama_teks}: (a) {rasio[0]:.2f} | (b) {rasio[1]:.2f} | "
              f"(c) {rasio[2]:.2f} | minimum {min(rasio):.2f} -> {status}")


def main():
    print('AUDIT KONTRAS GLASS + OLED — Gayuh BioLab Graph')
    print('Ambang teks isi & sekunder: >= 4,5:1 di semua latar (a),(b),(c).')

    # 1) Resep bawaan skill: kaca putih translucent di atas isi bergulir.
    tabel('KACA PUTIH bawaan skill (GUGUR)', (255, 255, 255), 0.15)

    # 2) Perjalanan menaikkan alpha isi kaca gelap slate #0F172A.
    for alpha in (0.72, 0.78, 0.82):
        tabel(f'Kaca gelap #0F172A alpha {alpha}', hex_ke_rgb('#0F172A'), alpha)

    # 3) TOKEN FINAL kartu kaca.
    tabel('TOKEN FINAL — KARTU KACA', hex_ke_rgb('#0F172A'), 0.82)

    # 4) TOKEN FINAL dock navigasi (lebih pekat, melayang di atas guliran).
    tabel('TOKEN FINAL — DOCK NAVIGASI', hex_ke_rgb('#020617'), 0.90)

    # 5) Teks langsung di atas dasar OLED murni (area tanpa kaca).
    print('\n=== Teks langsung di atas dasar OLED #000000 ===')
    for nama_teks, hx in TEKS.items():
        r = kontras(hex_ke_rgb(hx), (0, 0, 0))
        print(f"  {nama_teks}: {r:.2f} -> {'LULUS' if r >= 4.5 else 'GAGAL'}")

    # 6) Pasangan isian padat (tombol/chip berwarna penuh).
    print('\n=== Pasangan isian padat (teks di atas warna penuh) ===')
    pasangan = [
        ('Teks gelap #0F172A di atas aksen #22C55E', '#0F172A', '#22C55E'),
        ('Teks putih #FFFFFF di atas aksen #22C55E', '#FFFFFF', '#22C55E'),
        ('Teks hitam #000000 di atas lime #A3E635', '#000000', '#A3E635'),
        ('Teks hitam #000000 di atas amber #FBBF24', '#000000', '#FBBF24'),
        ('Teks hitam #000000 di atas rose #FB7185', '#000000', '#FB7185'),
    ]
    for nama, teks, isi in pasangan:
        r = kontras(hex_ke_rgb(teks), hex_ke_rgb(isi))
        print(f"  {nama}: {r:.2f} -> {'LULUS' if r >= 4.5 else 'GAGAL'}")


if __name__ == '__main__':
    main()
