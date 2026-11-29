import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SCHEDULE_PROMPTED_KEY, useStore } from "../context/StoreContext";
import { todayISO } from "../utils/format";

export default function ScheduleCheckModal() {
  const navigate = useNavigate();
  const {
    isScheduleModalOpen,
    closeScheduleModal,
    scheduleFilter,
    setScheduleFilter,
    clearScheduleFilter,
  } = useStore();

  const minDate = useMemo(() => todayISO(), []);

  const [eventDate, setEventDate] = useState(scheduleFilter?.eventDate || "");
  const [extraDays, setExtraDays] = useState(scheduleFilter?.extraDays ?? 0);
  const [deliveryType, setDeliveryType] = useState(
    scheduleFilter?.deliveryType || ""
  );
  const [error, setError] = useState("");

  useEffect(() => {
    if (isScheduleModalOpen) {
      setEventDate(scheduleFilter?.eventDate || "");
      setExtraDays(scheduleFilter?.extraDays ?? 0);
      setDeliveryType(scheduleFilter?.deliveryType || "");
      setError("");
    }
  }, [isScheduleModalOpen, scheduleFilter]);

  useEffect(() => {
    if (!isScheduleModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        closeScheduleModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isScheduleModalOpen, closeScheduleModal]);

  if (!isScheduleModalOpen) return null;

  const handleClose = () => {
    try {
      sessionStorage.setItem(SCHEDULE_PROMPTED_KEY, "true");
    } catch {
      // abaikan
    }
    closeScheduleModal();
  };

  const handleStepExtra = (delta) => {
    setExtraDays((prev) => Math.max(0, Math.min(7, prev + delta)));
    setError("");
  };

  const handleClear = () => {
    setEventDate("");
    setExtraDays(0);
    setDeliveryType("");
    setError("");
    clearScheduleFilter();
  };

  const handleConfirm = (e) => {
    e.preventDefault();
    if (!eventDate) {
      setError("Tanggal Pakai wajib dipilih terlebih dahulu.");
      return;
    }
    if (eventDate < minDate) {
      setError("Tanggal Pakai tidak boleh di masa lalu.");
      return;
    }
    if (!deliveryType) {
      setError("Tipe Pengiriman wajib dipilih terlebih dahulu.");
      return;
    }

    setScheduleFilter({
      eventDate,
      extraDays,
      deliveryType,
    });
    try {
      sessionStorage.setItem(SCHEDULE_PROMPTED_KEY, "true");
    } catch {
      // abaikan
    }
    closeScheduleModal();
    navigate("/katalog");
  };

  return (
    <div
      className="sched-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="schedModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="sched-modal-card">
        <div className="sched-modal-header">
          <h3 id="schedModalTitle" className="sched-modal-title">
            Check Jadwal
          </h3>
          <button
            type="button"
            className="sched-modal-close"
            aria-label="Tutup modal Check Jadwal"
            onClick={handleClose}
          >
            ×
          </button>
        </div>

        <form onSubmit={handleConfirm} className="sched-modal-body" noValidate>
          {/* Field 1 — Tanggal Pakai */}
          <div className="sched-field">
            <label htmlFor="sched-event-date">Tanggal Pakai:</label>
            <input
              id="sched-event-date"
              type="date"
              placeholder="dd/mm/yyyy"
              min={minDate}
              value={eventDate}
              onChange={(e) => {
                setEventDate(e.target.value);
                setError("");
              }}
              className="sched-control"
              required
            />
          </div>

          {/* Field 2 — Durasi Extra Days */}
          <div className="sched-field">
            <label>Durasi Extra Days:</label>
            <div className="sched-extra-row">
              <div className="sched-extra-box">
                <button
                  type="button"
                  className="sched-step-btn"
                  onClick={() => handleStepExtra(-1)}
                  disabled={extraDays <= 0}
                  aria-label="Kurangi extra days"
                >
                  -
                </button>
                <span className="sched-step-num" aria-live="polite">
                  {extraDays}
                </span>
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
              <span className="sched-extra-unit">Hari</span>
            </div>
          </div>

          {/* Field 3 — Tipe Pengiriman */}
          <div className="sched-field">
            <label htmlFor="sched-delivery-type">Tipe Pengiriman:</label>
            <select
              id="sched-delivery-type"
              value={deliveryType}
              onChange={(e) => {
                setDeliveryType(e.target.value);
                setError("");
              }}
              className={`sched-control ${!deliveryType ? "is-placeholder" : ""}`}
              required
            >
              <option value="">Pilih Tipe Pengiriman</option>
              <option value="dalam_kota">
                Dalam Kota — Pickup di Butik (3 Hari • Gratis Ongkir)
              </option>
              <option value="luar_kota">
                Luar Kota — Delivery Ekspedisi (5 Hari)
              </option>
            </select>
          </div>

          {error && (
            <p className="sched-error" role="alert">
              {error}
            </p>
          )}

          {/* Footer Tombol (Rata Kanan Bawah) */}
          <div className="sched-modal-footer">
            <button
              type="button"
              className="sched-btn-clear"
              onClick={handleClear}
            >
              Clear
            </button>
            <button type="submit" className="sched-btn-confirm">
              Confirm
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
