// ===================== Helper Pengiriman Email Otomatis via EmailJS =====================
// Menggunakan variabel lingkungan:
// - VITE_EMAILJS_SERVICE_ID
// - VITE_EMAILJS_TEMPLATE_ID
// - VITE_EMAILJS_PUBLIC_KEY
// Jika belum diisi, pengiriman email akan dilewati secara aman tanpa mengganggu transaksi.
import emailjs from "@emailjs/browser";
import { fmtDateLong, rupiah } from "./format";

const SERVICE_ID = import.meta.env.VITE_EMAILJS_SERVICE_ID?.trim() || "";
const TEMPLATE_ID = import.meta.env.VITE_EMAILJS_TEMPLATE_ID?.trim() || "";
const PUBLIC_KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY?.trim() || "";

export const isEmailJsConfigured = Boolean(SERVICE_ID && TEMPLATE_ID && PUBLIC_KEY);

/**
 * Fungsi generik mengirim email via EmailJS dengan fallback aman.
 */
export async function sendEmailNotification(templateParams = {}) {
  const toEmail = String(templateParams.to_email || templateParams.email || "").trim();
  if (!toEmail || !/^\S+@\S+\.\S+$/.test(toEmail)) {
    return { sent: false, skipped: true, reason: "Alamat email pelanggan kosong atau tidak valid." };
  }

  if (!isEmailJsConfigured) {
    console.info(
      "[AYDATTIRE EmailJS] Konfigurasi EmailJS belum diisi di .env. Email dilewati secara aman.",
      { to: toEmail, subject: templateParams.subject }
    );
    return { sent: false, skipped: true, reason: "EmailJS belum dikonfigurasi di .env." };
  }

  try {
    const response = await emailjs.send(
      SERVICE_ID,
      TEMPLATE_ID,
      {
        ...templateParams,
        to_email: toEmail,
      },
      { publicKey: PUBLIC_KEY }
    );
    return { sent: true, skipped: false, status: response?.status, text: response?.text };
  } catch (err) {
    console.warn("[AYDATTIRE EmailJS] Gagal mengirim email otomatis:", err);
    return { sent: false, skipped: false, error: err?.text || err?.message || "Gagal mengirim email." };
  }
}

/**
 * Mengirim email ringkasan Invoice Sewa + Kode Pesanan + Kode Rahasia (PIN) + link pelacakan.
 */
