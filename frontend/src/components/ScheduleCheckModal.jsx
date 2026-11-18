import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { addDays, buildSchedule, fmtDate, todayISO } from "../utils/format";

export default function ScheduleCheckModal() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const {
    isScheduleModalOpen,
    closeScheduleModal,
    rentalScheduleFilter,
    setRentalScheduleFilter,
    clearRentalScheduleFilter,
    products,
    isProductConflictOnSchedule,
  } = useStore();

  const defaultEventDate = useMemo(() => addDays(todayISO(), 2), []);
  const minDate = useMemo(() => todayISO(), []);

  const [eventDate, setEventDate] = useState(
    rentalScheduleFilter?.eventDate || defaultEventDate
  );
  const [extraDays, setExtraDays] = useState(
    rentalScheduleFilter?.extraDays ?? 0
  );
  const [type, setType] = useState(
    rentalScheduleFilter?.type || "dalam_kota"
  );
  const [error, setError] = useState("");

  useEffect(() => {
    if (isScheduleModalOpen) {
      setEventDate(rentalScheduleFilter?.eventDate || defaultEventDate);
      setExtraDays(rentalScheduleFilter?.extraDays ?? 0);
      setType(rentalScheduleFilter?.type || "dalam_kota");
      setError("");
    }
  }, [isScheduleModalOpen, rentalScheduleFilter, defaultEventDate]);

  useEffect(() => {
    if (!isScheduleModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") closeScheduleModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isScheduleModalOpen, closeScheduleModal]);

  const previewSchedule = useMemo(() => {
    if (!eventDate || !type) return [];
    return buildSchedule(type, eventDate, extraDays);
  }, [type, eventDate, extraDays]);

  const availableCount = useMemo(() => {
    if (!eventDate || !type || !Array.isArray(products)) return null;
    const draftFilter = { eventDate, extraDays, type };
    return products.filter(
      (p) => !p.booked && !isProductConflictOnSchedule(p.id, draftFilter)
    ).length;
  }, [products, eventDate, extraDays, type, isProductConflictOnSchedule]);

  if (!isScheduleModalOpen) return null;

  const baseDays = type === "luar_kota" ? 5 : 3;
  const totalDays = baseDays + extraDays;
  const tglAmbil = previewSchedule[0]?.date;
  const tglKembali = previewSchedule.find((s) => s.role === "kembali")?.date;

  const handleStepExtra = (delta) => {
    setExtraDays((prev) => Math.max(0, Math.min(7, prev + delta)));
    setError("");
  };

  const handleClear = () => {
    clearRentalScheduleFilter();
    setEventDate(defaultEventDate);
    setExtraDays(0);
    setType("dalam_kota");
    setError("");
  };

  const handleConfirm = (e) => {
    e.preventDefault();
    if (!eventDate) {
      setError("Silakan pilih tanggal pakai terlebih dahulu.");
      return;
    }
    if (eventDate < minDate) {
      setError("Tanggal pakai tidak boleh di masa lalu.");
      return;
    }
    if (!type) {
      setError("Silakan pilih tipe pengiriman terlebih dahulu.");
      return;
    }

    setRentalScheduleFilter({
      eventDate,
      extraDays,
      type,
    });
    closeScheduleModal();

    if (!pathname.startsWith("/produk/")) {
      navigate("/katalog");
    }
  };

  return (
    <div
      className="sched-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="schedModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeScheduleModal();
      }}
    >
      <div className="sched-modal-card">
        <div className="sched-modal-header">
          <div>
            <span className="sched-modal-eyebrow">AYDATTIRE · Ketersediaan Busana</span>
            <h3 id="schedModalTitle">Cek Jadwal Sewa</h3>
          </div>
          <button
            type="button"
            className="sched-modal-close"
            aria-label="Tutup modal cek jadwal"
            onClick={closeScheduleModal}
          >
            ×
          </button>
        </div>

        <form onSubmit={handleConfirm} className="sched-modal-body" noValidate>
          {/* 1. Tanggal Pakai */}
          <div className="sched-field">
            <label htmlFor="sched-event-date">Tanggal Pakai</label>
            <div className="sched-input-wrap">
              <input
                id="sched-event-date"
                type="date"
                min={minDate}
                value={eventDate}
                onChange={(e) => {
                  setEventDate(e.target.value);
                  setError("");
                }}
                required
              />
            </div>
            <small className="sched-field-hint">
              Disarankan minimal H+2 agar persiapan &amp; pengiriman busana optimal.
            </small>
          </div>

          {/* 2. Durasi Extra Days */}
          <div className="sched-field">
            <label>Durasi Extra Days</label>
            <div className="sched-stepper-row">
              <div className="sched-stepper">
                <button
                  type="button"
                  className="sched-step-btn"
                  onClick={() => handleStepExtra(-1)}
                  disabled={extraDays <= 0}
                  aria-label="Kurangi extra days"
                >
                  −
                </button>
                <div className="sched-step-val" aria-live="polite">
                  <strong>{extraDays}</strong>
                  <span>Hari</span>
                </div>
                <button
                  type="button"
                  className="sched-step-btn"
                  onClick={() => handleStepExtra(1)}
                  disabled={extraDays >= 7}
                  aria-label="Tambah extra days"
                >
                  +
                </button>
              </div>
              <div className="sched-duration-badge">
                Total Sewa: <strong>{totalDays} Hari</strong>
                <small>
                  (Paket standar {baseDays} hari{extraDays > 0 ? ` + ${extraDays} hari extra` : ""})
                </small>
              </div>
            </div>
          </div>

          {/* 3. Tipe Pengiriman */}
          <div className="sched-field">
            <label htmlFor="sched-delivery-type">Tipe Pengiriman</label>
            <div className="sched-input-wrap">
              <select
                id="sched-delivery-type"
                value={type}
                onChange={(e) => {
                  setType(e.target.value);
                  setError("");
                }}
              >
                <option value="" disabled>
                  Pilih Tipe Pengiriman
                </option>
                <option value="dalam_kota">
                  Dalam Kota (Ambil/Kurir Lokal - 3 Hari)
                </option>
                <option value="luar_kota">
                  Luar Kota (Ekspedisi - 5 Hari)
                </option>
              </select>
            </div>
          </div>

          {/* Ringkasan Estimasi Jadwal */}
          {eventDate && type && tglAmbil && tglKembali && (
            <div className="sched-preview-box">
              <div className="sched-preview-grid">
                <div>
                  <span>{type === "luar_kota" ? "Estimasi Tiba" : "Ambil Busana"}</span>
                  <strong>{fmtDate(tglAmbil, { day: "numeric", month: "short", year: "numeric" })}</strong>
                </div>
                <div>
                  <span>Hari Pakai</span>
                  <strong className="highlight">
                    {fmtDate(eventDate, { day: "numeric", month: "short", year: "numeric" })}
                  </strong>
                </div>
                <div>
                  <span>{type === "luar_kota" ? "Kirim Balik" : "Pengembalian"}</span>
                  <strong>{fmtDate(tglKembali, { day: "numeric", month: "short", year: "numeric" })}</strong>
                </div>
              </div>
              {availableCount !== null && (
                <div className="sched-avail-pill">
                  <span className="dot dot-green" />
                  <span>
                    <strong>{availableCount}</strong> dari {products.length} koleksi tersedia pada jadwal ini
                  </span>
                </div>
              )}
            </div>
          )}

          {error && (
            <p className="form-error" role="alert" style={{ marginBottom: 0 }}>
              {error}
            </p>
          )}

          {/* Tombol Aksi */}
          <div className="sched-modal-actions">
            <button
              type="button"
              className="btn btn-outline sched-btn-clear"
              onClick={handleClear}
            >
              Clear
            </button>
            <button
              type="submit"
              className="btn btn-primary sched-btn-confirm"
            >
              Confirm
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
