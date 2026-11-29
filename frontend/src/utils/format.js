// ===================== Helper format & logika tanggal sewa =====================
import { RENTAL_TYPES, DP_RATE } from "../data/products";

export const rupiah = (n) => "Rp" + Math.round(n).toLocaleString("id-ID");

// ---------- Tanggal (selalu pakai waktu lokal, format YYYY-MM-DD) ----------
export const toISO = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};
export const fromISO = (s) => new Date(s + "T00:00:00");
export const addDays = (iso, n) => {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
export const todayISO = () => toISO(new Date());

export const fmtDate = (iso, opts = { weekday: "short", day: "numeric", month: "short", year: "numeric" }) =>
  fromISO(iso).toLocaleDateString("id-ID", opts);
export const fmtDateLong = (iso) =>
  fmtDate(iso, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

// ---------- Jadwal sewa otomatis (Date Range Locking) ----------
// Dalam kota: H-1 ambil, H pakai (+ extraDays), H+1+extra kembali, H+2+extra laundry.
// Luar kota : H-2 diterima, H-1 transit/cadangan, H acara (+ extraDays), H+1+extra cadangan, H+2+extra kirim balik, H+3+extra laundry.
export function buildSchedule(type, eventDate, extraDays = 0) {
  if (!eventDate) return [];
  const extra = Math.max(0, Math.min(7, Number(extraDays) || 0));
  const extraItems = [];
  for (let i = 1; i <= extra; i++) {
    extraItems.push({
      date: addDays(eventDate, i),
      role: "range",
      label: `Extra Day +${i}`,
      note: "Tambahan durasi sewa",
    });
  }

  if (type === "luar_kota") {
    return [
      { date: addDays(eventDate, -2), role: "ambil",   label: "Diterima",    note: "Paket tiba (estimasi resi)" },
      { date: addDays(eventDate, -1), role: "range",   label: "Persiapan",   note: "Coba & siapkan busana" },
      { date: eventDate,              role: "pakai",   label: "Hari Acara",  note: "Hari pemakaian" },
      ...extraItems,
      { date: addDays(eventDate, 1 + extra), role: "range",   label: "Cadangan",    note: "Kemas busana" },
      { date: addDays(eventDate, 2 + extra), role: "kembali", label: "Kirim Balik", note: "Batas upload resi balik" },
      { date: addDays(eventDate, 3 + extra), role: "laundry", label: "Laundry",     note: "Dry clean & inspeksi" },
    ];
  }
  return [
    { date: addDays(eventDate, -1), role: "ambil",   label: "Pengambilan",  note: "10.00 – 17.00 WIB" },
    { date: eventDate,              role: "pakai",   label: "Hari Acara",   note: "Hari pemakaian" },
    ...extraItems,
    { date: addDays(eventDate, 1 + extra), role: "kembali", label: "Pengembalian", note: "Maks. 18.00 WIB" },
    { date: addDays(eventDate, 2 + extra), role: "laundry", label: "Laundry",      note: "Dry clean & inspeksi" },
  ];
}

// Simulasi tanggal yang sudah dibooking per produk + pengecekan jadwal nyata dari database/orders
export function isBookedDate(productId, iso, bookedMap = null) {
  if (bookedMap && bookedMap[productId]?.has(iso)) return true;
  let h = productId * 7919;
  for (const c of iso) h = (h * 31 + c.charCodeAt(0)) % 100003;
  // kira-kira 1 dari 9 hari terisi, dibuat berkelompok 2 hari
  const d = fromISO(iso);
  const block = Math.floor((d.getTime() / 86400000 + productId) / 2);
  return (block * 2654435761 + productId * 97) % 9 === 0 || h % 41 === 0;
}

// Cek apakah tanggal acara bisa dipilih untuk produk & jenis sewa tertentu
export function checkEventDate(productIds, type, eventDate, bookedMap = null, extraDays = 0) {
  const sched = buildSchedule(type, eventDate, extraDays);
  if (!sched.length) return { ok: false, reason: "past" };
  const first = sched[0].date;
  const minStart = addDays(todayISO(), type === "luar_kota" ? 3 : 1);
  if (first < minStart) return { ok: false, reason: "past" };
  if (type === "dalam_kota" && fromISO(first).getDay() === 0) return { ok: false, reason: "sunday" };
  const conflict = sched.some((s) => productIds.some((pid) => isBookedDate(pid, s.date, bookedMap)));
  if (conflict) return { ok: false, reason: "booked" };
  return { ok: true };
}

// ---------- Harga ----------
export function itemRentalPrice(product, type) {
  const t = RENTAL_TYPES[type];
  return Math.round((product.price * t.multiplier) / 1000) * 1000;
}

export function calcTotals({ items, type, security, payment, shippingFee = null }) {
  const rental = items.reduce((s, it) => s + itemRentalPrice(it.product, type), 0);
  const shipping =
    type === "dalam_kota"
      ? 0
      : shippingFee !== null && shippingFee !== undefined
      ? Math.max(0, Number(shippingFee) || 0)
      : RENTAL_TYPES[type]?.shipping || 0;
  const deposit = security === "deposit" ? items.reduce((s, it) => s + it.product.deposit, 0) : 0;
  const subtotal = rental + shipping;
  const payNow = payment === "dp" ? Math.round(subtotal * DP_RATE) : subtotal + deposit;
  const payLater = payment === "dp" ? subtotal - payNow + deposit : 0;
  return { rental, shipping, deposit, subtotal, grandTotal: subtotal + deposit, payNow, payLater };
}

export const genCode = (prefix, len = 6) =>
  prefix + "-" + Math.random().toString(36).slice(2, 2 + len).toUpperCase().padEnd(len, "0");

// PIN Rahasia 6 Digit untuk pelacakan pesanan & fitting tanpa login
export const genSecretPin = () => String(Math.floor(100000 + Math.random() * 900000));

// Token tracking acak kriptografis (Blueprint Bab 7.3)
export function genTrackingToken() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return "trk_" + crypto.randomUUID().replace(/-/g, "");
  }
  return "trk_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12);
}

