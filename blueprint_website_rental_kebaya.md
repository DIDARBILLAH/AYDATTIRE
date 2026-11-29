# Blueprint Website Rental Kebaya

## Dokumen acuan untuk mencocokkan dan mengembangkan website yang sudah ada

**Versi:** 1.0\
**Tanggal:** 28 November 2026\
**Tujuan:** Menjadi blueprint fungsional dan teknis untuk mengevaluasi
website rental kebaya yang sudah dibuat, tanpa mengharuskan pembangunan
ulang dari nol.

------------------------------------------------------------------------

# 1. Ringkasan konsep

Website ini merupakan sistem pemesanan dan manajemen bisnis rental
kebaya. Pelanggan dapat melihat katalog, memilih produk dan tanggal
sewa, melakukan checkout tanpa membuat akun, membayar secara online,
menerima invoice, serta melacak status pesanan melalui tautan khusus.

Pemilik atau staf rental menggunakan dashboard admin yang dilindungi
login untuk mengelola produk, stok, booking, pembayaran, pengembalian,
pengeluaran, target bisnis, dan analitik.

## Prinsip utama

-   **Pelanggan tidak perlu login atau registrasi.** Checkout
    menggunakan identitas kontak pelanggan.
-   **Admin wajib login.** Akses dashboard dan tindakan administratif
    harus dibatasi berdasarkan peran.
-   **Booking berbasis rentang tanggal.** Ketersediaan produk/varian
    dihitung berdasarkan tanggal sewa dan pengembalian.
-   **Pembayaran diverifikasi oleh backend.** Jangan mengandalkan
    halaman sukses di browser sebagai bukti pembayaran.
-   **Tracking menggunakan token acak.** Nomor booking saja tidak boleh
    menjadi akses ke data pesanan.
-   **Invoice dan notifikasi otomatis.** Kirim email dan, jika integrasi
    tersedia, WhatsApp.
-   **Dashboard berbasis data transaksi aktual.** Booking belum dibayar
    tidak dihitung sebagai uang masuk.
-   **Sistem harus dapat dicocokkan dengan project existing.**
    Pertahankan komponen yang sudah berfungsi dan tambahkan yang belum
    ada.

## Asumsi bisnis awal

Blueprint ini mengasumsikan satu bisnis rental kebaya dengan satu
pengelola atau beberapa staf. Jika nantinya menjadi marketplace banyak
pemilik rental atau multi-cabang, desain hak akses, inventori, dan
database perlu diperluas.

------------------------------------------------------------------------

# 2. Rekomendasi teknologi

  -----------------------------------------------------------------------
  Bagian                  Rekomendasi             Keterangan
  ----------------------- ----------------------- -----------------------
  Backend                 Laravel                 Routing, validasi,
                                                  autentikasi admin,
                                                  booking, pembayaran,
                                                  laporan

  Frontend                Laravel Blade           Halaman server-rendered
                                                  yang sederhana

  Styling                 Tailwind CSS            UI responsif

  Interaksi               Alpine.js               Modal, filter,
                                                  dropdown, interaksi
                                                  ringan

  Database                MySQL                   Data produk, pelanggan,
                                                  booking, pembayaran,
                                                  keuangan

  Grafik                  ApexCharts              Line, bar, pie/donut,
                                                  area, progress

  Payment gateway         Midtrans atau Xendit    Pilih salah satu
                                                  setelah mengecek biaya,
                                                  metode, dan dukungan

  Email                   SMTP atau layanan email Invoice dan notifikasi
                          transaksional           

  WhatsApp                WhatsApp Business       Notifikasi dan
                          Platform/provider resmi invoice/link tracking

  Analitik traffic        Google Analytics 4      Pengunjung, page views,
                                                  sumber traffic, event

  Version control         Git + GitHub            Riwayat kode dan
                                                  kolaborasi

  Hosting                 Shared hosting untuk    Pastikan mendukung
                          awal; VPS bila          versi PHP dan kebutuhan
                          kebutuhan meningkat     Laravel
  -----------------------------------------------------------------------

### Catatan pemilihan stack

Laravel + Blade + Tailwind + Alpine.js + MySQL sudah cukup untuk
aplikasi rental satu bisnis. Tidak wajib membuat frontend Next.js,
backend terpisah, microservices, atau REST API untuk semua fitur. API
dapat ditambahkan jika kelak dibutuhkan aplikasi mobile atau integrasi
eksternal khusus.

Periksa versi Laravel yang sesuai dengan versi PHP dan hosting sebelum
menetapkan versi framework. Jangan meng-upgrade project existing hanya
demi mengikuti versi terbaru tanpa menguji kompatibilitas.

------------------------------------------------------------------------

# 3. Peran pengguna dan hak akses

## 3.1 Pelanggan (guest)

Pelanggan tidak memiliki akun. Pelanggan dapat:

-   Melihat katalog dan detail kebaya.
-   Memilih ukuran/varian, jumlah, serta tanggal sewa.
-   Mengecek ketersediaan.
-   Mengisi nama, email, nomor WhatsApp, dan detail
    pengiriman/pengambilan.
-   Melakukan checkout dan pembayaran.
-   Menerima invoice dan notifikasi.
-   Melihat tracking menggunakan tautan token khusus.

Pelanggan tidak dapat membuka dashboard admin atau mengakses data
pelanggan lain.

## 3.2 Admin/staf

Admin atau staf login untuk:

-   Mengelola kategori, produk, foto, ukuran, warna, dan stok.
-   Mengelola booking dan jadwal penyewaan.
-   Melihat pembayaran dan status pelunasan.
-   Memperbarui status persiapan, pengiriman, penyewaan, dan
    pengembalian.
