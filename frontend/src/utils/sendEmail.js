// ===================== Helper Pengiriman Email Otomatis via EmailJS =====================
// Menggunakan variabel lingkungan:
// - VITE_EMAILJS_SERVICE_ID
// - VITE_EMAILJS_TEMPLATE_ID          (Template Invoice Pesanan Sewa)
// - VITE_EMAILJS_FITTING_TEMPLATE_ID  (Template Konfirmasi Jadwal Fitting)
// - VITE_EMAILJS_PUBLIC_KEY
// Jika belum diisi, pengiriman email akan dilewati secara aman tanpa mengganggu transaksi.
import emailjs from "@emailjs/browser";
import { fmtDateLong, rupiah } from "./format";

const SERVICE_ID = import.meta.env.VITE_EMAILJS_SERVICE_ID?.trim() || "";
const ORDER_TEMPLATE_ID = import.meta.env.VITE_EMAILJS_TEMPLATE_ID?.trim() || "";
const FITTING_TEMPLATE_ID = import.meta.env.VITE_EMAILJS_FITTING_TEMPLATE_ID?.trim() || "";
const PUBLIC_KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY?.trim() || "";

const origin =
  typeof window !== "undefined" && window.location?.origin
    ? window.location.origin
    : "https://aydattire.vercel.app";

export const isEmailJsConfigured = Boolean(
  SERVICE_ID && (ORDER_TEMPLATE_ID || FITTING_TEMPLATE_ID) && PUBLIC_KEY
);

/**
 * Fungsi generik mengirim email via EmailJS dengan fallback aman.
 * Memakai templateId secara ketat tanpa mencampur template sewa & template fitting.
 */
export async function sendEmailNotification(templateParams = {}, templateId = ORDER_TEMPLATE_ID) {
  const toEmail = String(templateParams.to_email || templateParams.email || "").trim();
  if (!toEmail || !/^\S+@\S+\.\S+$/.test(toEmail)) {
    return { sent: false, skipped: true, reason: "Alamat email pelanggan kosong atau tidak valid." };
  }

  const targetTemplateId = String(templateId || "").trim();

  if (!SERVICE_ID || !targetTemplateId || !PUBLIC_KEY) {
    console.info(
      "[AYDATTIRE EmailJS] Konfigurasi EmailJS belum lengkap di .env. Email dilewati secara aman.",
      { to: toEmail, templateId: targetTemplateId || "(kosong)", subject: templateParams.subject }
    );
    return { sent: false, skipped: true, reason: "Konfigurasi EmailJS / Template ID belum diisi di .env." };
  }

  try {
    const response = await emailjs.send(
      SERVICE_ID,
      targetTemplateId,
      {
        ...templateParams,
        to_email: toEmail,
      },
      { publicKey: PUBLIC_KEY }
    );
    console.info("[AYDATTIRE EmailJS] Email terkirim:", {
      templateId: targetTemplateId,
      to: toEmail,
      status: response?.status,
    });
    return { sent: true, skipped: false, status: response?.status, text: response?.text };
  } catch (err) {
    console.warn("[AYDATTIRE EmailJS] Gagal mengirim email otomatis:", err);
    return { sent: false, skipped: false, error: err?.text || err?.message || "Gagal mengirim email." };
  }
}

/**
 * Mengirim email ringkasan Invoice Sewa + Kode Pesanan + Kode Rahasia (PIN) + link pelacakan.
 * Menggunakan VITE_EMAILJS_TEMPLATE_ID.
 */
