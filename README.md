<div align="center">

# PurbayaLog

Aplikasi desktop pencatat logbook aktivitas harian, kehadiran, manajemen tugas, dan pembuat laporan Excel otomatis untuk mahasiswa **Politeknik Purbaya** (MBKM, PKL, maupun Magang).

Berjalan **100% offline** di komputer pribadi, tanpa internet, dan dikemas menjadi file installer `.exe` untuk Windows.

<p>
  <img src="docs/badges/tauri.svg" alt="Tauri 2.12" />
  <img src="docs/badges/rust.svg" alt="Rust 2021" />
  <img src="docs/badges/javascript.svg" alt="JavaScript ES Modules" />
  <img src="docs/badges/html5.svg" alt="HTML5" />
  <img src="docs/badges/css.svg" alt="CSS 3" />
  <img src="docs/badges/openxml.svg" alt="OpenXML .xlsx" />
  <img src="docs/badges/windows.svg" alt="Windows 10 | 11" />
</p>

</div>

---

## Teknologi yang Digunakan

PurbayaLog memisahkan antarmuka ringan di sisi frontend dengan lapisan I/O native di sisi backend:

| Teknologi | Peran dalam Sistem |
|---|---|
| **Rust** | Backend inti (`core/` & `src-tauri/`): penulisan file atomik, cadangan otomatis (`.bak`), *safety backup* sebelum restore, pencatatan log, dan validasi jalur ekspor. |
| **Tauri v2** | Framework aplikasi desktop berbasis WebView2 bawaan Windows, menghasilkan installer ringkas (~1,8 MB) dengan izin sistem minimum. |
| **JavaScript (ES Modules)** | Seluruh logika aplikasi, validasi formulir, kalkulasi durasi/periode, manajemen state, dan perenderan DOM tanpa framework tambahan maupun bundler. |
| **HTML5 & CSS3** | Tata letak *bento grid* 2 kolom, mode terang/gelap (*Light/Dark Mode*), serta tipografi lokal (**Nunito** & **Rubik**). |
| **OpenXML (JSZip)** | Generator workbook `.xlsx` murni di sisi klien dengan *freeze pane*, *autofilter*, format waktu `[h]:mm`, dan tata letak siap cetak A4. |

---

## Tampilan Aplikasi

Screenshot diambil langsung dari aplikasi (mode pengembangan browser) menggunakan data contoh (dummy). Seluruh nama mahasiswa, dosen, pembimbing, instansi, dan NIM pada data contoh bersifat fiktif sehingga data pribadi pengguna tidak ditampilkan.

### Dashboard

| Mode Terang | Mode Gelap |
|---|---|
| ![Dashboard Mode Terang](docs/screenshots/app-dashboard-light.png) | ![Dashboard Mode Gelap](docs/screenshots/app-dashboard-dark.png) |

### Halaman Utama

| Catat Kegiatan | Riwayat & Kalender |
|---|---|
| ![Catat Kegiatan](docs/screenshots/app-form-light.png) | ![Riwayat & Kalender](docs/screenshots/app-history-light.png) |

| Kehadiran | Manajemen Tugas |
|---|---|
| ![Kehadiran](docs/screenshots/app-attendance-light.png) | ![Manajemen Tugas](docs/screenshots/app-tasks-light.png) |

| Laporan & Rekap | Pengaturan |
|---|---|
| ![Laporan & Rekap](docs/screenshots/app-reports-light.png) | ![Pengaturan](docs/screenshots/app-settings-light.png) |

### Kalender Riwayat & Validasi Formulir

| Riwayat (Tampilan Kalender) | Validasi Formulir |
|---|---|
| ![Kalender Riwayat](docs/screenshots/app-history-calendar-light.png) | ![Validasi Formulir Catat Kegiatan](docs/screenshots/app-form-error-light.png) |

### Output Laporan Excel (`.xlsx` — 7 Sheet Siap Print)

Screenshot menampilkan halaman pertama setiap sheet. Workbook lengkap tetap memuat seluruh data dan halaman cetak sesuai periode yang dipilih.

#### 1. Data Kegiatan
![Data Kegiatan](docs/screenshots/excel-01-data-kegiatan.png)

#### 2. Rekapitulasi
![Rekapitulasi](docs/screenshots/excel-02-rekapitulasi.png)

#### 3. Daftar Tugas
![Daftar Tugas](docs/screenshots/excel-03-daftar-tugas.png)

#### 4. Refleksi
![Refleksi](docs/screenshots/excel-04-refleksi.png)

#### 5. Matriks Program
![Matriks Program](docs/screenshots/excel-05-matriks-program.png)

#### 6. Daftar Hadir
![Daftar Hadir](docs/screenshots/excel-06-daftar-hadir.png)

#### 7. Catatan Berkala
![Catatan Berkala](docs/screenshots/excel-07-catatan-berkala.png)

---

## Fitur Utama