// 10 Status Operasional Booking Blueprint
export const BOOKING_STATUSES = [
  { key: "pending_payment",  label: "Menunggu Pembayaran",   cls: "pending", icon: "pending_actions" },
  { key: "confirmed",        label: "Terkonfirmasi",         cls: "paid",    icon: "verified" },
  { key: "preparing",        label: "Sedang Disiapkan",      cls: "info",    icon: "inventory" },
  { key: "ready_for_pickup", label: "Siap Diambil di Butik", cls: "info",    icon: "storefront" },
  { key: "shipped",          label: "Dalam Pengiriman",      cls: "info",    icon: "local_shipping" },
  { key: "rented",           label: "Sedang Disewa",         cls: "paid",    icon: "dry_cleaning" },
  { key: "return_process",   label: "Inspeksi Pengembalian", cls: "warn",    icon: "assignment_late" },
  { key: "completed",        label: "Selesai",               cls: "paid",    icon: "check_circle" },
  { key: "cancelled",        label: "Dibatalkan",            cls: "off",     icon: "cancel" },
  { key: "expired",          label: "Kedaluwarsa",           cls: "off",     icon: "timer_off" },
];

// 6 Status Pembayaran Blueprint
export const PAYMENT_STATUSES = [
  { key: "unpaid",             label: "Belum Dibayar",        cls: "pending", badge: "badge-unpaid" },
  { key: "partial",            label: "DP Diterima (Sebagian)", cls: "warn",   badge: "badge-partial" },
  { key: "paid",               label: "Lunas",                cls: "paid",    badge: "badge-paid" },
  { key: "failed",             label: "Pembayaran Gagal",     cls: "off",     badge: "badge-failed" },
  { key: "refunded",           label: "Deposit Dikembalikan", cls: "info",    badge: "badge-refunded" },
  { key: "partially_refunded", label: "Dipotong Denda",       cls: "off",     badge: "badge-penalized" },
];

export function mapLegacyToDualStatus(status, payment, isVerified = false) {
  let booking_status = "pending_payment";
  let payment_status = "unpaid";

  if (status === "paid") {
    booking_status = "confirmed";
    payment_status = payment === "dp" ? (isVerified ? "partial" : "unpaid") : (isVerified ? "paid" : "unpaid");
  } else if (status === "active") {
    booking_status = "rented";
    payment_status = payment === "dp" && !isVerified ? "partial" : "paid";
  } else if (status === "returned") {
    booking_status = "return_process";
    payment_status = "paid";
  } else if (status === "completed") {
    booking_status = "completed";
    payment_status = "paid";
  } else if (status === "expired") {
    booking_status = "expired";
    payment_status = "failed";
  } else if (status === "cancelled") {
    booking_status = "cancelled";
    payment_status = "unpaid";
  }

  return { booking_status, payment_status };
}
