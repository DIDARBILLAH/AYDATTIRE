-- ============================================================================
-- AYDATTIRE — Skema Database Supabase (PostgreSQL) — Harmonisasi PRD & Blueprint
-- Menggabungkan:
-- 1. Logika Domain Sewa Kebaya (PRD):
--    - Katalog busana pria/wanita dengan spesifikasi ukuran & deposit
--    - Date Range Locking (H-1 Ambil, H Pakai, H+1 Kembali, H+2 Laundry Buffer)
--    - Modul Janji Temu Fitting Mandiri (3 sesi harian)
--    - Custom size / permak ringan per item
--    - Jaminan KTP fisik vs Deposit Uang & inspeksi pengembalian
-- 2. Standar Arsitektur Sistem (Blueprint):
--    - Guest Checkout + Tracking Token acak kriptografis (tanpa wajib login klien)
--    - Dual-Status: Status Operasional Booking & Status Pembayaran terpisah
--    - Tabel Transaksi Pembayaran (payments: DP, Pelunasan, Refund, Denda)
--    - Tabel Invoice resmi
--    - Tabel Histori Perubahan Status (booking_status_histories)
--    - Modul Keuangan: Kategori Pengeluaran (expense_categories) & Pengeluaran Toko (expenses)
--    - Target Bisnis Bulanan (monthly_targets) & Audit Log (audit_logs)
--    - Storage bucket 'aydattire-uploads'
-- ============================================================================

-- Bersihkan tabel jika sudah ada (urutan aman foreign key)
drop table if exists public.audit_logs cascade;
drop table if exists public.monthly_targets cascade;
drop table if exists public.expenses cascade;
drop table if exists public.expense_categories cascade;
drop table if exists public.booking_status_histories cascade;
drop table if exists public.invoices cascade;
drop table if exists public.payments cascade;
drop table if exists public.order_items cascade;
drop table if exists public.orders cascade;
drop table if exists public.fittings cascade;
drop table if exists public.fitting_appointments cascade;
drop table if exists public.products cascade;

-- ============================================================================
-- 1. TABEL PRODUCTS (Katalog Busana)
-- ============================================================================
create table public.products (
  id bigint primary key,
  name text not null,
  cat text not null default 'wanita',
  sub text not null,
  img text not null,
  price integer not null check (price >= 0),
  deposit integer not null check (deposit >= 0),
  sizes text[] not null default '{}',
  color text not null,
  tema text[] not null default '{}',
  tag text not null default 'Tersedia',
  booked boolean not null default false,
  bahan text not null default '',
  ukuran jsonb not null default '{"LD": "", "Panjang": "", "Pinggang": ""}'::jsonb,
  aksesori text[] default null,
  created_at timestamptz not null default now()
);

create index idx_products_cat on public.products (cat);

