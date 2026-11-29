# DOKUMEN PENYELARASAN & GAP ANALYSIS
## Harmonisasi PRD Sewa Kebaya (`PRD_Sewa_Kebaya.md`) dengan Blueprint Website Rental Kebaya (`blueprint_website_rental_kebaya.md`)

- **Tanggal Dokumen:** 28 November 2026
- **Status:** Acuan Resmi Pra-Eksekusi (Pre-Execution Blueprint Alignment)
- **Project:** AYDATTIRE — Sistem Manajemen & Penyewaan Kebaya Online
- **Tujuan:** Menyatukan logika bisnis unik dari PRD (sewa kebaya, fitting, date locking H-1/H/H+1 + laundry buffer H+2, jaminan KTP/deposit) dengan standar arsitektur sistem dari Blueprint (guest checkout, tracking token acak, audit log, pencatatan keuangan/expenses, target bulanan, dan analitik bisnis) ke dalam 1 dokumen komprehensif sebelum eksekusi teknis.

---

## 1. Ringkasan Eksekutif & Hubungan Antar Dokumen

| Aspek | `PRD_Sewa_Kebaya.md` | `blueprint_website_rental_kebaya.md` | Strategi Penyelarasan (Keputusan Final) |
| :--- | :--- | :--- | :--- |
| **Fokus Utama** | Logika spesifik rental kebaya (aturan fitting, date range lock, laundry buffer, opsi KTP vs deposit, custom ukuran/permak). | Standar arsitektur web rental komprehensif (guest flow, token tracking, webhook payment, finance/expenses, target KPI, audit log). | **Menggabungkan keduanya:** Mengadopsi arsitektur & kontrol data dari Blueprint, dengan tetap mempertahankan seluruh aturan domain bisnis kebaya dari PRD. |
| **Akses Pelanggan** | User role (Klien memantau dashboard pesanan). | Guest checkout murni (tanpa login/register, tracking via secure random token). | **Mengikuti Blueprint:** Pelanggan sewa sebagai guest (tanpa paksaan register akun). Akses riwayat via **Secure Token URL** (`/track/{token}`) + verifikasi kontak WhatsApp/Email. |
| **Akses Admin** | Admin tunggal pengelola toko. | Role-based admin (Admin penuh, Staf booking, Staf keuangan). | **Skalabilitas Blueprint:** Struktur role siap multi-staf, dengan implementasi awal untuk Admin Toko. |
| **Fitur Fitting** | Modul Janji Temu Fitting Mandiri (3 sesi harian, maks 3 baju). | Belum tercantum secara spesifik (fokus rental murni). | **Pertahankan dari PRD:** Fitting adalah nilai jual utama butik kebaya dan tetap menjadi modul mandiri yang terintegrasi ke kalender. |
| **Finansial & Analitik** | Pencatatan dasar pembayaran (DP vs Lunas). | Modul pencatatan pengeluaran (*expenses*), target bulanan, laba operasional, dan KPI bisnis. | **Adopsi Penuh Blueprint:** Menambahkan modul pengeluaran & target bulanan ke dashboard admin. |

---

## 2. Matriks Perbandingan Detail (Side-by-Side Comparison)

### 2.1. Alur Pelanggan & Pemesanan (*Customer Journey*)

| Fitur / Parameter | Definisi di PRD (`PRD_Sewa_Kebaya.md`) | Definisi di Blueprint (`blueprint_website_rental_kebaya.md`) | Hasil Penyelarasan Terpilih |
| :--- | :--- | :--- | :--- |
| **Autentikasi Klien** | Disebutkan sebagai *User / Penyewa* dengan dashboard pribadi. | **Tegas:** Guest checkout (tanpa akun). | **Guest Checkout + Token**: Pelanggan tidak perlu repot membuat akun/password. Saat order dibuat, sistem membuat `tracking_token` unik kriptografis. |
| **Katalog & Filter** | - Kategori Utama: Pria & Wanita<br>- Subkategori: Kebaya, Beskap, Jas, Basofi<br>- Filter: Ukuran (LD), Warna, Tema Acara. | - Kategori produk fleksibel<br>- Varian (ukuran + warna)<br>- Stok per varian. | **Kombinasi:** Struktur katalog mendukung Pria & Wanita, varian ukuran fisik (S, M, L, XL, Custom LD) dengan stok fisik terlacak per varian. |
| **Booking Fitting** | Tersedia sesi mandiri (Sesi 1: 10-12, Sesi 2: 13-15, Sesi 3: 15:30-17:30), max 3 busana. | Tidak dibahas secara mendalam. | **Pertahankan 100% PRD:** Tetap ada modul Janji Temu Fitting (`/fitting`) dengan batasan kuota per slot jam. |
| **Metode Penyerahan** | - Dalam Kota (Ambil di Butik)<br>- Luar Kota (Ekspedisi/Pengiriman). | - Ambil sendiri (*pickup*)<br>- Dikirim (*delivery*). | **Harmonis:** Nilai sama persis. Dalam Kota = *Pickup/Ambil di Toko*, Luar Kota = *Delivery/Kirim Ekspedisi*. |