-   Mencatat pengeluaran dan bukti transaksi.
-   Mengatur target bulanan.
-   Melihat dashboard, analitik, dan laporan.
-   Mengelola pengaturan bisnis dan notifikasi.

Terapkan role/permission jika ada beberapa staf. Contoh: admin penuh,
staf booking, staf inventori, dan staf keuangan.

------------------------------------------------------------------------

# 4. Alur pelanggan (customer journey)

1.  Pelanggan membuka website.
2.  Pelanggan melihat katalog dan memilih kebaya.
3.  Pelanggan memilih ukuran/varian, jumlah, tanggal mulai dan tanggal
    selesai sewa.
4.  Backend memeriksa ketersediaan stok untuk rentang tanggal tersebut.
5.  Pelanggan mengisi identitas dan memilih metode penyerahan: ambil
    sendiri atau dikirim.
6.  Sistem menghitung biaya sewa, biaya pengiriman, uang jaminan (jika
    ada), diskon, dan total tagihan.
7.  Pelanggan memilih metode pembayaran dan menyelesaikan checkout.
8.  Sistem membuat booking dengan status menunggu pembayaran dan membuat
    instruksi pembayaran.
9.  Payment gateway mengirim notifikasi/webhook ke backend.
10. Backend memverifikasi notifikasi, memperbarui status pembayaran, dan
    mengonfirmasi booking sesuai aturan bisnis.
11. Sistem membuat/memperbarui invoice dan mengirim email serta WhatsApp
    jika terhubung.
12. Pelanggan membuka link tracking untuk melihat status dan riwayat
    pesanan.
13. Admin menyiapkan kebaya, menyerahkan/mengirim, memantau masa sewa,
    menerima pengembalian, dan menyelesaikan transaksi.

## 4.1 Informasi checkout

Field minimum yang disarankan:

-   Nama lengkap.
-   Email.
-   Nomor WhatsApp.
-   Metode penyerahan: pickup/delivery.
-   Alamat pengiriman jika memilih delivery.
-   Catatan pelanggan (opsional).
-   Tanggal mulai sewa.
-   Tanggal akhir sewa.
-   Produk, varian, dan jumlah.
-   Persetujuan syarat dan ketentuan rental.

Jangan meminta data yang tidak diperlukan. Tampilkan kebijakan
pembatalan, keterlambatan, kerusakan, uang jaminan, dan pengembalian
sebelum pelanggan membayar.

------------------------------------------------------------------------

# 5. Alur booking, stok, dan pembayaran

## 5.1 Booking dan ketersediaan

Ketersediaan harus dihitung per varian (misalnya produk + ukuran +
warna), bukan hanya berdasarkan jumlah stok total produk.

Contoh: - Stok kebaya ukuran M: 3 unit. - Booking aktif tanggal 10--12:
2 unit. - Untuk tanggal yang bertumpang tindih, stok tersedia maksimal 1
unit.

Gunakan aturan overlap tanggal yang konsisten. Contoh umum: dua periode
bertumpang tindih jika `existing_start < requested_end` dan
`existing_end > requested_start`. Tentukan dengan jelas apakah tanggal
pengembalian dianggap hari yang masih diblokir atau hari barang sudah
tersedia kembali.

## 5.2 Penahanan stok sementara

Saat pelanggan memulai checkout, sistem dapat menahan stok selama
periode singkat (misalnya 10--15 menit). Jika pembayaran tidak selesai
sampai batas waktu, booking kedaluwarsa dan stok dilepas kembali.

Hal yang perlu diterapkan: - Buat booking dan item dalam database
transaction. - Gunakan row locking atau strategi konkurensi yang sesuai
agar dua pelanggan tidak mengambil stok terakhir bersamaan. - Simpan
`expired_at`. - Jalankan scheduler/queue untuk menandai booking
kedaluwarsa. - Jangan mengunci stok selamanya untuk booking yang belum
dibayar.

## 5.3 Jenis pembayaran

Sistem dapat mendukung: - Pembayaran penuh di awal. - DP dan
pelunasan. - Pembayaran setelah admin mengonfirmasi (jika model bisnis
mengharuskannya).

Jika mendukung DP: - Simpan nilai total tagihan. - Simpan
persentase/nilai DP dan sisa pelunasan. - Catat setiap pembayaran
sebagai transaksi terpisah. - Status pembayaran booking menjadi
`partial` sampai lunas. - Uang jaminan/deposit barang harus dibedakan
dari pendapatan rental.

## 5.4 Verifikasi pembayaran

-   Gunakan webhook/callback resmi dari payment gateway.
-   Verifikasi signature/token dan status transaksi sesuai dokumentasi
    provider.
-   Pastikan pemrosesan webhook idempotent: notifikasi berulang tidak
    membuat pembayaran ganda.
-   Simpan reference ID dan respons gateway yang aman.
-   Jangan pernah mempercayai query string atau halaman redirect browser
    sebagai bukti pembayaran.
-   Sediakan rekonsiliasi/manual review jika pembayaran tertunda atau
    status gateway tidak jelas.

------------------------------------------------------------------------

# 6. Status booking dan pembayaran

Pisahkan status booking dari status pembayaran karena keduanya
menggambarkan proses yang berbeda.

## 6.1 Status booking yang disarankan

  Status               Makna
  -------------------- -----------------------------------------------------
  `pending_payment`    Menunggu pembayaran
  `confirmed`          Pembayaran/booking telah memenuhi syarat konfirmasi
  `preparing`          Kebaya sedang disiapkan
  `ready_for_pickup`   Siap diambil pelanggan
  `shipped`            Kebaya sedang dikirim
  `rented`             Kebaya sedang dalam masa sewa
  `return_process`     Pengembalian sedang diproses
  `completed`          Pengembalian selesai dan transaksi ditutup
  `cancelled`          Booking dibatalkan
  `expired`            Batas pembayaran habis