- **Dashboard Ringkas:** Rekap hari tercatat, total aktivitas, total jam kegiatan, grafik batang distribusi jam mingguan (SVG), distribusi kategori, serta pantauan deadline tugas.
- **Catat Kegiatan:** Validasi input per kolom, perhitungan durasi otomatis, dan peringatan bila meninggalkan formulir yang belum tersimpan (saat pindah halaman maupun menutup jendela aplikasi).
- **Riwayat & Kalender:** Pencarian cepat yang tersinkron dari *topbar*, filter kategori dan rentang tanggal, tampilan tabel berpaginasi, serta tampilan kalender interaktif.
- **Kehadiran & Penanda Kalender:** Pencatatan status hadir (dengan preset shift pagi `08:00 - 16:00`, shift siang `13:00 - 16:00`, atau ambil dari kegiatan — dengan default pulang `16:00`), serta status `Tidak Hadir`, `Izin`, `Sakit`, atau `Libur` yang langsung mewarnai tanggal pada kalender.
- **Manajemen Tugas:** Pengaturan prioritas, perubahan status langsung, dan penanda visual untuk tugas yang mendekati atau melewati tenggat waktu.
- **Ekspor Laporan Excel (`.xlsx` — 7 Sheet Siap Print):**
  - *Data Kegiatan*: rincian harian lengkap dengan kolom `Ket.`, baris `JUMLAH JAM KEGIATAN`, dan blok pengesahan 3 pihak.
  - *Rekapitulasi*: ringkasan informasi mahasiswa, instansi/mitra, dan statistik per kategori.
  - *Daftar Tugas* & *Refleksi*: rangkuman progres tugas serta catatan pembelajaran/kendala/solusi.
  - *Matriks Program*: matriks bulanan tanggal `1`–`31` dikelompokkan per kategori, penanda warna hari aktif, akumulasi `JML Jam`, dan blok tanda tangan (**Pembimbing Instansi**, **Dosen Pembimbing**, dan **Mahasiswa**).
  - *Daftar Hadir*: tabel mingguan **Senin s.d. Sabtu** lengkap dengan `MINGGU KE-`, kolom `DATANG` / `PULANG`, `PARAF PEMBIMBING INSTANSI`, serta keterangan status bila tidak hadir/libur.
  - *Catatan Berkala*: ringkasan kegiatan mingguan (`No.`, `URAIAN KEGIATAN`, `KUANTITAS`, `HASIL`, `KET.`) dengan *page break* otomatis **1 minggu per halaman A4 Portrait** serta tanda tangan **Pembimbing Industri/Instansi** dan **Mahasiswa**.
  - Judul dan nama file otomatis menyesuaikan **Jenis program** di Pengaturan (`Umum`, `MBKM`, `PKL`, atau `Magang`).
- **Backup & Restore (`.json`):** Ekspor cadangan data terverifikasi dan pemulihan aman dengan pembuatan salinan pengaman otomatis sebelum data aktif diganti.

---

## Instalasi (Untuk Pengguna)

Bagi rekan mahasiswa yang ingin langsung menggunakan aplikasi tanpa menginstal perangkat pengembang:

1. Buka halaman **Releases** pada repository ini.
2. Unduh file **`PurbayaLog_1.0.0_x64-setup.exe`** *(atau versi `.msi` jika diperlukan)*.
3. Jalankan installer dan ikuti langkah pemasangan hingga selesai.

> Jika muncul peringatan *Windows protected your PC* (SmartScreen) karena aplikasi belum ditandatangani dengan sertifikat berbayar, klik **More info** lalu pilih **Run anyway**.

---

## Pengembangan & Build dari Source

### Prasyarat (Windows 10/11 64-bit)

- [Node.js LTS](https://nodejs.org/)
- [Rust & Cargo](https://rustup.rs/) (`stable-x86_64-pc-windows-msvc`)
- Microsoft C++ Build Tools (*Desktop development with C++*)
- WebView2 Runtime (umumnya sudah terpasang di Windows 10/11)

### Menjalankan & Membuild

```bat
npm install
npm run dev         :: Menjalankan aplikasi desktop dalam mode pengembangan
npm run build       :: Membangun binary release dan installer Windows (.exe / .msi)
npm run serve       :: Pratinjau frontend di browser (http://127.0.0.1:5173, penyimpanan localStorage)
```

Atau jalankan skrip otomatis `build_windows.bat` untuk menguji dan membangun installer sekaligus.

### Pengujian Otomatis

```bat
npm run test        :: Menjalankan 66 unit test & integrasi UI JavaScript (node:test)
npm run test:rust   :: Menjalankan 16 unit test modul inti Rust (cargo test)
npm run test:all    :: Menjalankan seluruh pengujian JS dan Rust
```

---

## Struktur Proyek

```text
├── core/                   Crate Rust mandiri (tulis atomik, backup pengaman, validasi jalur)
├── src/                    Frontend aplikasi (HTML, CSS, font lokal, JS ES Modules, JSZip)
│   ├── js/core/            Logika bisnis murni (dates, validators, store, report, backup, xlsx)
│   ├── js/ui/              Komponen UI, ikon SVG, grafik, dan halaman aplikasi
│   └── js/platform.js      Jembatan IPC Tauri dengan fallback browser untuk pengembangan
├── src-tauri/              Konfigurasi Tauri v2, ikon aplikasi, dan command handler Rust
├── tests/                  Pengujian unit & integrasi (`node:test`) serta E2E
├── tools/                  Server statis lokal untuk mode pratinjau browser
└── THIRD_PARTY.md          Daftar lisensi pustaka & aset pihak ketiga
```

---

## Penyimpanan Data & Keamanan

- **Lokasi data lokal (Windows):** `%LOCALAPPDATA%\com.purbayalog.app\purbayalog-data.json` (disertai `.bak`, folder `backups\`, dan `logs\purbayalog.log`; dapat diarahkan ulang lewat variabel lingkungan `PURBAYALOG_DATA_DIR`).
- **Penulisan atomik:** Perubahan disimpan ke file sementara terlebih dahulu lalu di-*rename*, sehingga pemadaman mendadak saat menyimpan tidak merusak data utama.
- **Privasi & CSP ketat:** Kebijakan `default-src 'none'` tanpa `fetch`/XHR ke luar jaringan, tanpa `innerHTML` untuk input pengguna, serta sanitasi sel Excel agar teks berawalan `=` tidak dieksekusi sebagai rumus.

Detail komponen pihak ketiga dapat dilihat di [THIRD_PARTY.md](THIRD_PARTY.md).

---

<sub>Sky | The Public</sub>
