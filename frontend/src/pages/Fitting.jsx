import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { FITTING_SESSIONS, PRODUCTS } from "../data/products";
import { addDays, fmtDateLong, fromISO, genCode, todayISO } from "../utils/format";
import { sendFittingConfirmationEmail } from "../utils/sendEmail";

const QUOTA_PER_SESSION = 4;
const MAX_ITEMS = 3;

const FITTING_STATUS_MAP = {
  pending:   { label: "Menunggu Konfirmasi", cls: "pending" },
  confirmed: { label: "Terkonfirmasi",       cls: "paid" },
  completed: { label: "Selesai Fitting",     cls: "paid" },
  cancelled: { label: "Dibatalkan",          cls: "off" },
};

export default function Fitting() {
  const [params] = useSearchParams();
  const pre = Number(params.get("item"));
  const initialCode = (params.get("code") || "").toUpperCase();
  const initialTab = params.get("tab") === "status" || Boolean(initialCode) ? "status" : "book";

  const { products, fittings, createFitting, findFittingByCode } = useStore();
  const catalog = Array.isArray(products) && products.length ? products : PRODUCTS;
  const options = catalog.filter((p) => !p.booked);

  const [activeTab, setActiveTab] = useState(initialTab);

  // State Form Booking Fitting
  const [date, setDate] = useState("");
  const [session, setSession] = useState(null);
  const [items, setItems] = useState(options.some((p) => p.id === pre) ? [pre] : []);
  const [name, setName] = useState("");
  const [wa, setWa] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [ticket, setTicket] = useState(null);
  const [emailNotice, setEmailNotice] = useState("");

  // State Tab Cek Status Fitting
  const [trackCode, setTrackCode] = useState(initialCode);
  const [trackVerify, setTrackVerify] = useState("");
  const [trackErr, setTrackErr] = useState("");
  const [searching, setSearching] = useState(false);
  const [trackedFitting, setTrackedFitting] = useState(null);

  const isSunday = date && fromISO(date).getDay() === 0;

  const sessions = useMemo(() => {
    const safeFittings = Array.isArray(fittings) ? fittings : [];
    return FITTING_SESSIONS.map((s) => {
      if (!date) return { ...s, left: 0 };
      const bookedReal = safeFittings.filter(
        (f) =>
          f.fittingDate === date &&
          f.status !== "cancelled" &&
          String(f.fittingTime || "").includes(s.label)
      ).length;
      const left = Math.max(0, QUOTA_PER_SESSION - bookedReal);
      return { ...s, left };
    });
  }, [date, fittings]);

  const toggleItem = (id) => {
    setError("");
    setItems((arr) =>
      arr.includes(id)
        ? arr.filter((x) => x !== id)
        : arr.length < MAX_ITEMS
        ? [...arr, id]
        : arr
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!date) return setError("Silakan pilih tanggal fitting.");
    if (isSunday) return setError("Butik tutup di hari Minggu.");
    if (!session) return setError("Silakan pilih sesi fitting.");
    if (!name.trim()) return setError("Nama wajib diisi.");
    if (!/^(\+62|62|0)8\d{7,12}$/.test(wa.replace(/[\s-]/g, ""))) {
      return setError("Nomor WhatsApp tidak valid.");
    }
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) {
      return setError("Format email tidak valid.");
    }

    setError("");
    setEmailNotice("");
    setSubmitting(true);

    try {
      const selectedNames = catalog.filter((p) => items.includes(p.id)).map((p) => p.name);
      const categorySummary = selectedNames.length
        ? selectedNames.join(", ")
        : "Konsultasi di butik";

      const saved = await createFitting({
        code: genCode("FIT", 5),
        customerName: name.trim(),
        whatsapp: wa.trim(),
        email: email.trim() || null,
        fittingDate: date,
        fittingTime: `${session.label} · ${session.time}`,
        category: categorySummary,
        notes: note.trim(),
        status: "confirmed",
      });

      if (saved.email) {
        const res = await sendFittingConfirmationEmail(saved);
        if (res?.sent) {
          setEmailNotice(`Konfirmasi jadwal & PIN rahasia telah dikirim ke ${saved.email}.`);
        } else {
          setEmailNotice(`Simpan Kode Fitting & PIN rahasia di bawah untuk cek status kapan saja.`);
        }
      }

      setTicket({
        code: saved.code,
        secretPin: saved.secretPin,
        name: saved.customerName,
        email: saved.email,
        date: saved.fittingDate,
        session,
        items: selectedNames,
      });
    } catch (err) {
      setError(err.message || "Gagal menyimpan jadwal fitting. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrackFitting = async (e) => {
    e.preventDefault();
    setTrackErr("");
    setTrackedFitting(null);

    const cleanCode = String(trackCode || "").trim().toUpperCase();
    const cleanVerify = String(trackVerify || "").replace(/[^0-9]/g, "");

    if (!cleanCode) {
      setTrackErr("Silakan masukkan Kode Fitting Anda (contoh: FIT-AB12C).");
      return;
    }
    if (!cleanVerify || cleanVerify.length < 6) {
      setTrackErr("Silakan masukkan PIN Rahasia (6 digit) atau Nomor WhatsApp yang digunakan saat booking.");
      return;
    }

    setSearching(true);
    try {
      const found = await findFittingByCode(cleanCode, cleanVerify);
      if (!found) {
        setTrackErr("Jadwal fitting tidak ditemukan. Pastikan Kode Fitting dan PIN Rahasia / Nomor WhatsApp sudah sesuai.");
        return;
      }
      setTrackedFitting(found);
    } catch (err) {
      setTrackErr(err.message || "Gagal mencari jadwal fitting.");
    } finally {
      setSearching(false);
    }
  };

  const reset = () => {
    setDate("");
    setSession(null);
    setItems([]);
    setName("");
    setWa("");
    setEmail("");
    setNote("");
    setTicket(null);
    setEmailNotice("");
  };

  const stInfo = trackedFitting
    ? FITTING_STATUS_MAP[trackedFitting.status] || FITTING_STATUS_MAP.confirmed
    : null;

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <nav className="crumbs"><Link to="/">Beranda</Link> / <span>Fitting</span></nav>
          <h1>Booking &amp; Lacak Sesi Fitting</h1>
          <p>Coba langsung busana pilihan Anda di butik sebelum menyewa. Gratis, maksimal 3 busana per sesi.</p>
        </div>
      </section>

      <section className="container fit-page">
        <aside className="fit-aside">
          <div className="info-card">
            <h4 className="aside-title">Jadwal Sesi</h4>
            <ul className="sched">
              {FITTING_SESSIONS.map((s) => (
                <li key={s.id}>
                  <span>{s.label}</span>
                  <strong>{s.time}</strong>
                </li>
              ))}
            </ul>
            <small className="muted-dark">Buka Senin – Sabtu (WIB). Minggu tutup.</small>
          </div>
          <div className="info-card">
            <h4 className="aside-title">Sebelum Datang</h4>
            <ul className="scheme-list">
              <li>Datang 10 menit sebelum sesi dimulai.</li>
              <li>Tunjukkan kode konfirmasi <strong>FIT-xxxxx</strong> ke staf.</li>
              <li>Simpan <strong>PIN Rahasia (6 digit)</strong> untuk cek status fitting kapan saja.</li>
              <li>Pakai pakaian dalam yang nyaman (manset/tanktop).</li>
              <li>Bawa aksesori atau sepatu yang akan dipakai, jika ada.</li>
            </ul>
          </div>
          <div className="info-card note-card">
            <strong>Fitting tidak mengunci tanggal sewa.</strong>
            <p>Untuk mengamankan busana di tanggal acara, lanjutkan reservasi dari <Link to="/katalog">katalog</Link>.</p>
          </div>
        </aside>

        <div className="fit-card">
          {/* Tab Switcher: Booking vs Cek Status Fitting */}
          <div
            role="tablist"
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 8,
              marginBottom: 22,
              padding: 4,
              background: "var(--cream, #faf7f2)",
              borderRadius: 10,
              border: "1px solid var(--border, #e5dfd5)",
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "book"}
              className={`btn btn-sm ${activeTab === "book" ? "btn-primary" : "btn-ghost"}`}
              style={{ width: "100%", justifyContent: "center" }}
              onClick={() => setActiveTab("book")}
            >
              Booking Sesi Fitting
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "status"}
              className={`btn btn-sm ${activeTab === "status" ? "btn-primary" : "btn-ghost"}`}
              style={{ width: "100%", justifyContent: "center" }}
              onClick={() => setActiveTab("status")}
            >
              Cek Status Fitting
            </button>
          </div>

          {activeTab === "status" ? (
            <div>
              <div className="form-step"><span>🔍</span>Cek Status Booking Fitting</div>
              <p className="hint" style={{ marginTop: 0, marginBottom: 16 }}>
                Masukkan <strong>Kode Fitting</strong> dan <strong>PIN Rahasia (6 Digit)</strong> atau{" "}
                <strong>Nomor WhatsApp</strong> yang digunakan saat mendaftar.
              </p>

              <form onSubmit={handleTrackFitting} noValidate>
                <div className="fit-2col">
                  <div className="fit-row">
                    <label htmlFor="trackFitCode">Kode Fitting</label>
                    <input
                      id="trackFitCode"
                      className="mono"
                      placeholder="Contoh: FIT-AB12C"
                      value={trackCode}
                      onChange={(e) => {
                        setTrackCode(e.target.value.toUpperCase());
                        setTrackErr("");
                      }}
                    />
                  </div>
                  <div className="fit-row">
                    <label htmlFor="trackFitVerify">PIN Rahasia (6 Digit) / No. WhatsApp</label>
                    <input
                      id="trackFitVerify"
                      className="mono"
                      inputMode="numeric"
                      placeholder="Contoh: 482910 atau 081234567890"
                      value={trackVerify}
                      onChange={(e) => {
                        setTrackVerify(e.target.value);
                        setTrackErr("");
                      }}
                    />
                  </div>
                </div>

                {trackErr && <p className="form-error" role="alert">{trackErr}</p>}

                <button type="submit" className="btn btn-primary btn-block" disabled={searching}>
                  {searching ? <><span className="spinner" /> Mencari Jadwal…</> : "Cek Status Fitting"}
                </button>
              </form>

              {trackedFitting && (
                <div className="fit-ticket" style={{ marginTop: 22, textAlign: "left", paddingTop: 20, borderTop: "1px dashed var(--border)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                    <div>
                      <small className="muted-dark">Kode Fitting</small>
                      <div className="mono" style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--maroon-dark)" }}>
                        {trackedFitting.code}
                      </div>
                    </div>
                    <span className={`status-badge ${stInfo.cls}`}>{stInfo.label}</span>
                  </div>

                  <dl className="ticket-detail">
                    <div><dt>Nama</dt><dd>{trackedFitting.customerName}</dd></div>
                    <div><dt>WhatsApp</dt><dd>{trackedFitting.whatsapp}</dd></div>
                    {trackedFitting.email && <div><dt>Email</dt><dd>{trackedFitting.email}</dd></div>}
                    <div><dt>Tanggal</dt><dd>{trackedFitting.fittingDate ? fmtDateLong(trackedFitting.fittingDate) : "-"}</dd></div>
                    <div><dt>Sesi / Jam</dt><dd>{trackedFitting.fittingTime} WIB</dd></div>
                    <div><dt>Busana / Kategori</dt><dd>{trackedFitting.category || "Konsultasi di butik"}</dd></div>
                    {trackedFitting.notes && <div><dt>Catatan</dt><dd>{trackedFitting.notes}</dd></div>}
                  </dl>
                </div>
              )}
            </div>
          ) : !ticket ? (
            <form onSubmit={submit} noValidate>
              <div className="form-step"><span>1</span>Pilih Jadwal</div>
              <div className="fit-row">
                <label htmlFor="fitDate">Tanggal Fitting</label>
                <input
                  type="date"
                  id="fitDate"
                  min={addDays(todayISO(), 1)}
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setSession(null);
                  }}
                />
              </div>
              <div className="fit-row">
                <label>Pilih Sesi</label>
                <div className="sessions">
                  {!date && <p className="hint">Pilih tanggal terlebih dahulu.</p>}
                  {isSunday && <p className="hint warn">Butik tutup di hari Minggu. Silakan pilih tanggal lain.</p>}
                  {date && !isSunday && sessions.map((s) => {
                    const full = s.left <= 0;
                    return (
                      <button
                        type="button"
                        key={s.id}
                        disabled={full}
                        onClick={() => setSession(s)}
                        className={`session ${full ? "full" : ""} ${session?.id === s.id ? "selected" : ""}`}
                      >
                        <span>{s.label}</span>
                        <strong>{s.time}</strong>
                        <small className={`quota ${full ? "none" : s.left <= 2 ? "low" : "ok"}`}>
                          {full ? "Penuh" : s.left <= 2 ? `Sisa ${s.left} slot` : "Tersedia"}
                        </small>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="form-step"><span>2</span>Data Diri</div>
              <div className="fit-2col">
                <div className="fit-row">
                  <label htmlFor="fitName">Nama</label>
                  <input id="fitName" placeholder="Nama lengkap" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="fit-row">
                  <label htmlFor="fitWa">No. WhatsApp</label>
                  <input id="fitWa" type="tel" placeholder="08xxxxxxxxxx" value={wa} onChange={(e) => setWa(e.target.value)} />
                </div>
              </div>
              <div className="fit-row">
                <label htmlFor="fitEmail">Email <small>(opsional, untuk kirim Kode Fitting &amp; PIN Rahasia)</small></label>
                <input
                  id="fitEmail"
                  type="email"
                  placeholder="nama@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="form-step"><span>3</span>Busana yang Ingin Dicoba</div>
              <div className="fit-row">
                <label>Pilih maksimal 3 <small>({items.length}/{MAX_ITEMS} dipilih)</small></label>
                <div className="pick-list">
                  {options.map((p) => {
                    const on = items.includes(p.id);
                    return (
                      <button
                        type="button"
                        key={p.id}
                        className={`pick ${on ? "on" : ""}`}
                        aria-pressed={on}
                        disabled={!on && items.length >= MAX_ITEMS}
                        onClick={() => toggleItem(p.id)}
                      >
                        <img src={p.img} alt="" />
                        <span>{p.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="fit-row">
                <label htmlFor="fitNote">Catatan <small>(opsional)</small></label>
                <textarea
                  id="fitNote"
                  rows={3}
                  placeholder="Contoh: lingkar dada 92 cm, untuk acara lamaran"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              {error && <p className="form-error" role="alert">{error}</p>}
              <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
                {submitting ? <><span className="spinner" /> Menyimpan Jadwal…</> : "Konfirmasi Janji Temu"}
              </button>
            </form>
          ) : (
            <div className="fit-ticket">
              <div className="ticket-check">✓</div>
              <h3>Janji Temu Terkonfirmasi</h3>
              <p className="ticket-sub">Tunjukkan kode ini saat datang ke butik.</p>
              <div className="ticket-code">{ticket.code}</div>
              {ticket.secretPin && (
                <div
                  style={{
                    margin: "10px auto 14px",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    background: "#fef3c7",
                    color: "#92400e",
                    padding: "6px 14px",
                    borderRadius: 8,
                    border: "1px solid #fde68a",
                    fontSize: "0.9rem",
                  }}
                >
                  <span>PIN Rahasia Pelacakan:</span>
                  <strong className="mono" style={{ letterSpacing: "0.12em", fontSize: "1.05rem" }}>
                    {ticket.secretPin}
                  </strong>
                </div>
              )}
              {emailNotice && (
                <p className="hint" style={{ marginTop: 0, marginBottom: 14 }}>
                  {emailNotice}
                </p>
              )}
              <dl className="ticket-detail">
                <div><dt>Nama</dt><dd>{ticket.name}</dd></div>
                {ticket.email && <div><dt>Email</dt><dd>{ticket.email}</dd></div>}
                <div><dt>Tanggal</dt><dd>{fmtDateLong(ticket.date)}</dd></div>
                <div><dt>Sesi</dt><dd>{ticket.session.label} · {ticket.session.time} WIB</dd></div>
                <div><dt>Busana</dt><dd>{ticket.items.length ? ticket.items.join(", ") : "Belum dipilih (konsultasi di butik)"}</dd></div>
              </dl>
              <div style={{ display: "grid", gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  onClick={() => {
                    setTrackCode(ticket.code);
                    setTrackVerify(ticket.secretPin || "");
                    setActiveTab("status");
                  }}
                >
                  Cek Status Fitting Ini
                </button>
                <button type="button" className="btn btn-outline btn-block" onClick={reset}>
                  Buat Janji Lain
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