Sesuaikan transisi status dengan kebijakan bisnis. Contohnya, booking DP
mungkin bisa dikonfirmasi setelah DP minimum diterima, sementara
pelunasan ditagihkan sebelum barang diserahkan.

## 6.2 Status pembayaran yang disarankan

  Status                 Makna
  ---------------------- -------------------------------
  `unpaid`               Belum ada pembayaran berhasil
  `partial`              Sudah membayar sebagian/DP
  `paid`                 Sudah lunas
  `failed`               Pembayaran gagal
  `refunded`             Dana telah dikembalikan
  `partially_refunded`   Sebagian dana dikembalikan

Status payment gateway per transaksi juga perlu disimpan terpisah jika
diperlukan, misalnya pending, settlement, capture, expire, cancel, atau
deny sesuai provider.

------------------------------------------------------------------------

# 7. Invoice, notifikasi, dan tracking

## 7.1 Invoice

Invoice minimal memuat: - Nama dan identitas bisnis. - Nomor invoice
unik. - Nomor booking. - Nama dan kontak pelanggan. - Daftar kebaya,
varian, jumlah, dan harga. - Tanggal mulai dan selesai sewa. - Biaya
tambahan/pengiriman. - Uang jaminan jika ada. - Total tagihan. -
Pembayaran yang sudah diterima. - Sisa tagihan. - Status pembayaran. -
Syarat rental dan kontak bisnis.

Invoice dapat dibuat sebagai PDF dan/atau halaman web yang dapat
dicetak. Simpan snapshot data transaksi agar perubahan harga atau nama
produk tidak mengubah invoice lama.

## 7.2 Notifikasi

Kirim notifikasi pada peristiwa penting: - Booking berhasil dibuat. -
Instruksi pembayaran tersedia. - Pembayaran berhasil. - Pembayaran
gagal/kedaluwarsa. - Booking dikonfirmasi. - Kebaya siap diambil atau
dikirim. - Pengingat tanggal pengembalian. - Pelunasan diterima. -
Pengembalian selesai.

Email dapat menggunakan SMTP atau layanan email transaksional. WhatsApp
otomatis memerlukan WhatsApp Business Platform atau provider resmi,
template/persetujuan yang sesuai, dan biaya yang mengikuti provider.
Sediakan fallback jika pengiriman notifikasi gagal.

## 7.3 Tracking pesanan

Contoh URL: `https://domainanda.com/track/{tracking_token}`

Gunakan token acak kriptografis dengan entropi tinggi, bukan ID database
atau nomor booking yang mudah ditebak. Simpan token secara aman
(idealnya hash token di database) dan sediakan cara regenerasi/revoke
bila link bocor.

Halaman tracking menampilkan: - Kode booking. - Ringkasan pesanan. -
Tanggal sewa. - Status pembayaran. - Status booking. - Riwayat status
dan waktu perubahan. - Link invoice. - Kontak bisnis untuk bantuan.

Jangan menampilkan data sensitif yang tidak diperlukan pada halaman
publik.

------------------------------------------------------------------------

# 8. Struktur database yang disarankan

Berikut rancangan konseptual tabel. Sesuaikan tipe data, panjang field,
index, foreign key, dan konvensi timestamp dengan project Laravel yang
ada.

## 8.1 Tabel inti

### `users` --- akun admin/staf

  Field                    Tipe konseptual   Keterangan
  ------------------------ ----------------- ------------------------------
  id                       BIGINT            Primary key
  name                     VARCHAR           Nama admin/staf
  email                    VARCHAR UNIQUE    Email login
  password                 VARCHAR           Password hash
  role                     VARCHAR/ENUM      admin, staff, atau role lain
  created_at, updated_at   TIMESTAMP         Timestamp

### `categories` --- kategori kebaya

  Field                    Tipe konseptual
  ------------------------ ------------------
  id                       BIGINT
  name                     VARCHAR
  slug                     VARCHAR UNIQUE
  description              TEXT nullable
  image                    VARCHAR nullable
  is_active                BOOLEAN
  created_at, updated_at   TIMESTAMP

### `products` --- produk kebaya

  Field                    Tipe konseptual   Keterangan
  ------------------------ ----------------- -------------------------------------
  id                       BIGINT            Primary key
  category_id              BIGINT FK         Kategori
  name                     VARCHAR           Nama kebaya
  slug                     VARCHAR UNIQUE    URL produk
  description              TEXT              Deskripsi
  rental_price             DECIMAL           Harga sewa
  deposit_amount           DECIMAL           Uang jaminan barang, jika ada
  status                   VARCHAR/ENUM      active, inactive, maintenance, dll.
  created_at, updated_at   TIMESTAMP         Timestamp

### `product_images` --- foto produk

  Field                    Tipe konseptual
  ------------------------ ------------------
  id                       BIGINT
  product_id               BIGINT FK
  image_path               VARCHAR
  is_primary               BOOLEAN
  sort_order               INTEGER nullable
  created_at, updated_at   TIMESTAMP

### `product_variants` --- ukuran, warna, dan stok

  Field                    Tipe konseptual
  ------------------------ -----------------
  id                       BIGINT
  product_id               BIGINT FK
  size                     VARCHAR
  color                    VARCHAR
  stock_quantity           INTEGER
  is_active                BOOLEAN
  created_at, updated_at   TIMESTAMP

Jika satu produk memiliki stok fisik berbeda untuk setiap ukuran/warna,
varian menjadi unit inventori yang dihitung ketersediaannya.

### `customers` --- data kontak pelanggan guest

  Field                    Tipe konseptual
  ------------------------ -----------------
  id                       BIGINT
  name                     VARCHAR
  email                    VARCHAR
  phone                    VARCHAR
  created_at, updated_at   TIMESTAMP