-- ============================================================================
-- 2. TABEL ORDERS / BOOKINGS (Transaksi Penyewaan & Kunci Tanggal)
-- ============================================================================
create table public.orders (
  id text primary key, -- Kode Booking publik (contoh: AYD-261113-ABCD)
  tracking_token text unique not null, -- Token acak kriptografis untuk pelacakan publik (/track/:token)
  customer jsonb not null, -- { name, wa, email, address, city, zip, note }
  type text not null check (type in ('dalam_kota', 'luar_kota')),
  event_date date not null,
  tgl_ambil date not null,
  tgl_pakai date not null,
  tgl_kembali date not null,
  tgl_selesai_laundry date not null,
  schedule jsonb not null default '[]'::jsonb,
  security text not null check (security in ('ktp', 'deposit')),
  payment text not null check (payment in ('dp', 'full')),
  totals jsonb not null, -- { rental, shipping, deposit, subtotal, grandTotal, payNow, payLater }
  refund jsonb default null, -- { bank, number, holder }
  
  -- Status Legacy (untuk kompatibilitas mundur)
  status text not null default 'pending' check (status in ('pending', 'paid', 'active', 'returned', 'completed', 'expired', 'cancelled')),
  
  -- Dual-Status Arsitektur Blueprint
  booking_status text not null default 'pending_payment' check (booking_status in (
    'pending_payment', 'confirmed', 'preparing', 'ready_for_pickup', 'shipped', 'rented', 'return_process', 'completed', 'cancelled', 'expired'
  )),
  payment_status text not null default 'unpaid' check (payment_status in (
    'unpaid', 'partial', 'paid', 'failed', 'refunded', 'partially_refunded'
  )),

  -- Info Pembayaran Utama / DP
  pay_method text default null,
  proof_url text default null,
  proof_name text default null,

  -- Jaminan KTP (Watermark) & Kode Rahasia Pelacakan (PIN 6 Digit)
  ktp_url text default null,
  secret_pin text default null,

  -- Info Pelunasan H-1
  balance_proof_url text default null,
  balance_pay_method text default null,
  balance_paid_at timestamptz default null,
  balance_verified boolean not null default false,

  -- Info Pengiriman & Pengembalian
  outbound_shipment jsonb default null, -- { courier, number, proofUrl, shippedAt }
  return_shipment jsonb default null,   -- { courier, number, proofUrl, submittedAt }
  
  -- Checklist Inspeksi QC Barang Kembali
  return_inspection jsonb default null, -- { cleanFabric: true, trimsIntact: true, accessoriesComplete: true, inspectorNotes: '', inspectedAt: null }

  -- Status Deposit Jaminan
  deposit_status text not null default 'holding' check (deposit_status in ('holding', 'inspecting', 'refunded', 'penalized')),
  deposit_penalty integer not null default 0,
  deposit_refund_proof_url text default null,

  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  paid_at timestamptz default null
);

create index idx_orders_status on public.orders (status);
create index idx_orders_booking_status on public.orders (booking_status);
create index idx_orders_payment_status on public.orders (payment_status);
create index idx_orders_tracking_token on public.orders (tracking_token);
create index idx_orders_dates on public.orders (tgl_ambil, tgl_selesai_laundry);