export async function sendOrderInvoiceEmail(order) {
  if (!order?.customer?.email) {
    return { sent: false, skipped: true, reason: "Email pelanggan tidak diisi." };
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "https://aydattire.vercel.app";
  const trackUrl = order.trackingToken
    ? `${origin}/track/${order.trackingToken}`
    : `${origin}/pesanan`;
  const payUrl = `${origin}/pembayaran/${order.id}`;

  const itemsText = (order.items || [])
    .map((it) => `• ${it.name} (Ukuran ${it.size}) — ${rupiah(it.price)}`)
    .join("\n");

  const payInstruction =
    order.payment === "dp"
      ? `Silakan selesaikan pembayaran DP 50% sebesar ${rupiah(order.totals?.payNow || 0)} melalui link pembayaran berikut: ${payUrl}. Sisa pelunasan (${rupiah(order.totals?.payLater || 0)}) dibayarkan sebelum pengambilan/pengiriman.`
      : `Silakan selesaikan pembayaran lunas sebesar ${rupiah(order.totals?.payNow || 0)} melalui link pembayaran berikut: ${payUrl}.`;

  const summary = [
    `RINGKASAN INVOICE SEWA AYDATTIRE`,
    `Kode Pesanan : ${order.id}`,
    `PIN Rahasia  : ${order.secretPin || "-"}`,
    `Tanggal Acara: ${order.eventDate ? fmtDateLong(order.eventDate) : "-"}`,
    `Jenis Sewa   : ${order.type === "luar_kota" ? "Luar Kota (Ekspedisi)" : "Dalam Kota (Ambil di Butik)"}`,
    `Jaminan      : ${order.security === "ktp" ? "KTP (Verifikasi Watermark)" : `Deposit Uang (${rupiah(order.totals?.deposit || 0)})`}`,
    ``,
    `Daftar Busana:`,
    itemsText || "-",
    ``,
    `Total Tagihan: ${rupiah(order.totals?.grandTotal || 0)}`,
    `Bayar Sekarang: ${rupiah(order.totals?.payNow || 0)}`,
    order.totals?.payLater > 0 ? `Sisa Tagihan : ${rupiah(order.totals.payLater)}` : null,
    ``,
    `Instruksi Pembayaran:`,
    payInstruction,
    ``,
    `Lacak Pesanan Anda (menggunakan Kode Pesanan + PIN Rahasia ${order.secretPin || ""}):`,
    trackUrl,
  ]
    .filter((line) => line !== null)
    .join("\n");

  return sendEmailNotification({
    to_email: order.customer.email,
    to_name: order.customer.name || "Pelanggan AYDATTIRE",
    subject: `[AYDATTIRE] Invoice Sewa ${order.id} & PIN Rahasia Anda`,
    type_label: "Invoice Sewa Busana",
    order_code: order.id,
    secret_pin: order.secretPin || "-",
    event_date: order.eventDate ? fmtDateLong(order.eventDate) : "-",
    total_amount: rupiah(order.totals?.grandTotal || 0),
    pay_now: rupiah(order.totals?.payNow || 0),
    tracking_url: trackUrl,
    payment_url: payUrl,
    payment_instructions: payInstruction,
    message: summary,
  });
}

/**
 * Mengirim email konfirmasi Jadwal Fitting + Kode Fitting + Kode Rahasia (PIN) + link pelacakan.
 */
export async function sendFittingConfirmationEmail(fitting) {
  if (!fitting?.email) {
    return { sent: false, skipped: true, reason: "Email pelanggan tidak diisi." };
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "https://aydattire.vercel.app";
  const trackUrl = `${origin}/fitting?tab=status&code=${encodeURIComponent(fitting.code || "")}`;

  const summary = [
    `KONFIRMASI JADWAL FITTING AYDATTIRE`,
    `Kode Fitting : ${fitting.code}`,
    `PIN Rahasia  : ${fitting.secretPin || fitting.secret_pin || "-"}`,
    `Nama         : ${fitting.customerName || fitting.customer_name || "-"}`,
    `Tanggal      : ${fitting.fittingDate || fitting.fitting_date ? fmtDateLong(fitting.fittingDate || fitting.fitting_date) : "-"}`,
    `Sesi / Jam   : ${fitting.fittingTime || fitting.fitting_time || "-"} WIB`,
    `Busana/Kat.  : ${fitting.category || "Konsultasi di butik"}`,
    fitting.notes ? `Catatan      : ${fitting.notes}` : null,
    ``,
    `Instruksi Kedatangan:`,
    `Mohon datang 10 menit sebelum sesi dimulai dan tunjukkan Kode Fitting (${fitting.code}) kepada staf butik AYDATTIRE.`,
    ``,
    `Cek Status Fitting Anda (gunakan Kode Fitting + PIN Rahasia ${fitting.secretPin || fitting.secret_pin || ""}):`,
    trackUrl,
  ]
    .filter((line) => line !== null)
    .join("\n");

  return sendEmailNotification({
    to_email: fitting.email,
    to_name: fitting.customerName || fitting.customer_name || "Pelanggan AYDATTIRE",
    subject: `[AYDATTIRE] Konfirmasi Jadwal Fitting ${fitting.code} & PIN Rahasia`,
    type_label: "Konfirmasi Jadwal Fitting",
    order_code: fitting.code,
    secret_pin: fitting.secretPin || fitting.secret_pin || "-",
    event_date: fitting.fittingDate || fitting.fitting_date ? fmtDateLong(fitting.fittingDate || fitting.fitting_date) : "-",
    total_amount: "Gratis (Sesi Fitting Butik)",
    pay_now: "Rp0",
    tracking_url: trackUrl,
    payment_url: trackUrl,
    payment_instructions: "Sesi fitting di butik AYDATTIRE gratis. Tunjukkan Kode Fitting & PIN saat kedatangan.",
    message: summary,
  });
}