Tidak ada password atau proses login pelanggan. Data pelanggan disimpan
untuk kebutuhan transaksi dan layanan.

### `bookings` --- transaksi pemesanan

  Field                    Tipe konseptual      Keterangan
  ------------------------ -------------------- ------------------------------------
  id                       BIGINT               Primary key
  customer_id              BIGINT FK            Pelanggan
  booking_code             VARCHAR UNIQUE       Kode yang mudah dibaca
  tracking_token_hash      VARCHAR UNIQUE       Hash token tracking
  rental_start_date        DATE                 Mulai sewa
  rental_end_date          DATE                 Akhir sewa
  delivery_method          VARCHAR/ENUM         pickup/delivery
  delivery_address         TEXT nullable        Alamat jika dikirim
  subtotal                 DECIMAL              Subtotal sewa
  delivery_fee             DECIMAL              Biaya kirim
  deposit_total            DECIMAL              Uang jaminan
  discount                 DECIMAL              Diskon
  total_amount             DECIMAL              Total tagihan sesuai aturan bisnis
  payment_type             VARCHAR/ENUM         full_payment/down_payment
  status                   VARCHAR/ENUM         Status booking
  payment_status           VARCHAR/ENUM         Status pembayaran agregat
  notes                    TEXT nullable        Catatan
  expired_at               TIMESTAMP nullable   Batas waktu pembayaran
  created_at, updated_at   TIMESTAMP            Timestamp

Pastikan definisi `total_amount` jelas: apakah termasuk deposit dan
biaya pengiriman atau tidak. Simpan komponen nominal secara terpisah
agar laporan pendapatan tidak salah hitung.

### `booking_items` --- snapshot item pesanan

  Field                    Tipe konseptual
  ------------------------ --------------------
  id                       BIGINT
  booking_id               BIGINT FK
  product_variant_id       BIGINT FK nullable
  product_name             VARCHAR
  size                     VARCHAR
  color                    VARCHAR
  quantity                 INTEGER
  rental_price             DECIMAL
  deposit_amount           DECIMAL
  subtotal                 DECIMAL
  created_at, updated_at   TIMESTAMP

Simpan snapshot nama, ukuran, warna, dan harga agar histori transaksi
tetap akurat walaupun data produk berubah.

### `payments` --- pembayaran per transaksi

  Field                    Tipe konseptual
  ------------------------ --------------------
  id                       BIGINT
  booking_id               BIGINT FK
  payment_reference        VARCHAR nullable
  gateway_transaction_id   VARCHAR nullable
  payment_method           VARCHAR
  amount                   DECIMAL
  payment_type             VARCHAR/ENUM
  status                   VARCHAR
  paid_at                  TIMESTAMP nullable
  gateway_response         JSON nullable
  created_at, updated_at   TIMESTAMP

Satu booking dapat memiliki beberapa pembayaran, misalnya DP lalu
pelunasan. Hindari menyimpan data kartu atau kredensial pembayaran
sensitif.

### `invoices` --- invoice

  Field                    Tipe konseptual
  ------------------------ ------------------
  id                       BIGINT
  booking_id               BIGINT FK
  invoice_number           VARCHAR UNIQUE
  invoice_file             VARCHAR nullable
  issued_at                TIMESTAMP
  created_at, updated_at   TIMESTAMP

### `booking_status_histories` --- histori status

  Field         Tipe konseptual
  ------------- --------------------
  id            BIGINT
  booking_id    BIGINT FK
  status        VARCHAR
  description   TEXT nullable
  changed_by    BIGINT FK nullable
  created_at    TIMESTAMP

## 8.2 Tabel tambahan keuangan dan analitik

### `expense_categories` --- kategori pengeluaran

  Field                    Tipe konseptual
  ------------------------ -----------------
  id                       BIGINT
  name                     VARCHAR
  description              TEXT nullable
  is_active                BOOLEAN
  created_at, updated_at   TIMESTAMP

Contoh kategori: laundry, operasional, pembelian stok, perlengkapan,
marketing, transportasi, dan lainnya.

### `expenses` --- pengeluaran bisnis

  Field                    Tipe konseptual
  ------------------------ ------------------
  id                       BIGINT
  category_id              BIGINT FK
  amount                   DECIMAL
  expense_date             DATE
  description              TEXT
  receipt_image            VARCHAR nullable
  created_by               BIGINT FK
  created_at, updated_at   TIMESTAMP

### `monthly_targets` --- target bulanan

  Field                    Tipe konseptual
  ------------------------ -----------------
  id                       BIGINT
  month                    TINYINT
  year                     SMALLINT
  revenue_target           DECIMAL
  booking_target           INTEGER
  customer_target          INTEGER
  profit_target            DECIMAL
  created_at, updated_at   TIMESTAMP

Tambahkan unique constraint pada kombinasi `month` dan `year` jika hanya
ada satu set target per bulan.

### `inventory_movements` --- pergerakan inventori

  Field                    Tipe konseptual
  ------------------------ --------------------
  id                       BIGINT
  product_variant_id       BIGINT FK
  booking_id               BIGINT FK nullable
  movement_type            VARCHAR
  quantity                 INTEGER
  movement_date            DATETIME
  notes                    TEXT nullable
  created_by               BIGINT FK nullable
  created_at, updated_at   TIMESTAMP

Jenis pergerakan yang dapat digunakan: - `stock_in`: stok baru masuk. -
`rental_out`: barang keluar untuk disewa. - `return_in`: barang
dikembalikan. - `maintenance`: barang masuk perawatan. -
`stock_adjustment`: koreksi stok.