---

### 2.2. Logika Kalender & Penguncian Stok (*Date Locking & Availability*)

| Skenario | Aturan PRD | Panduan Blueprint | Aturan Baku Sistem Terintegrasi |
| :--- | :--- | :--- | :--- |
| **Sewa Dalam Kota** | **Paket 3 Hari Terkunci:**<br>- **H-1:** Pengambilan (10.00–17.00)<br>- **H:** Hari Acara / Pemakaian<br>- **H+1:** Pengembalian (Maks 18.00)<br>- **H+2:** *Buffer Laundry & QC* (otomatis terkunci). | Overlap logic rentang tanggal (`existing_start < requested_end` dan `existing_end > requested_start`). | **Aturan Terkunci 4 Hari Kalender:**<br>Jika user pilih Hari Acara = 15 Mei, sistem mengunci tanggal 14 (Ambil), 15 (Pakai), 16 (Kembali), dan 17 (Laundry/QC). Baju baru tersedia kembali tanggal 18 Mei. |
| **Sewa Luar Kota** | **Paket 5 Hari Terkunci:**<br>- Hari 1-2: Transit Ekspedisi Kirim<br>- Hari 3: Hari Acara<br>- Hari 4-5: Transit Pengembalian<br>+ Buffer Laundry setelah barang diterima toko. | Menyesuaikan jadwal ekspedisi dan tanggal penerimaan. | **Aturan Terkunci 5 Hari + Buffer:**<br>Sistem mengunci 5 hari sewa + 2 hari estimasi transit balik + 1 hari laundry buffer untuk memastikan baju aman. |
| **Penahanan Sementara (*Hold Lock*)** | *Temporary lock* 30 menit saat checkout. | Penahanan stok sementara 10–15 menit saat checkout sebelum kedaluwarsa (*expired*). | **Temporary Hold 30 Menit:** Menggunakan `expired_at = now() + interval '30 minutes'`. Jika pembayaran DP/Lunas tidak diselesaikan dalam 30 menit, stok otomatis dilepas. |

---

### 2.3. Kebijakan Jaminan (*Security Deposit* & KTP) & Pengembalian

| Parameter | Aturan PRD | Rekomendasi Blueprint | Keputusan Penyelarasan |
| :--- | :--- | :--- | :--- |
| **Opsi Jaminan Dalam Kota** | 1. KTP Fisik Asli (saat ambil di butik)<br>2. Deposit Tunai/Transfer (Rp200k – Rp500k). | Membedakan uang jaminan/deposit dari pendapatan rental. | **Dua Opsi:** Pelanggan memilih saat checkout: KTP Asli di butik (deposit Rp0 di awal) ATAU Transfer Deposit Uang. |
| **Opsi Jaminan Luar Kota** | Wajib Uang Deposit Penuh (tidak melayani KTP fisik/foto). | Wajib jaminan barang jika risiko pengiriman tinggi. | **Wajib Deposit Transfer:** Luar kota mutlak membayar deposit penuh yang dihitung per busana yang disewa. |
| **Pemisahan Akuntansi** | Deposit dicatat terpisah dan dikembalikan 1x24 jam pasca inspeksi. | Uang deposit dicatat sebagai kewajiban (*liability*), BUKAN pendapatan rental. | **Pemisahan Finansial Mutlak:**<br>- `rental_subtotal` = Pendapatan sewa<br>- `deposit_total` = Titipan jaminan (tidak masuk omzet laba). |
| **Inspeksi & Pengembalian** | Checklist fisik (kain, payet, kancing, aksesori). Jika ada cacat/telat, denda memotong deposit. | Status `return_process` menuju `completed`, pencatatan denda dan pengembalian sisa dana. | **Modul Inspeksi Admin:** Admin memiliki checklist pengembalian, kolom potongan denda (*penalty*), upload bukti transfer refund, dan status deposit (`holding` -> `inspecting` -> `refunded` / `penalized`). |

---

### 2.4. Skema Pembayaran & Pelunasan

