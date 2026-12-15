# BursaTrack — Pemantau Portfolio & Watchlist Saham Bursa Malaysia

**BursaTrack** ialah aplikasi web untuk membantu pelabur Bursa Malaysia mengurus portfolio saham, mengawal risiko *cut-loss*, memantau kaunter M&E serta komponen FBM KLCI, merancang belian secara berkala (DCA), dan menjejak pengumuman terkini syarikat dalam satu tempat.

---

## Pautan Aplikasi (Terus Guna)

Klik pautan di bawah untuk terus membuka dan menggunakan aplikasi tanpa perlu pasang apa-apa:

**[Buka Aplikasi BursaTrack](https://ais-pre-uwf5vqbwsayrs5dadmzl4z-791953628646.asia-southeast1.run.app)**

---

## Apa Yang Anda Boleh Buat Dengan Aplikasi Ini?

1. **Portfolio & Pemantau Cut-Loss**
   - Lihat nilai semasa portfolio, jumlah modal, untung/rugi (RM & %), serta pecahan peruntukan aset mengikut kategori (*Data Centre & Utilities*, *Semiconductors*, *Dividend & Cash Buffer*, dan *Digital Satellite*).
   - Pantau had *cut-loss* setiap kaunter dan status *Circuit Breaker* supaya risiko kerugian besar dapat dikawal awal.
   - Kemas kini harga pasaran semasa terus pada kad pegangan menggunakan ikon pensel.

2. **Rekod Belian & Jualan**
   - Rekod transaksi beli atau jual baharu dengan pengiraan automatik jumlah kos (RM) dan paras harga *cut-loss*.
   - Setiap rekod terus mengemas kini pegangan portfolio anda serta boleh dieksport ke fail **CSV** untuk simpanan sendiri.

3. **Watchlist Kaunter M&E, FBM KLCI & Berita Pengumuman Bursa**
   - Pantau penanda aras indeks **FBM KLCI** berserta senarai kaunter **M&E** dan infrastruktur utama Bursa Malaysia (seperti *MN Holdings, Pekat, Critical Holdings, KJTS, HE Group, CBH Engineering, Kinergy Advancement, LFE Corp, Tenaga Nasional, Gamuda, YTL Power*, dan *Sunway Construction*).
   - Tetapkan harga sasaran masuk (*Target Entry*), tapis kaunter yang hampir masuk zon belian, atau tambah kaunter baharu anda sendiri.
   - Ruangan **News & Announcements** di sebelah kanan menyenaraikan perkembangan korporat dan pengumuman Bursa untuk semua kaunter yang tersenarai dalam aplikasi (termasuk kontrak baharu, keputusan kewangan, dividen, dan notis kawal selia), serta membolehkan anda mencatat nota tambahan sendiri.

4. **Jadual DCA (Dollar-Cost Averaging)**
   - Rancang dan tanda senarai semak belian bulanan secara berdisiplin supaya strategi pelaburan kekal konsisten.

5. **Simulasi Unjuran 2027 – 2029**
   - Kira anggaran pertumbuhan portfolio bagi tempoh 3 tahun berdasarkan modal bulanan dan jangkaan pulangan tahunan (*CAGR*), lengkap dengan perbandingan senario konservatif, asas, dan agresif.

6. **Simpanan Data Automatik & Google Sign-In**
   - Data anda disimpan secara automatik pada pelayar (`localStorage`) dan boleh diselaraskan ke awan (*Firebase*) melalui **Settings → Sign in with Google** supaya rekod boleh diakses merentas peranti.

---

## Cara Guna Secara Ringkas

1. Buka pautan aplikasi di atas.
2. Di halaman **Portfolio**, semak kedudukan modal, agihan aset, serta paras *cut-loss* setiap saham yang dipegang.
3. Tekan **Record Trade** untuk menambah rekod belian atau jualan baharu.
4. Buka tab **Watchlist** untuk memantau indeks FBM KLCI, menyemak harga sasaran kaunter M&E/KLCI, dan membaca senarai **News & Announcements** bagi setiap kaunter.
5. Gunakan tab **DCA Plan** dan **Simulate** untuk merancang bajet belian bulanan serta menganggar pulangan jangka sederhana.
6. Pergi ke **Settings** jika mahu log masuk akaun Google untuk sandaran awan (*cloud sync*), melaraskan tetapan risiko, atau memuat turun rekod CSV.

---

## Jalankan Secara Lokal (Untuk Pembangun)

Jika anda mahu menjalankan kod projek ini di komputer sendiri:

```bash
# 1. Pasang pakej yang diperlukan
npm install

# 2. Mulakan pelayan pembangunan (port 3000)
npm run dev

# 3. Bina versi produksi
npm run build
```

---

## Nota Penting

- Harga saham dan indeks rujukan yang dipaparkan boleh dikemas kini secara manual pada bila-bila masa menggunakan ikon sunting (*pencil*) mengikut harga semasa pasaran.
- Aplikasi ini dibina sebagai alat pengurusan rekod dan pemantauan portfolio peribadi, dan **bukan nasihat pelaburan atau kewangan**.