Tentukan apakah tabel ini mencatat pergerakan fisik aktual, reservasi,
atau keduanya. Jangan sampai satu booking mengurangi stok dua kali.

### `audit_logs` --- aktivitas admin

  Field         Tipe konseptual
  ------------- --------------------
  id            BIGINT
  user_id       BIGINT FK nullable
  action        VARCHAR
  entity_type   VARCHAR
  entity_id     BIGINT nullable
  description   TEXT nullable
  ip_address    VARCHAR nullable
  created_at    TIMESTAMP

Audit log berguna untuk mengetahui siapa yang mengubah status, harga,
stok, atau transaksi.

## 8.3 Relasi utama

-   `categories` 1 --- N `products`
-   `products` 1 --- N `product_images`
-   `products` 1 --- N `product_variants`
-   `customers` 1 --- N `bookings`
-   `bookings` 1 --- N `booking_items`
-   `bookings` 1 --- N `payments`
-   `bookings` 1 --- 1 `invoices` (invoice utama; dapat diperluas jika
    ada invoice revisi)
-   `bookings` 1 --- N `booking_status_histories`
-   `expense_categories` 1 --- N `expenses`
-   `product_variants` 1 --- N `inventory_movements`

------------------------------------------------------------------------

# 9. Struktur folder Laravel

Contoh struktur yang dapat dijadikan acuan. Jangan memindahkan atau
menggandakan file existing sebelum memeriksa struktur project saat ini.

``` text
rental-kebaya/
├── app/
│   ├── Http/
│   │   ├── Controllers/
│   │   │   ├── Frontend/
│   │   │   │   ├── HomeController.php
│   │   │   │   ├── ProductController.php
│   │   │   │   ├── CheckoutController.php
│   │   │   │   ├── PaymentController.php
│   │   │   │   └── TrackingController.php
│   │   │   └── Admin/
│   │   │       ├── DashboardController.php
│   │   │       ├── ProductController.php
│   │   │       ├── CategoryController.php
│   │   │       ├── BookingController.php
│   │   │       ├── PaymentController.php
│   │   │       ├── ExpenseController.php
│   │   │       ├── TargetController.php
│   │   │       └── ReportController.php
│   │   └── Middleware/
│   ├── Models/
│   ├── Services/
│   │   ├── AvailabilityService.php
│   │   ├── BookingService.php
│   │   ├── PaymentService.php
│   │   ├── InvoiceService.php
│   │   └── NotificationService.php
│   ├── Jobs/
│   │   ├── SendInvoiceJob.php
│   │   └── ExpireBookingJob.php
│   └── Notifications/
├── database/
│   ├── migrations/
│   ├── seeders/
│   └── factories/
├── resources/
│   └── views/
│       ├── frontend/
│       │   ├── home.blade.php
│       │   ├── products/
│       │   ├── checkout/
│       │   ├── payment/
│       │   ├── tracking/
│       │   └── invoice/
│       ├── admin/
│       │   ├── dashboard/
│       │   ├── products/
│       │   ├── categories/
│       │   ├── bookings/
│       │   ├── payments/
│       │   ├── expenses/
│       │   ├── targets/
│       │   └── reports/
│       └── layouts/
├── routes/
│   ├── web.php
│   └── api.php
└── storage/
```

Nama dan lokasi file dapat disesuaikan. Untuk aplikasi Laravel
sederhana, controller dapat tetap digunakan tanpa membuat service untuk
setiap fitur; service layer disarankan terutama untuk logika booking,
ketersediaan, pembayaran, dan invoice yang kompleks.

------------------------------------------------------------------------

# 10. Struktur halaman dan route

## 10.1 Halaman pelanggan

  Halaman         Route contoh                Fungsi
  --------------- --------------------------- --------------------------------------
  Beranda         `/`                         Informasi bisnis dan produk unggulan
  Katalog         `/katalog`                  Daftar kebaya
  Detail produk   `/katalog/{slug}`           Foto, deskripsi, harga, varian
  Checkout        `/checkout`                 Form pemesanan guest
  Pembayaran      `/payment/{booking_code}`   Instruksi/status pembayaran
  Tracking        `/track/{token}`            Status dan histori booking
  Invoice         `/invoice/{token}`          Melihat/mencetak invoice
  Tentang         `/tentang-kami`             Profil bisnis
  Kontak          `/kontak`                   Informasi kontak

## 10.2 Halaman admin

  Halaman       Route contoh          Fungsi
  ------------- --------------------- ----------------------------------
  Login         `/admin/login`        Autentikasi admin
  Dashboard     `/admin/dashboard`    Ringkasan dan analitik
  Produk        `/admin/products`     CRUD produk
  Kategori      `/admin/categories`   CRUD kategori
  Varian/stok   `/admin/variants`     Ukuran, warna, stok
  Booking       `/admin/bookings`     Daftar dan detail booking
  Pembayaran    `/admin/payments`     Riwayat pembayaran
  Pengeluaran   `/admin/expenses`     Catatan biaya
  Target        `/admin/targets`      Target bulanan
  Laporan       `/admin/reports`      Laporan keuangan dan operasional
  Pengaturan    `/admin/settings`     Profil, kontak, kebijakan

## 10.3 Contoh route Laravel

``` php
use App\Http\Controllers\Frontend\HomeController;
use App\Http\Controllers\Frontend\ProductController;
use App\Http\Controllers\Frontend\CheckoutController;
use App\Http\Controllers\Frontend\PaymentController;
use App\Http\Controllers\Frontend\TrackingController;

// Public pages
Route::get('/', [HomeController::class, 'index']);
Route::get('/katalog', [ProductController::class, 'index']);
Route::get('/katalog/{slug}', [ProductController::class, 'show']);

// Guest checkout
Route::get('/checkout', [CheckoutController::class, 'index']);
Route::post('/checkout', [CheckoutController::class, 'store']);

// Payment page
Route::get('/payment/{booking_code}', [PaymentController::class, 'show']);

// Tracking and invoice
Route::get('/track/{token}', [TrackingController::class, 'show']);
Route::get('/invoice/{token}', [TrackingController::class, 'invoice']);

// Payment webhook: public endpoint, but verify gateway signature.
// Define the exact route/middleware according to the chosen provider.
```