| Model | PRD | Blueprint | Penyelarasan Sistem |
| :--- | :--- | :--- | :--- |
| **Opsi Pembayaran** | 1. DP (30% atau 50%)<br>2. Bayar Lunas (100%). | 1. Bayar penuh di awal<br>2. DP + Pelunasan<br>Setiap pembayaran dicatat per baris transaksi. | **Mendukung DP & Lunas:**<br>- DP minimal 30% atau 50% dari total sewa.<br>- Pelunasan sisa tagihan (+ deposit jika ada) wajib sebelum penyerahan baju (H-1).<br>- Tabel pembayaran mendukung multi-payment per satu booking. |
| **Verifikasi Pembayaran** | Upload bukti transfer manual atau Payment Gateway otomatis. | Integrasi Payment Gateway (Midtrans/Xendit) dengan webhook idempotency + fallback manual review. | **Dual-Engine Payment:**<br>1. *Fase Saat Ini:* Transfer Bank Manual / QRIS + Upload Bukti Bayar (verifikasi admin via dashboard).<br>2. *Fase Integrasi:* Payment Gateway API otomatis (QRIS/VA) dengan status callback resmi. |

---

### 2.5. Status Pemesanan & Pembayaran (Pemisahan Dual-Status)

Sesuai arahan Blueprint (Bagian 6), status transaksi harus dipisahkan secara tegas antara **Status Operasional Booking** dan **Status Keuangan/Pembayaran**:

```mermaid
flowchart TD
    subgraph Status Operasional Booking
        B1[pending_payment] -->|DP / Lunas Terkonfirmasi| B2[confirmed]
        B1 -->|Batas Waktu Habis| B3[expired]
        B1 -->|Dibatalkan| B4[cancelled]
        B2 -->|H-2 / H-1 Menyiapkan Busana| B5[preparing]
        B5 -->|Siap Diambil di Butik| B6[ready_for_pickup]
        B5 -->|Dikirim via Kurir Luar Kota| B7[shipped]
        B6 -->|Baju Diserahkan| B8[rented]
        B7 -->|Baju Diterima Klien| B8
        B8 -->|Baju Dikembalikan| B9[return_process / inspecting]
        B9 -->|Inspeksi & Deposit Beres| B10[completed]
    end

    subgraph Status Pembayaran
        P1[unpaid] -->|Bayar DP 30-50%| P2[partial]
        P1 -->|Bayar 100%| P3[paid]
        P2 -->|Pelunasan H-1| P3
        P1 -->|Gagal/Expired| P4[failed]
        P3 -->|Pembatalan Sesuai Kebijakan| P5[refunded / partially_refunded]
    end
```

---

## 3. Penyelarasan Skema Database (Database Schema Harmony)

Berikut adalah pemetaan antara entitas di `PRD_Sewa_Kebaya.md`, skema Supabase yang sudah ada di `supabase/schema.sql`, dan skema target dari `blueprint_website_rental_kebaya.md`:

```mermaid
erDiagram
    users ||--o{ audit_logs : creates
    customers ||--o{ bookings : places
    categories ||--o{ products : contains
    products ||--o{ product_variants : has
    products ||--o{ product_images : has
    bookings ||--o{ booking_items : includes
    bookings ||--o{ payments : records
    bookings ||--o| invoices : generates
    bookings ||--o{ booking_status_histories : logs
    expense_categories ||--o{ expenses : categorizes
    fitting_appointments ||--o{ fitting_items : selects
```

### Tabel Rinci & Pemetaannya

