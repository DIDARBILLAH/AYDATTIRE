import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { fmtDate } from "../utils/format";
import { BagIcon, MenuIcon, SearchIcon, WaIcon } from "./Icons";
import ScheduleCheckModal from "./ScheduleCheckModal";

const NAV = [
  { to: "/", label: "Beranda", end: true },
  { to: "/katalog", label: "Katalog" },
  { to: "/fitting", label: "Fitting" },
  { to: "/cara-sewa", label: "Cara Sewa" },
  { to: "/kontak", label: "Kontak" },
];

function CalendarCheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="nav-sched-icon" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M16 3v4M8 3v4M3 10h18" />
      <path d="m9.5 15 2 2 3.5-4" />
    </svg>
  );
}

function Header() {
  const { cartCount, state, myOrderIds, scheduleFilter, openScheduleModal } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  // Hitung jumlah pesanan aktif milik perangkat / akun lokal ini
  const myCount = Array.isArray(myOrderIds)
    ? state.orders.filter((o) => myOrderIds.includes(String(o.id).trim().toUpperCase())).length
    : 0;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const scheduleSummary = scheduleFilter?.eventDate
    ? `Check Jadwal (${fmtDate(scheduleFilter.eventDate, { day: "numeric", month: "short" })})`
    : "Check Jadwal";

  return (
    <header className={`navbar ${scrolled ? "scrolled" : ""}`}>
      <div className="container nav-inner">
        <Link to="/" className="logo">AYDAT<span>TIRE</span></Link>
        <nav className={`nav-links ${open ? "open" : ""}`}>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? "active" : "")}>
              {n.label}
            </NavLink>
          ))}
          {/* Untuk tampilan drawer mobile jika menu samping dibuka */}
          <NavLink to="/pesanan" className={({ isActive }) => `nav-orders mobile-only ${isActive ? "active" : ""}`}>
            <span>Pesanan Saya</span>
            {myCount > 0 && <em className="nav-pill">{myCount}</em>}
          </NavLink>
        </nav>
        <div className="nav-actions">
          <button
            type="button"
            className={`nav-sched-btn ${scheduleFilter?.eventDate ? "active" : ""}`}
            onClick={openScheduleModal}
            title="Check Jadwal"
            aria-label="Check Jadwal"
          >
            <CalendarCheckIcon />
            <span>{scheduleSummary}</span>
          </button>
          <Link to="/katalog" className="icon-btn hide-sm" aria-label="Cari"><SearchIcon /></Link>
          <Link to="/keranjang" className="icon-btn cart-btn" aria-label={`Keranjang (${cartCount})`}>
            <BagIcon />
            {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
          </Link>
          <Link to="/pesanan" className="btn btn-primary btn-sm nav-orders-btn hide-sm">
            <span>Pesanan Saya</span>
            {myCount > 0 && <em className="nav-pill-badge">{myCount}</em>}
          </Link>
          <button className="icon-btn menu-toggle" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <MenuIcon />
          </button>
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <>
      <footer className="footer">
        <div className="container footer-grid">
          <div>
            <Link to="/" className="logo light">AYDAT<span>TIRE</span></Link>
            <p className="muted">Penyewaan kebaya, beskap, basofi, dan jas untuk setiap momen spesial Anda.</p>
          </div>
          <div>
            <h5>Katalog</h5>
            <Link to="/katalog?kategori=wanita">Kebaya Wanita</Link>
            <Link to="/katalog?kategori=pria">Beskap &amp; Jas Pria</Link>
            <Link to="/katalog">Semua Koleksi</Link>
          </div>
          <div>
            <h5>Layanan</h5>
            <Link to="/fitting">Booking Fitting</Link>
            <Link to="/cara-sewa">Cara Sewa</Link>
            <Link to="/pesanan">Pesanan Saya</Link>
          </div>
          <div>
            <h5>Kontak</h5>
            <p className="muted">Senin – Sabtu · 10.00 – 18.00 WIB</p>
            <p className="muted">WhatsApp: 0812-0000-0000</p>
            <p className="muted">Instagram: @aydattire</p>
          </div>
        </div>
        <div className="container footer-bottom">
          <small>© 2026 AYDATTIRE. Semua hak dilindungi.</small>
          <Link to="/admin" className="footer-admin-link">Portal Admin</Link>
        </div>
      </footer>
      <a href="https://wa.me/6281200000000" target="_blank" rel="noopener noreferrer" className="wa-float" aria-label="Chat WhatsApp">
        <WaIcon />
      </a>
    </>
  );
}

export default function Layout() {
  return (
    <>
      <Header />
      <main>
        <Outlet />
      </main>
      <Footer />
      <ScheduleCheckModal />
    </>
  );
}