Seluruh route admin harus berada dalam middleware autentikasi dan
otorisasi. Endpoint webhook tidak menggunakan login pelanggan, tetapi
wajib melakukan verifikasi signature dan validasi status dari payment
gateway.

------------------------------------------------------------------------

# 11. Dashboard admin dan business analytics

Dashboard yang diminta bukan hanya panel CRUD, tetapi juga ringkasan
performa bisnis. Gunakan desain yang bersih, mudah dibaca, responsif,
dan memiliki filter periode.

## 11.1 Filter periode

Sediakan filter: - Hari ini. - 7 hari terakhir. - 30 hari terakhir. -
Bulan ini. - Bulan lalu. - 3 bulan. - 6 bulan. - Tahun ini. - Rentang
tanggal kustom.

Semua KPI dan grafik harus mengikuti filter yang dipilih. Perbandingan
periode sebelumnya harus menggunakan rentang waktu yang setara.

## 11.2 KPI cards

Kartu ringkasan yang disarankan:

  -----------------------------------------------------------------------
  KPI                                 Definisi
  ----------------------------------- -----------------------------------
  Pendapatan diterima                 Pembayaran rental yang benar-benar
                                      berhasil diterima dalam periode

  Pengeluaran                         Pengeluaran yang tercatat dalam
                                      periode

  Laba operasional sederhana          Pendapatan yang diakui dikurangi
                                      biaya operasional yang dicatat

  Jumlah booking                      Booking sesuai kriteria periode dan
                                      status yang dijelaskan

  Booking aktif                       Booking yang masih berjalan

  Pelanggan baru                      Pelanggan pertama kali bertransaksi
                                      dalam periode

  Kebaya sedang disewa                Unit fisik yang sedang berada di
                                      pelanggan

  Booking menunggu pembayaran         Booking yang belum menerima
                                      pembayaran

  Tagihan tersisa                     Nilai pelunasan yang belum dibayar

  Pembatalan                          Jumlah booking
                                      dibatalkan/kedaluwarsa
  -----------------------------------------------------------------------

Setiap kartu sebaiknya menampilkan nilai, perubahan dibanding periode
sebelumnya, dan label definisi agar tidak menyesatkan.

## 11.3 Grafik pendapatan dan pengeluaran

Gunakan line chart atau area chart: - Pendapatan per
hari/minggu/bulan. - Pengeluaran per hari/minggu/bulan. - Perbandingan
pendapatan dan pengeluaran. - Perbandingan dengan periode sebelumnya.

## 11.4 Grafik booking dan penyewaan

Gunakan bar chart: - Jumlah booking per bulan. - Booking berhasil,
pending, batal, dan kedaluwarsa. - Jumlah unit kebaya keluar dan
kembali. - Penyewaan aktif berdasarkan periode.

Pastikan definisi booking "berhasil" konsisten, misalnya booking yang
sudah menerima pembayaran minimum sesuai kebijakan.

## 11.5 Analisis produk

Tampilkan: - Produk paling sering disewa. - Produk paling jarang
disewa. - Pendapatan rental per produk. - Ukuran/warna yang paling
banyak dipilih. - Tingkat pemanfaatan stok (utilization). - Produk yang
sedang tersedia. - Produk yang sedang disewa atau dalam perawatan.

Grafik dapat berupa bar chart untuk produk terlaris dan tabel ranking
untuk detail.

## 11.6 Analisis pengeluaran

Kategori pengeluaran yang disarankan: - Laundry/dry cleaning. -
Operasional (listrik, air, internet). - Pembelian kebaya/stok. -
Perlengkapan dan packaging. - Marketing/iklan. -
Transportasi/pengiriman. - Perawatan/perbaikan. - Lainnya.

Tampilkan: - Total pengeluaran per kategori. - Tren pengeluaran
bulanan. - Daftar transaksi pengeluaran. - Bukti pengeluaran. -
Perbandingan dengan bulan sebelumnya.

Gunakan pie/donut chart untuk komposisi kategori dan bar/line chart
untuk tren waktu.

## 11.7 Target dan pencapaian bisnis

Admin dapat menetapkan target bulanan: - Target pendapatan. - Target
jumlah booking. - Target pelanggan baru. - Target laba operasional.

Tampilkan nilai target, realisasi, persentase pencapaian, dan selisih.
Target harus dapat diubah oleh admin yang berwenang.

## 11.8 Traffic website

Gunakan Google Analytics 4 untuk mengukur: - Pengguna/pengunjung. - Page
views. - Sumber traffic (organic search, social, referral, direct). -
Halaman paling banyak dilihat. - Produk paling banyak dilihat. -
Perangkat (mobile/desktop). - Event `view_item`, `begin_checkout`, dan
`purchase` jika implementasi e-commerce tracking sudah benar.

Metrik traffic harus dibedakan dari transaksi rental. Pengunjung website
bukan pelanggan, dan checkout dimulai bukan berarti booking dibayar.

Conversion rate harus memiliki definisi yang jelas, misalnya booking
berbayar dibagi pengguna unik pada periode yang sama. Hindari mencampur
angka GA4 dengan transaksi database tanpa memperhatikan perbedaan
consent, atribusi, dan zona waktu.

## 11.9 Tabel aktivitas terbaru

