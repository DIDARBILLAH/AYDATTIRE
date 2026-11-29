import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../../context/StoreContext";
import { RENTAL_TYPES } from "../../data/products";
import { fmtDate, rupiah, todayISO } from "../../utils/format";

const STATUS_BADGE = {
  pending: { label: "Menunggu Verifikasi", cls: "pending" },
  paid: { label: "Terkonfirmasi", cls: "paid" },
  active: { label: "Sedang Disewa", cls: "paid" },
  returned: { label: "Dikembalikan", cls: "paid" },
  completed: { label: "Selesai", cls: "paid" },
  expired: { label: "Kedaluwarsa", cls: "off" },
  cancelled: { label: "Dibatalkan", cls: "off" },
};

export default function AdminDashboard() {
  const {
    state,
    products,
    expenses,
    monthlyTarget,
    shippingZones,
    updateShippingZones,
    fittings,
    loadingFittings,
    refreshFittings,
    updateFittingStatus,
    deleteFitting,
    refreshOrders,
    refreshProducts,
    loadingOrders,
    loadingProducts,
  } = useStore();

  const today = todayISO();
  const safeProducts = Array.isArray(products) ? products : [];
  const rawOrders = Array.isArray(state?.orders) ? state.orders : [];

  const orders = rawOrders.map((o) =>
    o?.status === "pending" && Date.now() > (o?.expiresAt || 0)
      ? { ...o, status: "expired" }
      : o,
  );

  // 1. Pendapatan Sewa Murni (Pemisahan Akuntansi Mutlak: Deposit adalah Kewajiban/Liability, BUKAN Omzet!)
  const confirmedOrders = orders.filter((o) =>
    ["paid", "active", "returned", "completed"].includes(o?.status),
  );
  const totalRevenue = confirmedOrders.reduce((sum, o) => {
    const subtotal = Number(o?.totals?.subtotal ?? o?.totals?.rental ?? 0);
    if (o?.payment === "full" || o?.balanceVerified || o?.status === "completed") {
      return sum + subtotal;
    }
    // Skema DP belum lunas: kas masuk sewa murni = payNow (maksimal sebesar subtotal, tanpa deposit)
    const payNow = Number(o?.totals?.payNow || 0);
    return sum + Math.min(subtotal, payNow);
  }, 0);

  // Total Denda Kerusakan/Telat yang Dipotong dari Deposit (Pendapatan Lain-lain)
  const totalPenalties = confirmedOrders.reduce(
    (sum, o) => sum + Math.max(0, Number(o?.depositPenalty || 0)),
    0,
  );

  // Total Titipan Deposit Aktif (Kewajiban / Liability — Terpisah dari Omzet)
  const holdingDeposits = confirmedOrders.filter(
    (o) => o?.security === "deposit" && !["refunded", "penalized"].includes(o?.depositStatus),
  );
  const totalDepositLiability = holdingDeposits.reduce(
    (s, o) => s + Number(o?.totals?.deposit || 0),
    0,
  );

  // 2. Total Pengeluaran Operasional Toko (Blueprint Bab 11 & 12)
  const safeExpenses = Array.isArray(expenses) ? expenses : [];
  const totalExpenses = safeExpenses.reduce((sum, e) => sum + Number(e?.amount || 0), 0);

  // 3. Laba Operasional Riil (Pendapatan Sewa Murni + Denda - Pengeluaran Tercatat)
  const operationalProfit = totalRevenue + totalPenalties - totalExpenses;

  // 4. Target Omzet & Booking Bulanan
  const targetRevenue = Number(monthlyTarget?.revenue_target || 15000000);
  const targetBookings = Number(monthlyTarget?.booking_target || 25);
  const targetPct = targetRevenue > 0 ? Math.min(999, Math.round((totalRevenue / targetRevenue) * 100)) : 0;
  const bookingPct = targetBookings > 0 ? Math.min(999, Math.round((confirmedOrders.length / targetBookings) * 100)) : 0;

  // 5. Pesanan Aktif (Terkonfirmasi, Sedang Disewa, atau Dikembalikan dalam proses inspeksi)
  const activeOrdersCount = orders.filter((o) =>
    ["paid", "active", "returned"].includes(o?.status),
  ).length;

  // 6. Pesanan Menunggu Verifikasi Pembayaran (atau baru unggah bukti transfer)
  const pendingVerificationCount = orders.filter(
    (o) =>
      o?.status === "pending" ||
      (o?.status === "paid" && o?.proofUrl && !o?.verifiedByAdmin),
  ).length;

  // Total Katalog Kebaya & Ketersediaan
  const totalProducts = safeProducts.length;
  const availableProducts = safeProducts.filter((p) => !p?.booked).length;

  // Jadwal Operasional Hari Ini
  const pickupToday = confirmedOrders.filter((o) => o?.tglAmbil === today);
  const returnToday = confirmedOrders.filter((o) => o?.tglKembali === today);

  const recentOrders = orders.slice(0, 6);
  const safeFittings = Array.isArray(fittings) ? fittings : [];
  const recentFittings = safeFittings.slice(0, 8);

  const [zoneDraft, setZoneDraft] = useState(() => (Array.isArray(shippingZones) ? shippingZones : []));
  const [zoneNotice, setZoneNotice] = useState("");

  useEffect(() => {
    if (Array.isArray(shippingZones)) {
      setZoneDraft(shippingZones);
    }
  }, [shippingZones]);

  const handleSaveShippingZones = (e) => {
    e.preventDefault();
    try {
      updateShippingZones?.(zoneDraft);
      setZoneNotice("Tarif ongkir luar kota berhasil diperbarui dan langsung aktif di halaman Checkout.");
      setTimeout(() => setZoneNotice(""), 3500);
    } catch (err) {
      setZoneNotice(err.message || "Gagal menyimpan tarif ongkir.");
    }
  };

  const handleRefreshAll = () => {
    refreshProducts?.();
    refreshOrders?.();
    refreshFittings?.();
  };

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <span className="eyebrow">Dashboard Ringkasan</span>
          <h1>Overview Operasional &amp; Finansial</h1>
          <p className="muted-dark">
            Ringkasan omzet kas diterima, pengeluaran butik, laba operasional riil, dan jadwal keluar-masuk kebaya.
          </p>
        </div>
        <div className="admin-head-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={handleRefreshAll}
            disabled={loadingOrders || loadingProducts}
          >
            <span className="material-symbols-rounded">sync</span>
            <span>
              {loadingOrders || loadingProducts
                ? "Menyinkronkan…"
                : "Muat Ulang Data"}
            </span>
          </button>
          <Link to="/admin/laporan" className="btn btn-gold btn-sm">
            <span className="material-symbols-rounded">analytics</span>
            <span>Laporan Keuangan</span>
          </Link>
          <Link to="/admin/produk" className="btn btn-primary btn-sm">
            <span className="material-symbols-rounded">add_circle</span>
            <span>Tambah Kebaya</span>
          </Link>
        </div>
      </div>

      {/* 6 Kartu Statistik Utama (Blueprint Bab 11 & 12) */}
      <div className="admin-stats-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
        <div className="admin-stat-card">
          <div className="asc-top">
            <span className="asc-label">Pendapatan Sewa Murni</span>
            <span className="asc-icon gold">
              <span className="material-symbols-rounded">payments</span>
            </span>
          </div>
          <strong className="asc-value">{rupiah(totalRevenue)}</strong>
          <small className="asc-sub">
            {confirmedOrders.length} transaksi (tidak termasuk deposit)
          </small>
        </div>

        <div className="admin-stat-card">
          <div className="asc-top">
            <span className="asc-label">Titipan Deposit (Kewajiban)</span>
            <span className="asc-icon maroon">
              <span className="material-symbols-rounded">account_balance_wallet</span>
            </span>
          </div>
          <strong className="asc-value">{rupiah(totalDepositLiability)}</strong>
          <small className="asc-sub">
            {holdingDeposits.length} deposit aktif ditahan (bukan omzet)
          </small>
        </div>

        <div className="admin-stat-card">
          <div className="asc-top">
            <span className="asc-label">Pengeluaran Operasional</span>
            <span className="asc-icon warn">
              <span className="material-symbols-rounded">receipt_long</span>
            </span>
          </div>
          <strong className="asc-value">{rupiah(totalExpenses)}</strong>
          <small className="asc-sub">
            Laundry, jahit payet, packaging &amp; butik
          </small>
        </div>

        <div className="admin-stat-card">
          <div className="asc-top">
            <span className="asc-label">Laba Operasional Riil</span>
            <span className="asc-icon green">
              <span className="material-symbols-rounded">trending_up</span>
            </span>
          </div>
          <strong className="asc-value" style={{ color: operationalProfit >= 0 ? "var(--green)" : "var(--maroon)" }}>
            {rupiah(operationalProfit)}
          </strong>
          <small className="asc-sub">
            Sewa murni{totalPenalties > 0 ? ` + denda ${rupiah(totalPenalties)}` : ""} dikurangi biaya
          </small>
        </div>

        <div className="admin-stat-card">
          <div className="asc-top">
            <span className="asc-label">Target Omzet ({monthlyTarget?.month || new Date().getMonth() + 1}/{monthlyTarget?.year || new Date().getFullYear()})</span>
            <span className="asc-icon gold">
              <span className="material-symbols-rounded">flag</span>
            </span>
          </div>
          <strong className="asc-value">{targetPct}%</strong>
          <div style={{ height: 6, borderRadius: 99, background: "#ece7df", overflow: "hidden", margin: "6px 0" }}>
            <div style={{ width: `${Math.min(100, targetPct)}%`, height: "100%", background: "var(--gold, #b89650)", borderRadius: 99 }} />
          </div>
          <small className="asc-sub">
            {rupiah(totalRevenue)} / {rupiah(targetRevenue)} · Booking {confirmedOrders.length}/{targetBookings} ({bookingPct}%)
          </small>
        </div>

        <div className="admin-stat-card">
          <div className="asc-top">
            <span className="asc-label">Pesanan Aktif &amp; Verifikasi</span>
            <span className="asc-icon warn">
              <span className="material-symbols-rounded">pending_actions</span>
            </span>
          </div>
          <strong className="asc-value">{activeOrdersCount} <small style={{ fontSize: "0.85rem", fontWeight: 500, color: "var(--muted)" }}>aktif · {pendingVerificationCount} tunggu</small></strong>
          <small className="asc-sub">
            <Link to="/admin/pesanan" className="link-btn">
              Cek &amp; verifikasi pesanan →
            </Link>
          </small>
        </div>
      </div>

      {/* Ringkasan Operasional Harian & Deposit */}
      <div className="admin-ops-grid">
        <div className="panel">
          <div className="panel-head">
            <h3>Jadwal Operasional &amp; Deposit</h3>
            <span className="badge">{fmtDate(today)}</span>
          </div>
          <div className="admin-ops-cards">
            <div className="ops-box">
              <div className="ops-head">
                <span className="material-symbols-rounded ops-icon">
                  local_shipping
                </span>
                <span className="ops-count">{pickupToday.length}</span>
              </div>
              <strong>Wajib Disiapkan / Ambil Hari Ini</strong>
              <small>
                {pickupToday.length
                  ? pickupToday
                      .map((o) => o?.customer?.name)
                      .filter(Boolean)
                      .join(", ")
                  : "Tidak ada jadwal ambil hari ini"}
              </small>
            </div>
            <div className="ops-box">
              <div className="ops-head">
                <span className="material-symbols-rounded ops-icon">
                  assignment_return
                </span>
                <span className="ops-count">{returnToday.length}</span>
              </div>
              <strong>Wajib Kembali Hari Ini</strong>
              <small>
                {returnToday.length
                  ? returnToday
                      .map((o) => o?.customer?.name)
                      .filter(Boolean)
                      .join(", ")
                  : "Tidak ada jadwal kembali hari ini"}
              </small>
            </div>
            <div className="ops-box warn">
              <div className="ops-head">
                <span className="material-symbols-rounded ops-icon">
                  account_balance_wallet
                </span>
                <span className="ops-count">{holdingDeposits.length}</span>
              </div>
              <strong>Deposit Aktif Belum Di-Refund</strong>
              <small>
                Total tertahan:{" "}
                {rupiah(
                  holdingDeposits.reduce(
                    (s, o) => s + Number(o?.totals?.deposit || 0),
                    0,
                  ),
                )}
              </small>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head">
            <h3>Aksi Cepat Admin</h3>
          </div>
          <div className="admin-quick-links">
            <Link to="/admin/pesanan" className="qlink-card">
              <div className="qlink-left">
                <span className="asc-icon maroon">
                  <span className="material-symbols-rounded">receipt_long</span>
                </span>
                <div>
                  <strong>Kelola &amp; Verifikasi Pesanan</strong>
                  <small>
                    Lihat bukti transfer, ubah status sewa, &amp; proses refund
                    deposit
                  </small>
                </div>
              </div>
              <span className="material-symbols-rounded">arrow_forward</span>
            </Link>
            <Link to="/admin/produk" className="qlink-card">
              <div className="qlink-left">
                <span className="asc-icon gold">
                  <span className="material-symbols-rounded">checkroom</span>
                </span>
                <div>
                  <strong>Kelola Katalog Kebaya</strong>
                  <small>
                    Tambah koleksi baru, edit harga/ukuran, atau blokir stok
                  </small>
                </div>
              </div>
              <span className="material-symbols-rounded">arrow_forward</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Tabel Pesanan Terbaru */}
      <div className="panel">
        <div className="panel-head">
          <h3>Pesanan Terbaru</h3>
          <Link to="/admin/pesanan" className="link-more">
            Lihat semua pesanan →
          </Link>
        </div>

        {!recentOrders.length ? (
          <div className="empty" style={{ padding: "42px 20px" }}>
            <p>Belum ada transaksi pesanan yang masuk.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>No. Order</th>
                  <th>Penyewa</th>
                  <th>Item Busana</th>
                  <th>Tgl Acara</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th className="r">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o) => {
                  const st = STATUS_BADGE[o?.status] || STATUS_BADGE.pending;
                  const t = RENTAL_TYPES[o?.type];
                  return (
                    <tr key={o?.id}>
                      <td>
                        <span className="mono order-no">{o?.id}</span>
                      </td>
                      <td>
                        <strong>{o?.customer?.name || "-"}</strong>
                        <small className="block-muted">
                          {o?.customer?.wa || "-"}
                        </small>
                      </td>
                      <td>
                        {(o?.items || [])
                          .map((i) => `${i?.name} (${i?.size})`)
                          .join(", ") || "-"}
                        <small className="block-muted">
                          {t?.label || "Dalam Kota"} ·{" "}
                          {o?.payment === "dp" ? "DP 50%" : "Lunas"}
                        </small>
                      </td>
                      <td>{o?.eventDate ? fmtDate(o.eventDate) : "-"}</td>
                      <td>
                        <strong>{rupiah(o?.totals?.grandTotal || 0)}</strong>
                      </td>
                      <td>
                        <span className={`status-badge ${st.cls}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="r">
                        <Link
                          to={`/admin/pesanan?focus=${o?.id}`}
                          className="btn btn-outline btn-sm"
                        >
                          Kelola
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Tabel Jadwal Fitting Pelanggan */}
      <div className="panel" style={{ marginTop: 22 }}>
        <div className="panel-head">
          <div>
            <h3>Jadwal Fitting Pelanggan</h3>
            <small className="muted-dark">
              {safeFittings.length} total booking fitting tercatat di Supabase
            </small>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => refreshFittings?.()}
            disabled={loadingFittings}
          >
            {loadingFittings ? "Memuat…" : "Segarkan Fitting"}
          </button>
        </div>

        {!recentFittings.length ? (
          <div className="empty" style={{ padding: "36px 20px" }}>
            <p>Belum ada jadwal fitting pelanggan yang masuk.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Kode &amp; PIN</th>
                  <th>Pelanggan</th>
                  <th>Tanggal &amp; Sesi</th>
                  <th>Busana / Kategori</th>
                  <th>Status</th>
                  <th className="r">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {recentFittings.map((fit) => {
                  const fitBadge =
                    fit.status === "completed"
                      ? { label: "Selesai", cls: "paid" }
                      : fit.status === "cancelled"
                      ? { label: "Dibatalkan", cls: "off" }
                      : fit.status === "pending"
                      ? { label: "Menunggu", cls: "pending" }
                      : { label: "Terkonfirmasi", cls: "paid" };
                  return (
                    <tr key={fit.code || fit.id}>
                      <td>
                        <span className="mono order-no">{fit.code}</span>
                        {fit.secretPin && (
                          <small className="block-muted mono">PIN: {fit.secretPin}</small>
                        )}
                      </td>
                      <td>
                        <strong>{fit.customerName || "-"}</strong>
                        <small className="block-muted">{fit.whatsapp || "-"}</small>
                        {fit.email && <small className="block-muted">{fit.email}</small>}
                      </td>
                      <td>
                        <strong>{fit.fittingDate ? fmtDate(fit.fittingDate) : "-"}</strong>
                        <small className="block-muted">{fit.fittingTime || "-"} WIB</small>
                      </td>
                      <td>
                        <span>{fit.category || "Konsultasi di butik"}</span>
                        {fit.notes && (
                          <small className="block-muted">“{fit.notes}”</small>
                        )}
                      </td>
                      <td>
                        <span className={`status-badge ${fitBadge.cls}`}>
                          {fitBadge.label}
                        </span>
                      </td>
                      <td className="r">
                        <div style={{ display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
                          <select
                            aria-label={`Ubah status fitting ${fit.code}`}
                            value={fit.status || "confirmed"}
                            onChange={(e) => updateFittingStatus?.(fit.code, e.target.value)}
                            style={{ padding: "5px 8px", borderRadius: 6, border: "1px solid var(--border)", fontSize: "0.82rem" }}
                          >
                            <option value="pending">Menunggu</option>
                            <option value="confirmed">Terkonfirmasi</option>
                            <option value="completed">Selesai</option>
                            <option value="cancelled">Dibatalkan</option>
                          </select>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            title="Hapus jadwal fitting"
                            onClick={() => {
                              if (window.confirm(`Hapus jadwal fitting ${fit.code}?`)) {
                                deleteFitting?.(fit.code);
                              }
                            }}
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pengaturan Tarif Ongkir Luar Kota (Delivery) */}
      <div className="panel" style={{ marginTop: 22 }}>
        <div className="panel-head">
          <div>
            <h3>Pengaturan Tarif Ongkir (Luar Kota / Delivery)</h3>
            <small className="muted-dark">
              Dalam Kota otomatis <strong>Pickup di Butik (Rp0 / Gratis)</strong>. Ubah tarif ekspedisi luar kota di bawah ini kapan saja.
            </small>
          </div>
          <span className="badge badge-gold">Ekspedisi 5 Hari</span>
        </div>

        <form onSubmit={handleSaveShippingZones} style={{ display: "grid", gap: 12, marginTop: 12 }}>
          <div style={{ display: "grid", gap: 10 }}>
            {zoneDraft.map((z, idx) => (
              <div
                key={z.id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 180px",
                  gap: 12,
                  alignItems: "center",
                  padding: "10px 12px",
                  background: "var(--cream, #faf7f2)",
                  borderRadius: 10,
                  border: "1px solid var(--border, #e5dfd5)",
                }}
              >
                <div>
                  <strong style={{ display: "block", fontSize: "0.92rem" }}>{z.label}</strong>
                  <small className="mono muted-dark">ID Zona: {z.id}</small>
                </div>
                <div>
                  <label htmlFor={`zone-price-${z.id}`} style={{ display: "block", fontSize: "0.76rem", color: "var(--muted)", marginBottom: 4 }}>
                    Tarif Ongkir (Rp)
                  </label>
                  <input
                    id={`zone-price-${z.id}`}
                    type="number"
                    min="0"
                    step="1000"
                    value={z.price}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      setZoneDraft((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, price: val } : item))
                      );
                    }}
                    style={{
                      width: "100%",
                      padding: "7px 10px",
                      borderRadius: 8,
                      border: "1px solid var(--border, #d6cfc4)",
                      fontWeight: 600,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            {zoneNotice ? (
              <small style={{ color: "var(--green)", fontWeight: 600 }}>✓ {zoneNotice}</small>
            ) : (
              <small className="muted-dark">Perubahan tarif langsung berlaku di halaman Checkout pelanggan.</small>
            )}
            <button type="submit" className="btn btn-primary btn-sm">
              <span className="material-symbols-rounded" style={{ fontSize: 17 }}>save</span>
              <span>Simpan Tarif Ongkir</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
