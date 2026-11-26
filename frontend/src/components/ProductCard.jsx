import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { itemRentalPrice, rupiah } from "../utils/format";
import { HeartIcon } from "./Icons";

export default function ProductCard({ p }) {
  const { isFav, toggleFav, scheduleFilter, isProductConflictOnSchedule } = useStore();
  const fav = isFav(p.id);
  const hasScheduleFilter = Boolean(scheduleFilter?.eventDate);
  const scheduleConflict = hasScheduleFilter && isProductConflictOnSchedule(p.id);
  const isUnavailableOnDate = scheduleConflict || (hasScheduleFilter && p.booked);

  const activeType = scheduleFilter?.deliveryType || scheduleFilter?.type || "dalam_kota";
  const displayPrice = hasScheduleFilter ? itemRentalPrice(p, activeType) : p.price;
  const displayDays =
    (activeType === "luar_kota" ? 5 : 3) + (hasScheduleFilter ? Number(scheduleFilter?.extraDays || 0) : 0);

  return (
    <article className={`product ${isUnavailableOnDate ? "product-unavail-date" : ""}`}>
      <Link to={`/produk/${p.id}`} className="p-link" aria-label={p.name}>
        <div className="p-img">
          <img src={p.img} alt={p.name} loading="lazy" />
          <span
            className={`p-tag ${
              isUnavailableOnDate ? "booked date-conflict" : p.booked ? "booked" : ""
            }`}
          >
            {isUnavailableOnDate ? "Tidak Tersedia di Tanggal Ini" : p.tag}
          </span>
        </div>
        <div className="p-body">
          <div className="p-cat">{p.cat === "pria" ? "Pria" : "Wanita"} · {p.sub}</div>
          <h3 className="p-name">{p.name}</h3>
          <div className="p-sizes">{p.sizes.map((s) => <span key={s}>{s}</span>)}</div>
          <div className="p-foot">
            <div className="p-price">
              <strong>{rupiah(displayPrice)}</strong> <small>/ {displayDays} hari</small>
            </div>
            <div className="p-dep">Deposit<br />{rupiah(p.deposit)}</div>
          </div>
        </div>
      </Link>
      <button
        className={`p-fav ${fav ? "on" : ""}`}
        aria-label={fav ? "Hapus dari favorit" : "Simpan ke favorit"}
        aria-pressed={fav}
        onClick={() => toggleFav(p.id)}
      >
        <HeartIcon />
      </button>
    </article>
  );
}