Dashboard juga sebaiknya memiliki tabel: - Booking terbaru. - Pembayaran
terbaru. - Pengembalian yang perlu diproses. - Tagihan yang belum
lunas. - Pengeluaran terbaru.

Sediakan tautan ke halaman detail masing-masing transaksi.

------------------------------------------------------------------------

# 12. Perhitungan bisnis dan akuntansi sederhana

Bagian ini sangat penting agar dashboard tidak menghasilkan angka yang
salah.

## 12.1 Bedakan metrik berikut

-   **Nilai booking:** total nilai pesanan yang dibuat.
-   **Uang diterima:** pembayaran sukses yang benar-benar masuk.
-   **Pendapatan rental:** nilai jasa sewa yang diakui sesuai kebijakan
    akuntansi bisnis.
-   **Uang jaminan:** kewajiban yang berpotensi dikembalikan, bukan
    otomatis pendapatan.
-   **Pengeluaran:** biaya yang dicatat.
-   **Pembelian aset/stok:** jangan otomatis dianggap biaya operasional
    seluruhnya tanpa kebijakan pencatatan yang tepat.
-   **Refund:** kurangi penerimaan/pendapatan sesuai konteks transaksi.
-   **Piutang/pelunasan:** tagihan yang masih harus dibayar pelanggan.

Untuk dashboard operasional awal, boleh tampilkan "selisih penerimaan
dan pengeluaran tercatat", tetapi beri label yang tepat dan jangan
menyebutnya laba bersih jika pajak, penyusutan, biaya lain, atau
pengakuan pendapatan belum dihitung.

## 12.2 Contoh ringkasan transaksi

Contoh simulasi: - Total nilai rental: Rp500.000. - Deposit/jaminan:
Rp100.000. - DP diterima: Rp250.000. - Sisa pembayaran: Rp250.000.

Jangan menghitung deposit sebagai pendapatan rental. Jangan menganggap
seluruh Rp500.000 sudah diterima jika baru DP Rp250.000.

------------------------------------------------------------------------

# 13. Keamanan, privasi, dan keandalan

Checklist teknis:

-   Password admin disimpan menggunakan hashing bawaan Laravel.
-   Lindungi seluruh route admin dengan middleware.
-   Gunakan CSRF protection pada form.
-   Validasi dan sanitasi input.
-   Batasi tipe dan ukuran file upload.
-   Simpan file privat di lokasi yang tidak bisa diakses publik bila
    berisi dokumen sensitif.
-   Gunakan HTTPS.
-   Tracking menggunakan token acak yang tidak mudah ditebak.
-   Jangan tampilkan email, nomor telepon, alamat, atau data pelanggan
    secara berlebihan di halaman tracking.
-   Verifikasi webhook payment gateway.
-   Terapkan idempotency untuk webhook dan proses pembayaran.
-   Gunakan database transaction saat membuat booking dan mengalokasikan
    stok.
-   Gunakan locking untuk mencegah double booking.
-   Catat audit log untuk perubahan penting oleh admin.
-   Backup database dan file secara berkala.
-   Simpan secret/API key di environment variables, jangan di GitHub.
-   Batasi percobaan login admin dan gunakan password kuat.
-   Tetapkan kebijakan retensi dan penghapusan data pelanggan.

------------------------------------------------------------------------

# 14. Deployment dan biaya operasional

Estimasi awal untuk satu website skala kecil, bukan penawaran harga
provider:

  -----------------------------------------------------------------------
  Komponen                                                 Estimasi biaya
  ------------------------------ ----------------------------------------
  Domain `.com`                          sekitar Rp180.000--250.000/tahun

  Shared hosting                         sekitar Rp400.000--800.000/tahun

  MySQL                                   biasanya termasuk paket hosting

  SSL                                              sering tersedia gratis

  Email                             dapat mulai dari SMTP/provider dengan
                                      kuota gratis; paket berbayar sesuai
                                                                   volume

  WhatsApp API                       mengikuti provider, jenis pesan, dan
                                                                   volume

  Payment gateway                   biaya per transaksi sesuai metode dan
                                                                 provider

  Backup tambahan                               tergantung paket/provider
  -----------------------------------------------------------------------

Estimasi domain + hosting dasar: sekitar Rp580.000--1.050.000 per tahun.
Harga harus dicek kembali saat pembelian/perpanjangan. Belum termasuk
biaya developer, layanan WhatsApp, payment gateway, email berbayar,
pajak, atau layanan tambahan.

Sebelum memilih hosting, pastikan: - Versi PHP sesuai dengan versi
Laravel. - Composer/deployment dapat dilakukan. - Database MySQL
tersedia. - Cron job/scheduler tersedia. - Queue worker dapat dijalankan
atau ada pendekatan yang cocok. - Storage permission dan symbolic link
dapat dikonfigurasi. - HTTPS dan backup tersedia.

------------------------------------------------------------------------

# 15. Urutan implementasi

Kerjakan bertahap dan uji setiap tahap sebelum lanjut.

  -----------------------------------------------------------------------
  Tahap                   Pekerjaan               Hasil
  ----------------------- ----------------------- -----------------------
  1                       Audit project existing  Daftar file, stack,
                                                  route, database, dan
                                                  fitur yang sudah ada

  2                       Review desain database  ERD dan daftar
                                                  migration yang perlu
                                                  ditambah/diubah

  3                       Master data             CRUD kategori, produk,
                                                  foto, varian, dan stok

  4                       Availability            Pengecekan stok
                                                  berdasarkan tanggal

  5                       Guest checkout          Form checkout tanpa
                                                  akun

  6                       Booking                 Pembuatan booking dan
                                                  penahanan stok

  7                       Payment                 Payment gateway dan
                                                  webhook

  8                       Invoice                 PDF/halaman invoice

  9                       Notification            Email dan WhatsApp

  10                      Tracking                Token tracking dan
                                                  histori status

  11                      Admin operations        Pengelolaan booking,
                                                  pengiriman, dan
                                                  pengembalian

  12                      Finance                 Pengeluaran dan target
                                                  bulanan

  13                      Dashboard analytics     KPI, grafik, laporan,
                                                  dan traffic

  14                      Testing                 Keamanan, stok
                                                  bersamaan, payment, dan
                                                  alur lengkap

  15                      Deployment              Hosting, domain, HTTPS,
                                                  backup, monitoring
  -----------------------------------------------------------------------