| Entitas PRD / Supabase Existing | Entitas Target Blueprint | Status & Kebutuhan Penyelarasan |
| :--- | :--- | :--- |
| `products` (flat dengan jsonb ukuran) | `categories`, `products`, `product_variants`, `product_images` | **Normalisasi:** Memisahkan kategori dan varian (ukuran S/M/L/XL dengan stok fisik per varian) agar pengecekan availability akurat per item fisik. |
| `orders` | `bookings` | **Penyelarasan Field:** Menggunakan `booking_code` publik, `tracking_token_hash` (keamanan akses publik), pemisahan tanggal (`rental_start_date`, `rental_end_date`, `laundry_buffer_until`), dan pemisahan status booking vs payment. |
| `order_items` | `booking_items` | **Enrichment:** Snapshot harga sewa, nominal deposit, ukuran, warna, serta opsi khusus kebaya: `custom_size` (catatan permak LD/pinggang/panjang baju). |
| *Belum ada* | `payments` | **Tabel Baru Diperlukan:** Mencatat histori pembayaran (DP ke-1, Pelunasan ke-2, refund deposit) dengan referensi bukti bayar atau ID gateway. |
| *Belum ada* | `invoices` | **Tabel Baru Diperlukan:** Menyimpan metadata nomor invoice unik (`INV/2026/XI/...`), tanggal terbit, dan tautan file/cetak. |
| *Belum ada* | `booking_status_histories` | **Tabel Baru Diperlukan:** Audit trail perpindahan status sewa (`pending` -> `confirmed` -> `preparing` -> `rented` -> `completed`). |
| `fitting_appointments` | *Modul Spesifik PRD* | **Dipertahankan:** Tetap aktif dengan relasi ke customer/kontak dan busana yang ingin dicoba (maks 3 busana). |
| *Belum ada* | `expense_categories` & `expenses` | **Tabel Baru (Fitur Blueprint):** Mencatat operasional (laundry, dry cleaning, packaging, perbaikan payet, transport, iklan). |
| *Belum ada* | `monthly_targets` | **Tabel Baru (Fitur Blueprint):** Menetapkan target pendapatan, jumlah order, dan pelanggan per bulan untuk analitik dashboard. |
| *Belum ada* | `audit_logs` | **Tabel Baru (Fitur Blueprint):** Mencatat setiap aktivitas manipulasi data oleh admin (ubah harga, verifikasi bayar, potong deposit). |

---

## 4. Jawaban & Konfirmasi 10 Pertanyaan Bisnis (Blueprint Bab 17)

Berdasarkan keselarasan `PRD_Sewa_Kebaya.md` dan `blueprint_website_rental_kebaya.md`, berikut keputusan bisnis yang sudah disepakati untuk sistem ini:

1. **Skema Pembayaran:**
   - Mendukung **dua skema**: Pembayaran Penuh (100%) atau Bertahap (DP 30%/50% di awal, sisa pelunasan maksimal H-1 sebelum penyerahan busana).
2. **Penyerahan Barang:**
   - Mendukung **dua metode**: *Ambil di Toko/Butik* (Dalam Kota) dan *Kirim via Ekspedisi* (Luar Kota).
3. **Durasi Rental:**
   - Berlaku **per paket acara**:
     - Dalam Kota: Paket 3 Hari (H-1 Ambil, H Acara, H+1 Kembali).
     - Luar Kota: Paket 5 Hari (termasuk estimasi hari transit ekspedisi).
4. **Perhitungan Tanggal Pengembalian & Buffer:**
   - Hari pengembalian (H+1) adalah batas pengembalian fisik. Sistem menambahkan **H+2 sebagai Buffer Laundry & Perawatan** yang otomatis memblokir kalender sebelum busana dapat disewa kembali.
5. **Deposit & Jaminan Barang:**
   - Dalam Kota: Klien dapat memilih KTP Asli di butik ATAU Uang Deposit (Rp200.000 – Rp500.000).
   - Luar Kota: Wajib Uang Deposit Penuh. Uang deposit dikembalikan 1x24 jam setelah baju diterima dan lolos inspeksi.
6. **Kebijakan Denda & Kerusakan:**
   - Keterlambatan: Denda harian flat sesuai aturan butik.
   - Kerusakan ringan (payet lepas/noda cuci): Dipotong dari uang deposit.
   - Kerusakan berat/hilang: Klien wajib mengganti biaya perbaikan penuh atau senilai harga baju.
7. **Pengelolaan Stok & Ukuran:**
   - Setiap busana memiliki varian ukuran fisik (S, M, L, XL, atau Custom LD) dengan stok fisik terlacak per varian.
8. **Saluran Notifikasi & Komunikasi:**
   - Fase awal: Notifikasi otomatis WhatsApp menggunakan format pesan dinamis (*WhatsApp deep-link* / gateway) + Email transaksional.
9. **Struktur Pengguna Admin:**
   - Disiapkan untuk role `super_admin` (pemilik) dan `staff` (petugas fitting & inventory).
10. **Pelacakan & Analitik:**
    - Dashboard analitik internal berbasis data transaksi aktual database (bukan asumsi), didukung GA4 untuk traffic kunjungan web.

---

## 5. Checklist Kesiapan Eksekusi (Audit Checklist Sesuai Bab 16 Blueprint)