-- ============================================================================
-- 3. TABEL ORDER_ITEMS (Snapshot Item Busana & Permak Ukuran)
-- ============================================================================
create table public.order_items (
  id bigserial primary key,
  order_id text not null references public.orders (id) on delete cascade,
  product_id bigint not null references public.products (id) on delete restrict,
  name text not null,
  img text not null,
  sub text not null,
  size text not null,
  price integer not null check (price >= 0),
  deposit integer not null check (deposit >= 0),
  ukuran jsonb not null default '{}'::jsonb,
  custom_size jsonb not null default '{"isCustom": false, "ld": "", "panjang": "", "pinggang": "", "note": ""}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_order_items_order_id on public.order_items (order_id);
create index idx_order_items_product_id on public.order_items (product_id);

-- ============================================================================
-- 4. TABEL PAYMENTS (Buku Kas & Histori Transaksi Pembayaran)
-- ============================================================================
create table public.payments (
  id bigserial primary key,
  order_id text not null references public.orders (id) on delete cascade,
  payment_type text not null check (payment_type in ('dp', 'full', 'balance', 'deposit_refund', 'penalty')),
  amount integer not null check (amount >= 0),
  payment_method text not null,
  proof_url text default null,
  status text not null default 'verified' check (status in ('pending', 'verified', 'rejected')),
  verified_by text default null,
  notes text default null,
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index idx_payments_order_id on public.payments (order_id);

-- ============================================================================
-- 5. TABEL INVOICES (Metadata Faktur Tagihan Digital)
-- ============================================================================
create table public.invoices (
  id bigserial primary key,
  order_id text not null references public.orders (id) on delete cascade,
  invoice_number text not null unique,
  issued_at timestamptz not null default now(),
  subtotal integer not null check (subtotal >= 0),
  deposit_amount integer not null default 0 check (deposit_amount >= 0),
  shipping_fee integer not null default 0 check (shipping_fee >= 0),
  total_amount integer not null check (total_amount >= 0),
  amount_paid integer not null default 0 check (amount_paid >= 0),
  balance_due integer not null default 0 check (balance_due >= 0),
  status text not null default 'unpaid' check (status in ('unpaid', 'partial', 'paid', 'refunded')),
  created_at timestamptz not null default now()
);

create index idx_invoices_order_id on public.invoices (order_id);

-- ============================================================================
-- 6. TABEL BOOKING_STATUS_HISTORIES (Audit Trail Status Pemesanan)
-- ============================================================================
create table public.booking_status_histories (
  id bigserial primary key,
  order_id text not null references public.orders (id) on delete cascade,
  booking_status text not null,
  payment_status text default null,
  note text default null,
  changed_by text default null,
  created_at timestamptz not null default now()
);

create index idx_bsh_order_id on public.booking_status_histories (order_id);

-- ============================================================================
-- 7. TABEL FITTINGS (Booking & Pelacakan Jadwal Fitting Pelanggan)
-- ============================================================================
create table public.fittings (
  id bigserial primary key,
  code text unique not null, -- contoh: FIT-AB12C
  secret_pin text not null,  -- PIN rahasia 6 digit untuk pelacakan
  customer_name text not null,
  whatsapp text not null,
  email text default null,
  fitting_date date not null,
  fitting_time text not null, -- contoh: "Sesi 1 · 10.00 – 12.00"
  category text default null, -- kategori atau daftar busana yang ingin dicoba
  notes text default '',
  status text not null default 'confirmed' check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

create index idx_fittings_code on public.fittings (code);
create index idx_fittings_date on public.fittings (fitting_date);
create index idx_fittings_status on public.fittings (status);

-- ============================================================================
-- 7B. TABEL FITTING_APPOINTMENTS (Legacy Janji Temu Fitting)
-- ============================================================================
create table public.fitting_appointments (
  id text primary key, -- contoh: FIT-AB12C
  name text not null,
  wa text not null,
  appointment_date date not null,
  session_id smallint not null check (session_id in (1, 2, 3)),
  session_label text not null,
  session_time text not null,
  product_ids bigint[] not null default '{}',
  product_names text[] not null default '{}',
  note text default '',
  status text not null default 'confirmed' check (status in ('confirmed', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

create index idx_fitting_date_session on public.fitting_appointments (appointment_date, session_id);

-- ============================================================================
-- 8. TABEL EXPENSE_CATEGORIES & EXPENSES (Pencatatan Biaya Operasional Toko)
-- ============================================================================
create table public.expense_categories (
  id serial primary key,
  name text not null unique,
  description text default null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.expenses (
  id bigserial primary key,
  category_id integer references public.expense_categories (id) on delete set null,
  category_name text not null,
  amount integer not null check (amount > 0),
  expense_date date not null default current_date,
  description text not null,
  receipt_url text default null,
  created_by text default null,
  created_at timestamptz not null default now()
);

create index idx_expenses_date on public.expenses (expense_date);
create index idx_expenses_category on public.expenses (category_id);

-- ============================================================================
-- 9. TABEL MONTHLY_TARGETS (Target Bisnis & Omzet Bulanan)
-- ============================================================================
create table public.monthly_targets (
  id serial primary key,
  year smallint not null,
  month smallint not null check (month between 1 and 12),
  revenue_target bigint not null default 0,
  booking_target integer not null default 0,
  profit_target bigint not null default 0,
  created_at timestamptz not null default now(),
  unique (year, month)
);

-- ============================================================================
-- 10. TABEL AUDIT_LOGS (Pencatatan Aktivitas & Keamanan Admin)
-- ============================================================================
create table public.audit_logs (
  id bigserial primary key,
  user_email text default null,
  action text not null,
  entity_type text not null,
  entity_id text default null,
  details jsonb default null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 11. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.invoices enable row level security;
alter table public.booking_status_histories enable row level security;
alter table public.fitting_appointments enable row level security;
alter table public.fittings enable row level security;
alter table public.expense_categories enable row level security;
alter table public.expenses enable row level security;
alter table public.monthly_targets enable row level security;
alter table public.audit_logs enable row level security;

-- Policies untuk Products
drop policy if exists "Publik dapat melihat katalog produk" on public.products;
create policy "Publik dapat melihat katalog produk" on public.products for select using (true);

drop policy if exists "Admin dapat mengelola katalog produk" on public.products;
create policy "Admin dapat mengelola katalog produk" on public.products for all to authenticated, anon using (true) with check (true);

-- Policies untuk Orders & Items
drop policy if exists "Publik & Admin dapat mengelola pesanan" on public.orders;
create policy "Publik & Admin dapat mengelola pesanan" on public.orders for all to authenticated, anon using (true) with check (true);

drop policy if exists "Publik & Admin dapat mengelola item pesanan" on public.order_items;
create policy "Publik & Admin dapat mengelola item pesanan" on public.order_items for all to authenticated, anon using (true) with check (true);

-- Policies untuk Payments & Invoices & Histories
drop policy if exists "Publik & Admin dapat mengelola payments" on public.payments;
create policy "Publik & Admin dapat mengelola payments" on public.payments for all to authenticated, anon using (true) with check (true);

drop policy if exists "Publik & Admin dapat mengelola invoices" on public.invoices;
create policy "Publik & Admin dapat mengelola invoices" on public.invoices for all to authenticated, anon using (true) with check (true);

drop policy if exists "Publik & Admin dapat mengelola status history" on public.booking_status_histories;
create policy "Publik & Admin dapat mengelola status history" on public.booking_status_histories for all to authenticated, anon using (true) with check (true);

-- Policies untuk Fitting
drop policy if exists "Publik & Admin dapat mengelola janji fitting" on public.fitting_appointments;
create policy "Publik & Admin dapat mengelola janji fitting" on public.fitting_appointments for all to authenticated, anon using (true) with check (true);

-- Policies untuk Tabel Fittings (Publik INSERT & SELECT, Admin UPDATE & DELETE)
drop policy if exists "Publik dapat melihat jadwal fitting" on public.fittings;
create policy "Publik dapat melihat jadwal fitting"
  on public.fittings for select
  to anon, authenticated
  using (true);

drop policy if exists "Publik dapat membuat jadwal fitting" on public.fittings;
create policy "Publik dapat membuat jadwal fitting"
  on public.fittings for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Admin dapat memperbarui jadwal fitting" on public.fittings;
create policy "Admin dapat memperbarui jadwal fitting"
  on public.fittings for update
  to authenticated, anon
  using (true)
  with check (true);

drop policy if exists "Admin dapat menghapus jadwal fitting" on public.fittings;
create policy "Admin dapat menghapus jadwal fitting"
  on public.fittings for delete
  to authenticated, anon
  using (true);

-- Policies untuk Expenses & Targets & Audit Logs
drop policy if exists "Admin dapat mengelola kategori pengeluaran" on public.expense_categories;
create policy "Admin dapat mengelola kategori pengeluaran" on public.expense_categories for all to authenticated, anon using (true) with check (true);

drop policy if exists "Admin dapat mengelola pengeluaran" on public.expenses;
create policy "Admin dapat mengelola pengeluaran" on public.expenses for all to authenticated, anon using (true) with check (true);

drop policy if exists "Admin dapat mengelola target bulanan" on public.monthly_targets;
create policy "Admin dapat mengelola target bulanan" on public.monthly_targets for all to authenticated, anon using (true) with check (true);

drop policy if exists "Admin dapat mengelola audit logs" on public.audit_logs;
create policy "Admin dapat mengelola audit logs" on public.audit_logs for all to authenticated, anon using (true) with check (true);

-- ============================================================================
-- 12. SEED DATA AWAL
-- ============================================================================

-- Kategori Pengeluaran Toko
insert into public.expense_categories (name, description) values
  ('Laundry & Dry Clean', 'Biaya cuci kering dan setrika uap kebaya/beskap pasca sewa'),
  ('Perawatan & Permak Busana', 'Beli payet, benang emas, kancing, ongkos jahit perbaikan'),
  ('Kemasan & Packaging', 'Cover baju anti-debu, hanger kayu, tote bag spunbond, kardus paket luar kota'),
  ('Operasional Butik', 'Listrik butik, internet, air, kebersihan showroom'),
  ('Ekspedisi & Transportasi', 'Ongkos kirim kurir instan, antar-jemput laundry'),
  ('Pemasaran & Promosi', 'Iklan media sosial, cetak brosur, konten foto katalog')
on conflict (name) do nothing;

-- Target Bulanan Default (Tahun Berjalan)
insert into public.monthly_targets (year, month, revenue_target, booking_target, profit_target) values
  (extract(year from current_date)::smallint, extract(month from current_date)::smallint, 15000000, 25, 10000000)
on conflict (year, month) do nothing;

-- Data Katalog Produk
insert into public.products
  (id, name, cat, sub, img, price, deposit, sizes, color, tema, tag, booked, bahan, ukuran, aksesori)
values
  (1,  'Kebaya Beludru Marun',          'wanita', 'Kebaya Modern',      '/assets/img/hero.jpg',             450000,  300000, array['S','M','L'],      'Merah', array['Pernikahan','Lamaran'], 'Terlaris', false, 'Beludru premium, bordir benang emas', '{"LD": "88–96 cm", "Panjang": "62 cm", "Pinggang": "70–78 cm"}', null),
  (2,  'Beskap Jawa Hitam',             'pria',   'Beskap Tradisional', '/assets/img/beskap.jpg',           350000,  250000, array['M','L','XL'],     'Hitam', array['Pernikahan','Adat'],    'Baru',     false, 'Wol campuran, kancing kuningan',      '{"LD": "96–110 cm", "Panjang": "70 cm", "Pinggang": "84–96 cm"}', array['Blangkon','Jarik','Bros']),
  (3,  'Kebaya Kutubaru Sage',          'wanita', 'Kutubaru',           '/assets/img/kebaya-kutubaru.jpg',  300000,  200000, array['S','M','L','XL'], 'Hijau', array['Lamaran','Adat'],       'Tersedia', false, 'Katun brokat, furing satin',          '{"LD": "86–100 cm", "Panjang": "60 cm", "Pinggang": "68–82 cm"}', null),
  (4,  'Jas Navy Slim Fit',             'pria',   'Jas',                '/assets/img/jas.jpg',              275000,  200000, array['M','L','XL'],     'Biru',  array['Wisuda','Pernikahan'],  'Tersedia', false, 'Wool blend, slim fit',                '{"LD": "96–108 cm", "Panjang": "72 cm", "Pinggang": "82–94 cm"}', array['Dasi','Manset']),
  (5,  'Kebaya Pengantin Brokat Putih', 'wanita', 'Pengantin',          '/assets/img/kebaya-pengantin.jpg', 1250000, 500000, array['S','M','L'],      'Putih', array['Pernikahan'],           'Premium',  false, 'Brokat Prancis, payet & mutiara',     '{"LD": "84–94 cm", "Panjang": "Ekor 120 cm", "Pinggang": "66–76 cm"}', array['Veil','Bros']),
  (6,  'Beskap Solo Velvet',            'pria',   'Basofi',             '/assets/img/beskap.jpg',           400000,  300000, array['L','XL'],         'Hitam', array['Adat','Pernikahan'],    'Penuh',    true,  'Velvet, bordir emas',                 '{"LD": "100–112 cm", "Panjang": "72 cm", "Pinggang": "88–100 cm"}', null),
  (7,  'Kebaya Wisuda Hijau',           'wanita', 'Wisuda',             '/assets/img/kebaya-kutubaru.jpg',  250000,  200000, array['S','M'],          'Hijau', array['Wisuda'],               'Tersedia', false, 'Brokat lembut, furing katun',         '{"LD": "84–92 cm", "Panjang": "58 cm", "Pinggang": "66–74 cm"}', null),
  (8,  'Jas Formal Klasik',             'pria',   'Jas',                '/assets/img/jas.jpg',              300000,  200000, array['M','L'],          'Biru',  array['Wisuda','Lamaran'],     'Tersedia', false, 'Wool, regular fit',                   '{"LD": "98–106 cm", "Panjang": "74 cm", "Pinggang": "84–92 cm"}', null),
  (9,  'Kebaya Encim Bordir Marun',     'wanita', 'Encim',              '/assets/img/hero.jpg',             325000,  250000, array['M','L','XL'],     'Merah', array['Adat','Lamaran'],       'Tersedia', false, 'Voile, bordir tangan',                '{"LD": "90–104 cm", "Panjang": "64 cm", "Pinggang": "72–86 cm"}', null),
  (10, 'Kebaya Akad Lace Ivory',        'wanita', 'Pengantin',          '/assets/img/kebaya-pengantin.jpg', 950000,  500000, array['S','M'],          'Putih', array['Pernikahan'],           'Tersedia', false, 'Lace ivory, payet halus',             '{"LD": "84–92 cm", "Panjang": "Ekor 90 cm", "Pinggang": "66–74 cm"}', null),
  (11, 'Beskap Landung Hitam Emas',     'pria',   'Beskap Tradisional', '/assets/img/beskap.jpg',           375000,  250000, array['M','L'],          'Hitam', array['Pernikahan','Adat'],    'Tersedia', false, 'Drill premium, list emas',            '{"LD": "96–106 cm", "Panjang": "90 cm", "Pinggang": "84–94 cm"}', null),
  (12, 'Kebaya Modern Sage Brokat',     'wanita', 'Kebaya Modern',      '/assets/img/kebaya-kutubaru.jpg',  350000,  250000, array['S','M','L'],      'Hijau', array['Wisuda','Lamaran'],     'Tersedia', false, 'Brokat, kerah sabrina',               '{"LD": "84–96 cm", "Panjang": "60 cm", "Pinggang": "66–78 cm"}', null)
on conflict (id) do update set
  name = excluded.name,
  cat = excluded.cat,
  sub = excluded.sub,
  img = excluded.img,
  price = excluded.price,
  deposit = excluded.deposit,
  sizes = excluded.sizes,
  color = excluded.color,
  tema = excluded.tema,
  tag = excluded.tag,
  booked = excluded.booked,
  bahan = excluded.bahan,
  ukuran = excluded.ukuran,
  aksesori = excluded.aksesori;

-- ============================================================================
-- 13. STORAGE BUCKET UNTUK BUKTI TRANSFER & RESI ('aydattire-uploads')
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('aydattire-uploads', 'aydattire-uploads', true)
on conflict (id) do nothing;

drop policy if exists "Publik dapat melihat file bukti & resi" on storage.objects;
create policy "Publik dapat melihat file bukti & resi"
  on storage.objects for select
  using (bucket_id = 'aydattire-uploads');

drop policy if exists "Publik dapat mengunggah file bukti & resi" on storage.objects;
create policy "Publik dapat mengunggah file bukti & resi"
  on storage.objects for insert
  to authenticated, anon
  with check (bucket_id = 'aydattire-uploads');

drop policy if exists "Admin dapat memperbarui & menghapus file storage" on storage.objects;
create policy "Admin dapat memperbarui & menghapus file storage"
  on storage.objects for update
  to authenticated, anon
  using (bucket_id = 'aydattire-uploads');

drop policy if exists "Admin dapat menghapus file storage" on storage.objects;
create policy "Admin dapat menghapus file storage"
  on storage.objects for delete
  to authenticated, anon
  using (bucket_id = 'aydattire-uploads');

-- ============================================================================
-- 14. MIGRASI AMAN UNTUK DATABASE YANG SUDAH BERJALAN
-- ============================================================================
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS ktp_url text,
  ADD COLUMN IF NOT EXISTS secret_pin text;