## Checklist implementasi

-   [ ] Audit project existing.
-   [ ] Cocokkan tabel database existing dengan blueprint.
-   [ ] Cocokkan halaman dan route existing.
-   [ ] Implementasi CRUD produk dan kategori.
-   [ ] Implementasi varian dan stok.
-   [ ] Implementasi pengecekan ketersediaan berdasarkan tanggal.
-   [ ] Implementasi guest checkout.
-   [ ] Implementasi booking dan expiry.
-   [ ] Integrasi payment gateway.
-   [ ] Implementasi webhook yang aman.
-   [ ] Implementasi invoice.
-   [ ] Integrasi email.
-   [ ] Integrasi WhatsApp jika diperlukan.
-   [ ] Implementasi tracking token.
-   [ ] Implementasi dashboard admin.
-   [ ] Implementasi pengeluaran dan target.
-   [ ] Implementasi grafik dan laporan.
-   [ ] Integrasi Google Analytics 4.
-   [ ] Uji seluruh alur dari katalog sampai pengembalian.
-   [ ] Siapkan backup dan deployment.

------------------------------------------------------------------------

# 16. Daftar pemeriksaan saat mencocokkan dengan website existing

Gunakan tabel berikut ketika mengaudit website yang sudah dibuat. Isi
kolom status dengan `Sudah ada`, `Belum ada`, `Perlu diperbaiki`, atau
`Tidak diperlukan`.

  Area           Komponen yang diperiksa         Status   Catatan
  -------------- ------------------------------- -------- ---------
  Teknologi      Framework dan versi                      
  Teknologi      Versi PHP dan database                   
  Frontend       Landing page                             
  Frontend       Katalog dan detail produk                
  Frontend       Filter kategori/ukuran                   
  Booking        Pemilihan tanggal sewa                   
  Booking        Cek ketersediaan stok                    
  Checkout       Guest checkout                           
  Checkout       Data kontak pelanggan                    
  Payment        Payment gateway                          
  Payment        Webhook verification                     
  Invoice        Generate invoice                         
  Notification   Email otomatis                           
  Notification   WhatsApp otomatis                        
  Tracking       Tracking token                           
  Tracking       Riwayat status                           
  Admin          Login dan role                           
  Admin          CRUD produk/kategori                     
  Admin          Kelola booking                           
  Admin          Kelola pengembalian                      
  Finance        Catat pengeluaran                        
  Finance        Target bulanan                           
  Analytics      KPI dashboard                            
  Analytics      Grafik pendapatan/pengeluaran            
  Analytics      Grafik booking                           
  Analytics      Produk terlaris                          
  Analytics      Traffic website                          
  Security       HTTPS, validasi, dan CSRF                
  Security       Backup dan audit log                     

------------------------------------------------------------------------

# 17. Informasi yang perlu dikonfirmasi sebelum implementasi final

Beberapa keputusan bisnis masih perlu dipastikan. Jangan mengunci desain
final sebelum keputusan ini jelas:

1.  **Pembayaran:** bayar penuh, DP + pelunasan, atau bayar setelah
    admin mengonfirmasi?
2.  **Penyerahan barang:** ambil sendiri, dikirim, atau keduanya?
3.  **Durasi rental:** apakah harga berlaku per hari, per paket, atau
    per acara?
4.  **Tanggal pengembalian:** apakah tanggal akhir sewa masih dihitung
    sebagai hari pemakaian?
5.  **Deposit/jaminan:** apakah pelanggan membayar uang jaminan yang
    dikembalikan setelah barang aman?
6.  **Denda:** bagaimana aturan keterlambatan atau kerusakan?
7.  **Stok:** apakah setiap kebaya memiliki ukuran/warna dan unit fisik
    yang dapat dilacak?
8.  **Notifikasi:** apakah email wajib, WhatsApp wajib, atau email
    dahulu?
9.  **Admin:** hanya satu pemilik atau ada staf dengan hak akses
    berbeda?
10. **Traffic:** apakah cukup memakai GA4 atau membutuhkan analitik
    internal tambahan?

------------------------------------------------------------------------

# 18. Rekomendasi akhir

Untuk tahap awal, bangun sistem sebagai aplikasi monolitik Laravel
dengan Blade, Tailwind CSS, Alpine.js, dan MySQL. Gunakan guest
checkout, login hanya untuk admin, booking berbasis tanggal, payment
gateway dengan webhook, invoice, notifikasi, dan tracking token.

Dashboard analitik sebaiknya mengambil data dari transaksi dan
pengeluaran yang tercatat di database. Gunakan ApexCharts untuk
visualisasi dan GA4 untuk traffic website. Fokus lebih dahulu pada
akurasi stok, booking, dan pembayaran sebelum mengejar banyak grafik.

**Langkah berikutnya:** audit website existing menggunakan checklist
pada bagian 16. Setelah itu, petakan fitur yang sudah ada, fitur yang
perlu diperbaiki, dan fitur yang perlu ditambahkan. Dengan pendekatan
ini, blueprint menjadi panduan pengembangan, bukan instruksi untuk
membangun ulang project dari nol.