| Area | Komponen | Status Saat Ini | Kebutuhan Aksi Eksekusi |
| :--- | :--- | :--- | :--- |
| **Arsitektur** | Stack Pilihan | SPA React + Vite + Supabase (PostgreSQL) | Mempertahankan frontend React modern yang sudah ada, menyempurnakan skema Supabase agar selaras dengan tabel Blueprint. |
| **Frontend Klien** | Landing Page & Katalog | Sudah ada (`Home.jsx`, `Catalog.jsx`) | Penyesuaian filter varian dan badge stok dinamis. |
| **Frontend Klien** | Kalender 3-Hari / 5-Hari | Sudah ada (`RentalCalendar.jsx`) | Sinkronisasi dengan rule buffer laundry H+2 dan jam batas kembali. |
| **Frontend Klien** | Booking Fitting Mandiri | Sudah ada (`Fitting.jsx`) | Menjaga sinkronisasi slot sesi dan kuota tamu. |
| **Frontend Klien** | Guest Checkout | Sudah ada (`Checkout.jsx`) | Memastikan tanpa proses login wajib, menyimpan data pelanggan guest. |
| **Frontend Klien** | Tracking & Invoice | Menggunakan ID Pesanan biasa | **Perlu Upgrade:** Mengubah akses tracking menggunakan `tracking_token` acak kriptografis (`/track/:token`). |
| **Keuangan** | Multi-payment (DP & Lunas) | Masih tergabung dalam `orders.totals` | **Perlu Upgrade:** Menambahkan tabel `payments` untuk histori pelunasan terpisah. |
| **Keuangan** | Pencatatan Biaya (*Expenses*) | Belum ada | **Perlu Dibuat:** Modul Admin Pengeluaran Toko (laundry, operasional, dll). |
| **Keuangan** | Target Bulanan (*Targets*) | Belum ada | **Perlu Dibuat:** Modul Admin Target Bulanan & progress bar realisasi. |
| **Operasional** | Checklist Inspeksi & Refund Deposit | Sebagian di Admin | **Perlu Penyempurnaan:** Form checklist QC barang kembali dan upload bukti refund deposit. |
| **Keamanan** | Audit Logs & Status History | Belum ada | **Perlu Dibuat:** Tabel histori status pesanan & audit log tindakan staf admin. |

---

## 6. Rencana Tahapan Eksekusi Teknis (Roadmap Implementasi)

```mermaid
timeline
    title Roadmap Harmonisasi & Eksekusi AYDATTIRE
    Fase 1 : Migrasi & Normalisasi Skema Database Supabase : Tabel payments, invoices, expenses, targets, status_histories
    Fase 2 : Penyelarasan Alur Checkout & Tracking Token : Guest checkout tanpa auth, tracking token kriptografis, verifikasi WhatsApp
    Fase 3 : Penyempurnaan Logika Kalender & Inspeksi Barang : Lock H-1 s/d H+1 plus Buffer H+2, Form Checklist Pengembalian & Refund Deposit
    Fase 4 : Dashboard Admin Finansial & Analitik Lengkap : Modul Expenses, Target Bulanan, KPI Aktual, Laporan Profit Operasional
```

1. **Fase 1: Penyelarasan Database (Supabase SQL Migration)**
   - Perbarui skema tabel di `supabase/schema.sql` untuk menambahkan tabel `payments`, `invoices`, `booking_status_histories`, `expense_categories`, `expenses`, `monthly_targets`, dan `audit_logs`.
   - Pastikan RLS (*Row Level Security*) tetap aman untuk guest dan admin.

2. **Fase 2: Pembaruan Frontend Klien (Guest Flow & Token Tracking)**
   - Terapkan mekanisme URL pelacakan `/track/:token` yang aman tanpa mengekspos ID database.
   - Sempurnakan tampilan invoice digital yang siap cetak/unduh PDF.
   - Pastikan modul janji temu fitting (`/fitting`) tetap berjalan sinkron.

3. **Fase 3: Pembaruan Modul Operasional & Jaminan di Admin**
   - Perbarui halaman `AdminOrders.jsx` untuk mendukung transisi 10 status sewa dan 6 status pembayaran.
   - Lengkapi alur verifikasi pelunasan dan checklist pengembalian barang beserta pencairan jaminan deposit.

4. **Fase 4: Modul Keuangan & Dashboard Analitik (Expenses & Targets)**
   - Buat halaman Admin Pengeluaran (`AdminExpenses.jsx`) dan Target Bisnis (`AdminTargets.jsx`).
   - Sempurnakan `AdminDashboard.jsx` dengan KPI card aktual (pendapatan bersih, uang jaminan terpisah, pengeluaran riil, dan grafik tren performa).

---

> Dokumen ini adalah acuan resmi yang menyelaraskan PRD dan Blueprint. Setelah diverifikasi, eksekusi teknis dapat langsung dilanjutkan bertahap sesuai urutan pada Bagian 6.