export async function sendOrderInvoiceEmail(order) {
  if (!order?.customer?.email) {
    return { sent: false, skipped: true, reason: "Email pelanggan tidak diisi." };
  }

  const orderCode = String(order.id || "").trim();
  const trackUrl = `${origin}/pesanan`;
  const payUrl = orderCode ? `${origin}/pembayaran/${encodeURIComponent(orderCode)}` : `${origin}/pesanan`;

  const itemsSummary =
    (order.items || [])
      .map((it) => `• ${it.name} (Ukuran ${it.size}) — ${rupiah(it.price)}`)
      .join("\n") || "-";

  const serviceType =
    order.type === "luar_kota"
      ? "Luar Kota (Ekspedisi)"
      : "Dalam Kota (Ambil di Butik)";

  const eventDateLabel = order.eventDate ? fmtDateLong(order.eventDate) : "-";
  const totalAmount = rupiah(order.totals?.grandTotal || 0);
  const payNow = rupiah(order.totals?.payNow || 0);
  const payLater = rupiah(order.totals?.payLater || 0);

  const payInstruction =
    order.payment === "dp"
      ? `Silakan selesaikan pembayaran DP 50% sebesar ${payNow} melalui link pembayaran berikut: ${payUrl}. Sisa pelunasan (${payLater}) dibayarkan sebelum pengambilan/pengiriman.`
      : `Silakan selesaikan pembayaran lunas sebesar ${payNow} melalui link pembayaran berikut: ${payUrl}.`;

  const summary = [
    `RINGKASAN INVOICE SEWA AYDATTIRE`,
    `Kode Pesanan : ${orderCode}`,
    `PIN Rahasia  : ${order.secretPin || "-"}`,
    `Tanggal Acara: ${eventDateLabel}`,
    `Jenis Sewa   : ${serviceType}`,
    `Jaminan      : ${order.security === "ktp" ? "Titip KTP Fisik di Butik" : `Deposit Uang (${rupiah(order.totals?.deposit || 0)})`}`,
    ``,
    `Daftar Busana:`,
    itemsSummary,
    ``,
    `Total Tagihan : ${totalAmount}`,
    `Bayar Sekarang: ${payNow}`,
    `Sisa Tagihan  : ${payLater}`,
    ``,
    `Instruksi Pembayaran:`,
    payInstruction,
    ``,
    `Lacak Pesanan Anda (menggunakan Kode Pesanan + PIN Rahasia ${order.secretPin || ""}):`,
    trackUrl,
  ].join("\n");

  return sendEmailNotification(
    {
      to_email: order.customer.email,
      to_name: order.customer.name || "Pelanggan AYDATTIRE",
      order_code: orderCode,
      secret_pin: order.secretPin || "-",
      items_summary: itemsSummary,
      event_date: eventDateLabel,
      service_type: serviceType,
      total_amount: totalAmount,
      pay_now: payNow,
      pay_later: payLater,
      track_url: trackUrl,
      // Field tambahan untuk kompatibilitas mundur
      tracking_url: trackUrl,
      payment_url: payUrl,
      payment_instructions: payInstruction,
      subject: `[AYDATTIRE] Invoice Sewa ${orderCode} & PIN Rahasia Anda`,
      type_label: "Invoice Sewa Busana",
      message: summary,
    },
    ORDER_TEMPLATE_ID
  );
}

/**
 * Mengirim email konfirmasi Jadwal Fitting + Kode Fitting + Kode Rahasia (PIN) + link pelacakan.
 * Wajib menggunakan VITE_EMAILJS_FITTING_TEMPLATE_ID (tidak memakai VITE_EMAILJS_TEMPLATE_ID).
 */
export async function sendFittingConfirmationEmail(fitting) {
  if (!fitting?.email) {
    return { sent: false, skipped: true, reason: "Email pelanggan tidak diisi." };
  }

  const fittingCode = String(fitting.code || "").trim();
  const trackUrl = `${origin}/fitting`;

  const secretPin = fitting.secretPin || fitting.secret_pin || "-";
  const customerName = fitting.customerName || fitting.customer_name || "Pelanggan AYDATTIRE";
  const rawDate = fitting.fittingDate || fitting.fitting_date || "";
  const fittingDate = rawDate ? fmtDateLong(rawDate) : "-";
  const fittingTime = fitting.fittingTime || fitting.fitting_time || "-";
  const category = fitting.category || "Konsultasi di butik";
  const notes = fitting.notes && String(fitting.notes).trim() ? String(fitting.notes).trim() : "-";

  const summary = [
    `KONFIRMASI JADWAL FITTING AYDATTIRE`,
    `Kode Fitting : ${fittingCode}`,
    `PIN Rahasia  : ${secretPin}`,
    `Nama         : ${customerName}`,
    `Tanggal      : ${fittingDate}`,
    `Sesi / Jam   : ${fittingTime} WIB`,
    `Busana/Kat.  : ${category}`,
    `Catatan      : ${notes}`,
    ``,
    `Instruksi Kedatangan:`,
    `Mohon datang 10 menit sebelum sesi dimulai dan tunjukkan Kode Fitting (${fittingCode}) kepada staf butik AYDATTIRE.`,
    ``,
    `Cek Status Fitting Anda (gunakan Kode Fitting + PIN Rahasia ${secretPin}):`,
    trackUrl,
  ].join("\n");

  return sendEmailNotification(
    {
      to_email: fitting.email,
      to_name: customerName,
      fitting_code: fittingCode,
      secret_pin: secretPin,
      fitting_date: fittingDate,
      fitting_time: fittingTime,
      category,
      notes,
      track_url: trackUrl,
      // Field tambahan untuk kompatibilitas mundur
      tracking_url: trackUrl,
      subject: `[AYDATTIRE] Konfirmasi Jadwal Fitting ${fittingCode} & PIN Rahasia`,
      message: summary,
    },
    FITTING_TEMPLATE_ID
  );
}

// Alias nama fungsi agar konsisten dengan konvensi pemanggilan
export const sendOrderEmail = sendOrderInvoiceEmail;
export const sendFittingEmail = sendFittingConfirmationEmail;
