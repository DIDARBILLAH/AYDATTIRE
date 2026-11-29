// ===================== Store global (Supabase + Fallback LocalStorage) =====================
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from "react";
import { defaultCustomSize, PAYMENT_HOLD_MINUTES, PRODUCTS, SUBCATS } from "../data/products";
import { isSupabaseConfigured, supabase, uploadOrderFile } from "../lib/supabase";
import { addDays, buildSchedule, isBookedDate, genSecretPin, genTrackingToken, mapLegacyToDualStatus, todayISO } from "../utils/format";

const KEY = "aydattire:v1";
const PRODUCTS_KEY = "aydattire:products:v1";
const CATEGORIES_KEY = "aydattire:categories:v1";
const ADMIN_SESSION_KEY = "aydattire:admin:v1";
const EXPENSES_KEY = "aydattire:expenses:v1";
const TARGETS_KEY = "aydattire:targets:v1";
const FITTINGS_KEY = "aydattire:fittings:v1";
const AUDIT_LOGS_KEY = "aydattire:audit_logs:v1";
const SHIPPING_ZONES_KEY = "aydattire:shipping_zones:v1";

export const DEFAULT_SHIPPING_ZONES = [
  { id: "jawa_bali", label: "Pulau Jawa & Bali (Estimasi 1–2 Hari)", price: 25000 },
  { id: "sumatra_kalimantan_sulawesi", label: "Sumatra, Kalimantan, Sulawesi & Nusa Tenggara (2–4 Hari)", price: 50000 },
  { id: "maluku_papua", label: "Maluku & Papua (3–6 Hari)", price: 90000 },
];

function loadLocalShippingZones() {
  try {
    const raw = localStorage.getItem(SHIPPING_ZONES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((z) => ({
          id: String(z.id || "").trim(),
          label: String(z.label || z.id || "").trim(),
          price: Math.max(0, Number(z.price) || 0),
        }));
      }
    }
  } catch {}
  return DEFAULT_SHIPPING_ZONES;
}
export const SCHEDULE_FILTER_SESSION_KEY = "ayd_schedule_filter";
export const SCHEDULE_PROMPTED_KEY = "ayd_schedule_prompted";
export const SCHEDULE_MODAL_DISMISSED_KEY = SCHEDULE_PROMPTED_KEY;
export const MY_ORDERS_KEY = "ayd_my_order_ids";

export const DEFAULT_EXPENSE_CATEGORIES = [
  "Laundry & Dry Clean",
  "Perawatan & Permak Busana",
  "Kemasan & Packaging",
  "Operasional Butik",
  "Ekspedisi & Transportasi",
  "Pemasaran & Promosi",
];

const DEFAULT_EXPENSES = [
  { id: 1, category_name: "Laundry & Dry Clean", amount: 150000, expense_date: todayISO(), description: "Cuci kering 3 set kebaya beludru & beskap", receipt_url: null },
  { id: 2, category_name: "Kemasan & Packaging", amount: 85000, expense_date: todayISO(), description: "Beli 5 cover baju anti-debu & hanger kayu", receipt_url: null },
];

function loadLocalExpenses() {
  try {
    const raw = localStorage.getItem(EXPENSES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return DEFAULT_EXPENSES;
}

function loadLocalFittings() {
  try {
    const raw = localStorage.getItem(FITTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function loadLocalAuditLogs() {
  try {
    const raw = localStorage.getItem(AUDIT_LOGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function mapDbFitting(row) {
  return {
    id: row.id,
    code: row.code,
    secretPin: row.secret_pin || row.secretPin || "",
    customerName: row.customer_name || row.customerName || "",
    whatsapp: row.whatsapp || "",
    email: row.email || "",
    fittingDate: row.fitting_date || row.fittingDate || "",
    fittingTime: row.fitting_time || row.fittingTime || "",
    category: row.category || "",
    notes: row.notes || "",
    status: row.status || "confirmed",
    createdAt: row.created_at ? new Date(row.created_at).getTime() : (row.createdAt || Date.now()),
  };
}

function loadLocalTarget() {
  const now = new Date();
  const def = {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    revenue_target: 15000000,
    booking_target: 25,
    profit_target: 10000000,
  };
  try {
    const raw = localStorage.getItem(TARGETS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return { ...def, ...parsed };
    }
  } catch {}
  return def;
}

function loadLocalMyOrderIds() {
  try {
    const raw = localStorage.getItem(MY_ORDERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((id) => String(id).trim().toUpperCase()).filter(Boolean);
      }
    }
  } catch {
    // abaikan
  }
  return [];
}

function loadSessionScheduleFilter() {
  try {
    const raw = sessionStorage.getItem(SCHEDULE_FILTER_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const delivery = parsed?.deliveryType || parsed?.type;
      if (parsed && parsed.eventDate && delivery) {
        const normalizedType = delivery === "luar_kota" ? "luar_kota" : "dalam_kota";
        return {
          eventDate: String(parsed.eventDate),
          extraDays: Math.max(0, Math.min(7, Number(parsed.extraDays) || 0)),
          deliveryType: normalizedType,
          type: normalizedType,
        };
      }
    }
  } catch {
    // abaikan
  }
  return null;
}

export const DEFAULT_CATEGORIES = [
  {
    id: "wanita",
    label: "Kebaya Wanita",
    shortLabel: "Wanita",
    subcategories: [...(SUBCATS.wanita || ["Kebaya Modern", "Kutubaru", "Encim", "Wisuda", "Pengantin"])],
  },
  {
    id: "pria",
    label: "Beskap & Jas Pria",
    shortLabel: "Pria",
    subcategories: [...(SUBCATS.pria || ["Beskap Tradisional", "Basofi", "Jas"])],
  },
];

function loadLocalCategories() {
  try {
    const raw = localStorage.getItem(CATEGORIES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((c) => ({
          id: String(c.id || "").trim().toLowerCase(),
          label: String(c.label || c.id || "").trim(),
          shortLabel: String(c.shortLabel || c.label || c.id || "").trim(),
          subcategories: Array.isArray(c.subcategories) ? c.subcategories : [],
        }));
      }
    }
  } catch {
    // abaikan
  }
  return DEFAULT_CATEGORIES;
}

const initial = {
  cart: { schedule: null, items: [] }, // schedule: { type, eventDate }
  orders: [],
  favorites: [],
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...initial, ...JSON.parse(raw) } : initial;
  } catch {
    return initial;
  }
}

function loadLocalProducts() {
  try {
    const raw = localStorage.getItem(PRODUCTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((p) => {
          let cleanImg =
            typeof p.img === "string"
              ? p.img.trim()
              : p.img?.url || p.img?.publicUrl || "";
          if (!cleanImg || cleanImg === "[object Object]") {
            cleanImg = "/assets/img/hero.jpg";
          }
          return { ...p, img: cleanImg };
        });
      }
    }
  } catch {
    // abaikan error
  }
  return PRODUCTS;
}

function loadLocalAdmin() {
  try {
    const raw = localStorage.getItem(ADMIN_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function mapDbOrder(row) {
  const schedule =
    Array.isArray(row.schedule) && row.schedule.length
      ? row.schedule
      : buildSchedule(row.type, row.event_date);

  const dual = mapLegacyToDualStatus(row.status, row.payment, Boolean(row.balance_verified || row.paid_at));
  const bookingStatus = row.booking_status || row.bookingStatus || dual.booking_status;
  const paymentStatus = row.payment_status || row.paymentStatus || dual.payment_status;
  const trackingToken = row.tracking_token || row.trackingToken || row.id;

  return {
    id: row.id,
    trackingToken,
    bookingStatus,
    paymentStatus,
    customer: row.customer || {},
    type: row.type,
    eventDate: row.event_date,
    tglAmbil: row.tgl_ambil || schedule[0]?.date || row.event_date,
    tglPakai: row.tgl_pakai || row.event_date,
    tglKembali: row.tgl_kembali || schedule.find((s) => s.role === "kembali")?.date || row.event_date,
    tglSelesaiLaundry: row.tgl_selesai_laundry || schedule[schedule.length - 1]?.date || row.event_date,
    schedule,
    items: (row.order_items || []).map((it) => ({
      id: it.id,
      productId: Number(it.product_id),
      name: it.name,
      img: it.img,
      sub: it.sub,
      size: it.size,
      price: it.price,
      deposit: it.deposit,
      ukuran: it.ukuran || {},
      customSize: it.custom_size || { isCustom: false, ld: "", panjang: "", pinggang: "", note: "" },
    })),
    security: row.security,
    payment: row.payment,
    totals: row.totals || {},
    refund: row.refund || null,
    status: row.status,
    payMethod: row.pay_method || row.payMethod || null,
    proofUrl: row.proof_url || row.proofUrl || "",
    proofName: row.proof_name || row.proofName || null,
    ktpUrl: row.ktp_url || row.ktpUrl || null,
    secretPin: row.secret_pin || row.secretPin || null,
    balanceProofUrl: row.balance_proof_url || row.balanceProofUrl || "",
    balancePayMethod: row.balance_pay_method || row.balance_method || row.balancePayMethod || row.balanceMethod || "",
    balanceMethod: row.balance_method || row.balanceMethod || row.balance_pay_method || row.balancePayMethod || "",
    balancePaidAt: row.balance_paid_at
      ? (typeof row.balance_paid_at === "number" ? row.balance_paid_at : new Date(row.balance_paid_at).getTime())
      : row.balancePaidAt
      ? (typeof row.balancePaidAt === "number" ? row.balancePaidAt : new Date(row.balancePaidAt).getTime())
      : null,
    balanceVerified: Boolean(row.balance_verified ?? row.balanceVerified ?? false),
    outboundShipment: (() => {
      const ob = row.outbound_shipment || row.outboundShipment;
      if (!ob || typeof ob !== "object") return null;
      return {
        courier: ob.courier || "JNE",
        number: ob.number || "",
        shippingCost: Math.max(0, Number(ob.shipping_cost ?? ob.shippingCost ?? 0)),
        proofUrl: ob.proof_url || ob.proofUrl || "",
        proofName: ob.proof_name || ob.proofName || "",
        shippedAt: ob.shipped_at || ob.shippedAt || null,
      };
    })(),
    shippingDeduction: Math.max(
      0,
      Number(
        row.shipping_deduction ??
          row.shippingDeduction ??
          row.outbound_shipment?.shipping_cost ??
          row.outbound_shipment?.shippingCost ??
          row.outboundShipment?.shippingCost ??
          0
      )
    ),
    returnShipment: row.return_shipment || row.returnShipment || null,
    returnInspection: row.return_inspection || row.returnInspection || null,
    depositStatus: row.deposit_status || row.depositStatus || "holding",
    depositPenalty: Number(row.deposit_penalty ?? row.depositPenalty ?? 0),
    depositRefundProofUrl: row.deposit_refund_proof_url || row.depositRefundProofUrl || null,
    createdAt: row.created_at ? new Date(row.created_at).getTime() : (row.createdAt || Date.now()),
    expiresAt: row.expires_at ? new Date(row.expires_at).getTime() : (row.expiresAt || Date.now() + PAYMENT_HOLD_MINUTES * 60000),
    paidAt: row.paid_at ? new Date(row.paid_at).getTime() : (row.paidAt || null),
  };
}

function reducer(state, action) {
  switch (action.type) {
    case "cart/add": {
      const { productId, size, schedule, customSize, product } = action;
      const baseCustom = customSize || defaultCustomSize(product);
      const sameSchedule =
        state.cart.schedule &&
        state.cart.schedule.type === schedule.type &&
        state.cart.schedule.eventDate === schedule.eventDate &&
        (Number(state.cart.schedule.extraDays) || 0) === (Number(schedule.extraDays) || 0);
      const base = sameSchedule ? state.cart.items : [];
      const exists = base.some((i) => i.productId === productId);
      const items = exists
        ? base.map((i) =>
            i.productId === productId
              ? { ...i, size, customSize: i.customSize || baseCustom }
              : i
          )
        : [...base, { productId, size, customSize: baseCustom }];
      return { ...state, cart: { schedule, items } };
    }
    case "cart/remove": {
      const items = state.cart.items.filter((i) => i.productId !== action.productId);
      return { ...state, cart: { schedule: items.length ? state.cart.schedule : null, items } };
    }
    case "cart/size":
      return {
        ...state,
        cart: { ...state.cart, items: state.cart.items.map((i) => (i.productId === action.productId ? { ...i, size: action.size } : i)) },
      };
    case "cart/customSize":
      return {
        ...state,
        cart: {
          ...state.cart,
          items: state.cart.items.map((i) => {
            if (i.productId !== action.productId) return i;
            const prev = i.customSize || defaultCustomSize(action.product);
            return { ...i, customSize: { ...prev, ...action.customSize } };
          }),
        },
      };
    case "cart/schedule":
      return { ...state, cart: { ...state.cart, schedule: action.schedule } };
    case "cart/clear":
      return { ...state, cart: initial.cart };

    case "orders/set": {
      const prevMap = new Map((state.orders || []).map((o) => [o.id, o]));
      const merged = (action.orders || []).map((incoming) => {
        const prev = prevMap.get(incoming.id);
        if (!prev) return incoming;
        return {
          ...incoming,
          ktpUrl: incoming.ktpUrl || prev.ktpUrl || null,
          secretPin: incoming.secretPin || prev.secretPin || null,
          balanceProofUrl: incoming.balanceProofUrl || prev.balanceProofUrl || null,
          balancePayMethod: incoming.balancePayMethod || prev.balancePayMethod || null,
          balancePaidAt: incoming.balancePaidAt || prev.balancePaidAt || null,
          balanceVerified: Boolean(incoming.balanceVerified || prev.balanceVerified),
        };
      });
      return { ...state, orders: merged };
    }
    case "order/create": {
      const filtered = state.orders.filter((o) => o.id !== action.order.id);
      return { ...state, orders: [action.order, ...filtered] };
    }
    case "order/update":
      return { ...state, orders: state.orders.map((o) => (o.id === action.id ? { ...o, ...action.patch } : o)) };

    case "fav/toggle": {
      const has = state.favorites.includes(action.id);
      return { ...state, favorites: has ? state.favorites.filter((f) => f !== action.id) : [...state.favorites, action.id] };
    }
    default:
      return state;
  }
}

const StoreCtx = createContext(null);

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  const [products, setProducts] = useState(loadLocalProducts);
  const [categories, setCategories] = useState(loadLocalCategories);
  const [loadingProducts, setLoadingProducts] = useState(isSupabaseConfigured);
  const [loadingOrders, setLoadingOrders] = useState(isSupabaseConfigured);
  const [dbError, setDbError] = useState("");

  // Admin Auth state (Supabase Auth + Demo Fallback)
  const [adminUser, setAdminUser] = useState(loadLocalAdmin);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);

  // Jejak ID pesanan lokal per browser (Privacy Filter: pelanggan hanya melihat pesanannya sendiri)
  const [myOrderIds, setMyOrderIds] = useState(loadLocalMyOrderIds);

  // Modul Keuangan & Target Bulanan Blueprint (Expenses & Monthly Targets)
  const [expenses, setExpenses] = useState(loadLocalExpenses);
  const [expenseCategories] = useState(DEFAULT_EXPENSE_CATEGORIES);
  const [monthlyTarget, setMonthlyTargetState] = useState(loadLocalTarget);
  const [shippingZones, setShippingZonesState] = useState(loadLocalShippingZones);

  // Modul Jadwal Fitting Pelanggan (public.fittings)
  const [fittings, setFittings] = useState(loadLocalFittings);
  const [loadingFittings, setLoadingFittings] = useState(isSupabaseConfigured);

  // Modul Audit Log Keamanan Admin (public.audit_logs — Blueprint Bab 13)
  const [auditLogs, setAuditLogs] = useState(loadLocalAuditLogs);
  const [loadingAuditLogs, setLoadingAuditLogs] = useState(false);

  const refreshAuditLogs = useCallback(async () => {
    if (!supabase) return loadLocalAuditLogs();
    setLoadingAuditLogs(true);
    try {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (!error && Array.isArray(data)) {
        setAuditLogs(data);
        try {
          localStorage.setItem(AUDIT_LOGS_KEY, JSON.stringify(data));
        } catch {}
        return data;
      }
    } catch {
      // fallback lokal
    } finally {
      setLoadingAuditLogs(false);
    }
    return loadLocalAuditLogs();
  }, []);

  const recordAuditLog = useCallback(
    async ({ action, entityType, entityId = null, details = null }) => {
      const entry = {
        id: Date.now() + Math.floor(Math.random() * 1000),
        user_email: adminUser?.email || "system",
        action: String(action || "UPDATE"),
        entity_type: String(entityType || "system"),
        entity_id: entityId ? String(entityId) : null,
        details: details || null,
        created_at: new Date().toISOString(),
      };

      setAuditLogs((prev) => {
        const next = [entry, ...prev].slice(0, 150);
        try {
          localStorage.setItem(AUDIT_LOGS_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });

      if (supabase) {
        try {
          const { error } = await supabase.from("audit_logs").insert({
            user_email: entry.user_email,
            action: entry.action,
            entity_type: entry.entity_type,
            entity_id: entry.entity_id,
            details: entry.details,
          });
          if (error) {
            console.warn("[StoreContext] audit_logs insert warning:", error.message);
          }
        } catch {
          // abaikan error non-fatal pada audit_logs
        }
      }
      return entry;
    },
    [adminUser]
  );

  const recordPayment = useCallback(
    async ({ orderId, paymentType, amount, paymentMethod, proofUrl = null, status = "verified", notes = null }) => {
      const cleanAmount = Math.max(0, Math.round(Number(amount) || 0));
      if (!orderId || !cleanAmount) return null;
      if (supabase) {
        try {
          await supabase.from("payments").insert({
            order_id: orderId,
            payment_type: paymentType || "dp",
            amount: cleanAmount,
            payment_method: paymentMethod || "Transfer Manual",
            proof_url: proofUrl || null,
            status,
            verified_by: adminUser?.email || "Admin",
            notes,
            paid_at: new Date().toISOString(),
          });
        } catch {
          // abaikan jika tabel belum dimigrasi
        }
      }
      return true;
    },
    [adminUser]
  );

  const refreshFittings = useCallback(async () => {
    if (!supabase) {
      setLoadingFittings(false);
      return loadLocalFittings();
    }
    setLoadingFittings(true);
    try {
      const { data, error } = await supabase
        .from("fittings")
        .select("*")
        .order("created_at", { ascending: false });
      if (!error && Array.isArray(data)) {
        const mapped = data.map(mapDbFitting);
        setFittings(mapped);
        try {
          localStorage.setItem(FITTINGS_KEY, JSON.stringify(mapped));
        } catch {}
        return mapped;
      }
    } catch {
      // fallback lokal jika tabel belum dibuat
    } finally {
      setLoadingFittings(false);
    }
    return loadLocalFittings();
  }, []);

  const refreshExpenses = useCallback(async () => {
    if (!supabase) return;
    try {
      const { data, error } = await supabase
        .from("expenses")
        .select("*")
        .order("expense_date", { ascending: false });
      if (!error && data) {
        setExpenses(data);
        localStorage.setItem(EXPENSES_KEY, JSON.stringify(data));
      }
    } catch {
      // fallback ke data lokal
    }
  }, []);

  const refreshMonthlyTarget = useCallback(async () => {
    if (!supabase) return;
    try {
      const now = new Date();
      const { data, error } = await supabase
        .from("monthly_targets")
        .select("*")
        .eq("year", now.getFullYear())
        .eq("month", now.getMonth() + 1)
        .maybeSingle();
      if (!error && data) {
        setMonthlyTargetState(data);
        localStorage.setItem(TARGETS_KEY, JSON.stringify(data));
      }
    } catch {
      // fallback ke data lokal
    }
  }, []);

  useEffect(() => {
    refreshExpenses();
    refreshMonthlyTarget();
    refreshFittings();
    refreshAuditLogs();
  }, [refreshExpenses, refreshMonthlyTarget, refreshFittings, refreshAuditLogs]);

  const claimMyOrderId = useCallback((orderId) => {
    if (!orderId) return;
    const cleanId = String(orderId).trim().toUpperCase();
    if (!cleanId) return;
    setMyOrderIds((prev) => {
      if (prev.includes(cleanId)) return prev;
      const next = [cleanId, ...prev];
      try {
        localStorage.setItem(MY_ORDERS_KEY, JSON.stringify(next));
      } catch {
        // abaikan
      }
      return next;
    });
  }, []);

  // Filter Jadwal Sewa Global (disimpan di sessionStorage agar tidak muncul terus-menerus di setiap refresh)
  const [scheduleFilter, setScheduleFilterState] = useState(loadSessionScheduleFilter);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.location.pathname === "/" && !sessionStorage.getItem(SCHEDULE_PROMPTED_KEY);
    } catch {
      return window.location.pathname === "/";
    }
  });

  const openScheduleModal = useCallback(() => {
    setIsScheduleModalOpen(true);
  }, []);

  const closeScheduleModal = useCallback(() => {
    setIsScheduleModalOpen(false);
    try {
      sessionStorage.setItem(SCHEDULE_PROMPTED_KEY, "true");
    } catch {
      // abaikan
    }
  }, []);

  const setScheduleFilter = useCallback(
    (filter) => {
      const rawDelivery = filter?.deliveryType || filter?.type;
      if (!filter || !filter.eventDate || !rawDelivery) {
        setScheduleFilterState(null);
        try {
          sessionStorage.removeItem(SCHEDULE_FILTER_SESSION_KEY);
        } catch {
          // abaikan
        }
        return null;
      }
      const normalizedType = rawDelivery === "luar_kota" ? "luar_kota" : "dalam_kota";
      const normalized = {
        eventDate: String(filter.eventDate),
        extraDays: Math.max(0, Math.min(7, Number(filter.extraDays) || 0)),
        deliveryType: normalizedType,
        type: normalizedType,
      };
      setScheduleFilterState(normalized);
      try {
        sessionStorage.setItem(SCHEDULE_FILTER_SESSION_KEY, JSON.stringify(normalized));
        sessionStorage.setItem(SCHEDULE_PROMPTED_KEY, "true");
      } catch {
        // abaikan
      }
      // Sinkronkan juga ke jadwal keranjang bila sudah ada item di keranjang
      if (state.cart.items.length > 0) {
        dispatch({
          type: "cart/schedule",
          schedule: {
            type: normalized.deliveryType,
            deliveryType: normalized.deliveryType,
            eventDate: normalized.eventDate,
            extraDays: normalized.extraDays,
          },
        });
      }
      return normalized;
    },
    [state.cart.items.length]
  );

  const clearScheduleFilter = useCallback(() => {
    setScheduleFilterState(null);
    try {
      sessionStorage.removeItem(SCHEDULE_FILTER_SESSION_KEY);
    } catch {
      // abaikan
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
    } catch {
      // abaikan
    }
  }, [products]);

  useEffect(() => {
    try {
      localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
    } catch {
      // abaikan
    }
  }, [categories]);

  // Sinkronkan subkategori / kategori baru yang ditemukan dari daftar produk
  useEffect(() => {
    if (!Array.isArray(products) || !products.length) return;
    setCategories((prev) => {
      let changed = false;
      const next = prev.map((c) => ({ ...c, subcategories: [...c.subcategories] }));
      products.forEach((p) => {
        const catId = String(p?.cat || "").trim().toLowerCase();
        const subName = String(p?.sub || "").trim();
        if (!catId) return;
        let foundCat = next.find((c) => c.id === catId);
        if (!foundCat) {
          const cap = catId.charAt(0).toUpperCase() + catId.slice(1);
          foundCat = {
            id: catId,
            label: `Koleksi ${cap}`,
            shortLabel: cap,
            subcategories: subName ? [subName] : [],
          };
          next.push(foundCat);
          changed = true;
        } else if (subName && !foundCat.subcategories.includes(subName)) {
          foundCat.subcategories.push(subName);
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [products]);

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }
    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        if (data?.session?.user) {
          const u = { email: data.session.user.email, id: data.session.user.id, mode: "supabase" };
          setAdminUser(u);
          localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(u));
        }
      })
      .catch(() => {
        // Jika gagal terhubung ke Supabase Auth, tetap gunakan sesi lokal jika ada
      })
      .finally(() => {
        if (mounted) setAuthLoading(false);
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        const u = { email: session.user.email, id: session.user.id, mode: "supabase" };
        setAdminUser(u);
        localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(u));
      } else {
        const local = loadLocalAdmin();
        if (local?.mode !== "demo") {
          setAdminUser(null);
          localStorage.removeItem(ADMIN_SESSION_KEY);
        }
      }
    });

    return () => {
      mounted = false;
      sub?.subscription?.unsubscribe();
    };
  }, []);

  const findProduct = useCallback(
    (id) => products.find((p) => p.id === Number(id)) || PRODUCTS.find((p) => p.id === Number(id)),
    [products]
  );

  // Ambil katalog produk dari Supabase (fallback ke localStorage / PRODUCTS statis)
  const refreshProducts = useCallback(async () => {
    if (!supabase) {
      const local = loadLocalProducts();
      setProducts(local);
      setLoadingProducts(false);
      return local;
    }
    setLoadingProducts(true);
    try {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .order("id", { ascending: true });
      if (error) throw error;
      if (data && data.length > 0) {
        const mapped = data.map((r) => ({
          id: Number(r.id),
          name: r.name,
          cat: r.cat,
          sub: r.sub,
          img: r.img,
          price: r.price,
          deposit: r.deposit,
          sizes: r.sizes || [],
          color: r.color,
          tema: r.tema || [],
          tag: r.tag || "Tersedia",
          booked: Boolean(r.booked),
          bahan: r.bahan || "",
          ukuran: r.ukuran || { LD: "", Panjang: "", Pinggang: "" },
          aksesori: r.aksesori || undefined,
        }));
        setProducts(mapped);
        setDbError("");
        return mapped;
      }
      const local = loadLocalProducts();
      setProducts(local);
      return local;
    } catch (err) {
      setDbError(err.message || "Gagal memuat katalog dari Supabase, memakai data lokal.");
      const local = loadLocalProducts();
      setProducts(local);
      return local;
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  // Ambil daftar pesanan beserta order_items dari Supabase
  const refreshOrders = useCallback(async () => {
    if (!supabase) {
      setLoadingOrders(false);
      return;
    }
    setLoadingOrders(true);
    try {
      const { data, error } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      if (data) {
        dispatch({ type: "orders/set", orders: data.map(mapDbOrder) });
        setDbError("");
      }
    } catch (err) {
      setDbError(err.message || "Gagal sinkronisasi pesanan dari Supabase.");
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    refreshProducts();
    refreshOrders();
  }, [refreshProducts, refreshOrders]);

  // Peta tanggal yang sudah terkunci oleh pesanan aktif/terbayar/pending yang belum expired
  const bookedDatesByProduct = useMemo(() => {
    const map = {};
    const now = Date.now();
    state.orders.forEach((o) => {
      const isHoldActive = o.status === "pending" && (o.expiresAt > now || Boolean(o.proofUrl));
      const isConfirmed = ["paid", "active", "returned"].includes(o.status);
      if (!isHoldActive && !isConfirmed) return;

      const dates = [];
      if (o.tglAmbil && o.tglSelesaiLaundry) {
        let cur = o.tglAmbil;
        while (cur <= o.tglSelesaiLaundry) {
          dates.push(cur);
          cur = addDays(cur, 1);
        }
      } else if (Array.isArray(o.schedule)) {
        o.schedule.forEach((s) => dates.push(s.date));
      }

      (o.items || []).forEach((it) => {
        const pid = Number(it.productId);
        if (!map[pid]) map[pid] = new Set();
        dates.forEach((d) => map[pid].add(d));
      });
    });
    return map;
  }, [state.orders]);

  // Cek apakah sebuah produk bentrok dengan rentang jadwal sewa (pesanan aktif & kalender ketersediaan)
  const isProductConflictOnSchedule = useCallback(
    (productId, customFilter = null) => {
      const filter = customFilter || scheduleFilter;
      if (!filter || !filter.eventDate) return false;
      const pid = Number(productId);
      const deliveryType = filter.deliveryType || filter.type || "dalam_kota";

      const sched = buildSchedule(
        deliveryType,
        filter.eventDate,
        filter.extraDays || 0
      );
      if (!sched.length) return false;

      const start = sched[0].date;
      const end = sched[sched.length - 1].date;
      let cur = start;
      while (cur <= end) {
        if (isBookedDate(pid, cur, bookedDatesByProduct)) return true;
        cur = addDays(cur, 1);
      }
      return false;
    },
    [scheduleFilter, bookedDatesByProduct]
  );

  const api = useMemo(() => {
    const cartItems = state.cart.items
      .map((i) => {
        const product = findProduct(i.productId);
        if (!product) return null;
        return {
          ...i,
          product,
          customSize: { ...defaultCustomSize(product), ...(i.customSize || {}) },
        };
      })
      .filter(Boolean);

    const subcatsMap = {};
    categories.forEach((c) => {
      subcatsMap[c.id] = Array.isArray(c.subcategories) ? c.subcategories : [];
    });

    const getCategoryLabel = (catId) => {
      const found = categories.find((c) => c.id === catId);
      if (found) return found.label;
      if (catId === "wanita") return "Kebaya Wanita";
      if (catId === "pria") return "Beskap & Jas Pria";
      return catId ? catId.charAt(0).toUpperCase() + catId.slice(1) : "-";
    };

    return {
      state,
      products,
      categories,
      subcatsMap,
      getCategoryLabel,
      loadingProducts,
      loadingOrders,
      dbError,
      isSupabaseConfigured,
      bookedDatesByProduct,
      scheduleFilter,
      rentalScheduleFilter: scheduleFilter,
      isScheduleModalOpen,
      openScheduleModal,
      closeScheduleModal,
      setScheduleFilter,
      setRentalScheduleFilter: setScheduleFilter,
      clearScheduleFilter,
      clearRentalScheduleFilter: clearScheduleFilter,
      isProductConflictOnSchedule,
      cartItems,
      cartCount: cartItems.length,
      myOrderIds,
      myOrdersCount: myOrderIds.length,
      claimMyOrderId,
      getProductById: findProduct,
      refreshProducts,
      refreshOrders,

      // ---------- Manajemen Kategori & Subkategori (Admin) ----------
      addCategory: ({ id, label, shortLabel, initialSub }) => {
        const cleanLabel = String(label || "").trim();
        if (!cleanLabel) throw new Error("Nama kategori wajib diisi.");
        const slug = String(id || cleanLabel)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "");
        if (!slug) throw new Error("ID kategori tidak valid.");

        setCategories((prev) => {
          if (prev.some((c) => c.id === slug)) {
            throw new Error(`Kategori dengan kode "${slug}" sudah ada.`);
          }
          const cleanSub = String(initialSub || "").trim();
          return [
            ...prev,
            {
              id: slug,
              label: cleanLabel,
              shortLabel: String(shortLabel || cleanLabel).trim(),
              subcategories: cleanSub ? [cleanSub] : ["Koleksi Umum"],
            },
          ];
        });
        return slug;
      },

      updateCategory: (catId, patch) => {
        setCategories((prev) =>
          prev.map((c) =>
            c.id === catId
              ? {
                  ...c,
                  label: patch.label !== undefined ? String(patch.label).trim() : c.label,
                  shortLabel:
                    patch.shortLabel !== undefined ? String(patch.shortLabel).trim() : c.shortLabel,
                }
              : c
          )
        );
      },

      deleteCategory: (catId) => {
        const usedCount = products.filter((p) => p.cat === catId).length;
        if (usedCount > 0) {
          throw new Error(
            `Kategori ini masih digunakan oleh ${usedCount} produk. Pindahkan atau hapus produk tersebut terlebih dahulu.`
          );
        }
        setCategories((prev) => prev.filter((c) => c.id !== catId));
      },

      addSubcategory: (catId, subName) => {
        const cleanSub = String(subName || "").trim();
        if (!cleanSub) throw new Error("Nama subkategori wajib diisi.");
        setCategories((prev) =>
          prev.map((c) => {
            if (c.id !== catId) return c;
            const exists = c.subcategories.some(
              (s) => s.toLowerCase() === cleanSub.toLowerCase()
            );
            if (exists) return c;
            return {
              ...c,
              subcategories: [...c.subcategories, cleanSub],
            };
          })
        );
        return cleanSub;
      },

      removeSubcategory: (catId, subName) => {
        setCategories((prev) =>
          prev.map((c) =>
            c.id === catId
              ? {
                  ...c,
                  subcategories: c.subcategories.filter((s) => s !== subName),
                }
              : c
          )
        );
      },

      // ---------- Admin Auth ----------
      adminUser,
      authLoading,
      adminLogin: async (email, password) => {
        const cleanEmail = email.trim().toLowerCase();
        if (supabase) {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });
          if (!error && data?.user) {
            const u = { email: data.user.email, id: data.user.id, mode: "supabase" };
            setAdminUser(u);
            localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(u));
            return u;
          }
          // Fallback akun demo jika belum membuat user di Supabase Auth atau saat mode demo
          if (cleanEmail === "admin@aydattire.com" && password === "admin123") {
            const u = { email: cleanEmail, id: "demo-admin", mode: "demo" };
            setAdminUser(u);
            localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(u));
            return u;
          }
          throw new Error(error?.message || "Email atau kata sandi salah.");
        }
        if (cleanEmail === "admin@aydattire.com" && password === "admin123") {
          const u = { email: cleanEmail, id: "demo-admin", mode: "demo" };
          setAdminUser(u);
          localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(u));
          return u;
        }
        throw new Error("Kredensial tidak valid. Gunakan akun demo: admin@aydattire.com / admin123");
      },
      adminLogout: async () => {
        if (supabase) {
          await supabase.auth.signOut().catch(() => {});
        }
        setAdminUser(null);
        localStorage.removeItem(ADMIN_SESSION_KEY);
      },

      // ---------- Cart ----------
      addToCart: (productId, size, schedule, customSize) =>
        dispatch({ type: "cart/add", productId, size, schedule, customSize, product: findProduct(productId) }),
      removeFromCart: (productId) => dispatch({ type: "cart/remove", productId }),
      setItemSize: (productId, size) => dispatch({ type: "cart/size", productId, size }),
      setItemCustomSize: (productId, customSize) =>
        dispatch({ type: "cart/customSize", productId, customSize, product: findProduct(productId) }),
      setCartSchedule: (schedule) => dispatch({ type: "cart/schedule", schedule }),
      clearCart: () => dispatch({ type: "cart/clear" }),

      // ---------- Orders ----------
      createOrder: async (order) => {
        const now = Date.now();
        const expiresAtMs = now + PAYMENT_HOLD_MINUTES * 60000;
        const sched = order.schedule?.length ? order.schedule : buildSchedule(order.type, order.eventDate);
        const tglAmbil = sched[0]?.date || order.eventDate;
        const tglPakai = sched.find((s) => s.role === "pakai")?.date || order.eventDate;
        const tglKembali = sched.find((s) => s.role === "kembali")?.date || order.eventDate;
        const tglSelesaiLaundry = sched.find((s) => s.role === "laundry")?.date || tglKembali;

        const trackingToken = order.trackingToken || genTrackingToken();
        const secretPin = order.secretPin || genSecretPin();
        const initialDual = mapLegacyToDualStatus("pending", order.payment, false);
        const bookingStatus = order.bookingStatus || initialDual.booking_status;
        const paymentStatus = order.paymentStatus || initialDual.payment_status;

        const full = {
          ...order,
          trackingToken,
          secretPin,
          ktpUrl: null,
          bookingStatus,
          paymentStatus,
          returnInspection: null,
          schedule: sched,
          tglAmbil,
          tglPakai,
          tglKembali,
          tglSelesaiLaundry,
          createdAt: now,
          expiresAt: expiresAtMs,
          status: "pending",
          depositStatus: "holding",
          balanceProofUrl: null,
          balancePayMethod: null,
          balancePaidAt: null,
          balanceVerified: false,
        };

        if (supabase) {
          const baseInsert = {
            id: full.id,
            tracking_token: trackingToken,
            booking_status: bookingStatus,
            payment_status: paymentStatus,
            customer: full.customer,
            type: full.type,
            event_date: full.eventDate,
            tgl_ambil: tglAmbil,
            tgl_pakai: tglPakai,
            tgl_kembali: tglKembali,
            tgl_selesai_laundry: tglSelesaiLaundry,
            schedule: sched,
            security: full.security,
            payment: full.payment,
            totals: full.totals,
            refund: full.refund,
            status: "pending",
            deposit_status: "holding",
            ktp_url: null,
            secret_pin: secretPin,
            created_at: new Date(now).toISOString(),
            expires_at: new Date(expiresAtMs).toISOString(),
          };

          let { error: orderErr } = await supabase.from("orders").insert(baseInsert);
          if (orderErr && (orderErr.message?.includes("ktp_url") || orderErr.message?.includes("secret_pin"))) {
            // Fallback aman jika kolom migrasi belum dijalankan di Supabase
            const { ktp_url: _k, secret_pin: _s, ...legacyInsert } = baseInsert;
            const retry = await supabase.from("orders").insert(legacyInsert);
            orderErr = retry.error;
          }
          if (orderErr) throw new Error(`Gagal menyimpan pesanan ke database: ${orderErr.message}`);

          const itemsPayload = full.items.map((it) => ({
            order_id: full.id,
            product_id: it.productId,
            name: it.name,
            img: it.img,
            sub: it.sub,
            size: it.size,
            price: it.price,
            deposit: it.deposit,
            ukuran: it.ukuran || {},
            custom_size: it.customSize || defaultCustomSize(findProduct(it.productId)),
          }));
          const { error: itemsErr } = await supabase.from("order_items").insert(itemsPayload);
          if (itemsErr) throw new Error(`Gagal menyimpan detail item pesanan: ${itemsErr.message}`);

          // Catat invoice & status history awal secara aman (async/await + try/catch)
          try {
            const { error: invErr } = await supabase.from("invoices").insert({
              order_id: full.id,
              invoice_number: `INV/${new Date().getFullYear()}/${full.id}`,
              subtotal: Number(full.totals?.subtotal || full.totals?.rental || 0),
              deposit_amount: Number(full.totals?.deposit || 0),
              shipping_fee: Number(full.totals?.shipping || 0),
              total_amount: Number(full.totals?.grandTotal || 0),
              amount_paid: 0,
              balance_due: Number(full.totals?.grandTotal || 0),
              status: "unpaid",
            });
            if (invErr) console.warn("[StoreContext] invoices insert warning:", invErr.message);
          } catch {
            // abaikan jika tabel invoices belum tersedia
          }

          try {
            const { error: histErr } = await supabase.from("booking_status_histories").insert({
              order_id: full.id,
              booking_status: bookingStatus,
              payment_status: paymentStatus,
              note: "Pesanan dibuat (Guest Checkout)",
            });
            if (histErr) console.warn("[StoreContext] booking_status_histories insert warning:", histErr.message);
          } catch {
            // abaikan jika tabel booking_status_histories belum tersedia
          }
        }

        dispatch({ type: "order/create", order: full });
        claimMyOrderId(full.id);
        return full;
      },

      updateOrder: async (id, patch) => {
        const existing = state.orders.find((o) => o.id === id);
        if (patch.status === "paid" && !patch.proofUrl && !existing?.proofUrl) {
          throw new Error(
            "Tidak dapat mengonfirmasi pembayaran karena pelanggan belum mengunggah foto bukti transfer."
          );
        }

        // Sinkronisasi status booking dan status pembayaran Blueprint
        let nextBookingStatus = patch.bookingStatus;
        let nextPaymentStatus = patch.paymentStatus;
        let nextLegacyStatus = patch.status;

        if (patch.bookingStatus && !patch.status) {
          if (patch.bookingStatus === "confirmed") nextLegacyStatus = "paid";
          else if (patch.bookingStatus === "rented") nextLegacyStatus = "active";
          else if (patch.bookingStatus === "return_process") nextLegacyStatus = "returned";
          else if (patch.bookingStatus === "completed") nextLegacyStatus = "completed";
          else if (patch.bookingStatus === "cancelled") nextLegacyStatus = "cancelled";
          else if (patch.bookingStatus === "expired") nextLegacyStatus = "expired";
        } else if (patch.status && !patch.bookingStatus) {
          const mapped = mapLegacyToDualStatus(patch.status, existing?.payment, Boolean(patch.balanceVerified || existing?.balanceVerified));
          nextBookingStatus = mapped.booking_status;
          if (!patch.paymentStatus) nextPaymentStatus = mapped.payment_status;
        }

        const consolidatedPatch = {
          ...patch,
          ...(nextLegacyStatus ? { status: nextLegacyStatus } : {}),
          ...(nextBookingStatus ? { bookingStatus: nextBookingStatus } : {}),
          ...(nextPaymentStatus ? { paymentStatus: nextPaymentStatus } : {}),
        };

        if (supabase) {
          const dbPatch = {};
          if (consolidatedPatch.status !== undefined) dbPatch.status = consolidatedPatch.status;
          if (consolidatedPatch.bookingStatus !== undefined) dbPatch.booking_status = consolidatedPatch.bookingStatus;
          if (consolidatedPatch.paymentStatus !== undefined) dbPatch.payment_status = consolidatedPatch.paymentStatus;
          if (consolidatedPatch.returnInspection !== undefined) dbPatch.return_inspection = consolidatedPatch.returnInspection;
          if (consolidatedPatch.paidAt !== undefined) dbPatch.paid_at = consolidatedPatch.paidAt ? new Date(consolidatedPatch.paidAt).toISOString() : null;
          if (consolidatedPatch.payMethod !== undefined) dbPatch.pay_method = consolidatedPatch.payMethod;
          if (consolidatedPatch.proofUrl !== undefined) dbPatch.proof_url = consolidatedPatch.proofUrl;
          if (consolidatedPatch.proofName !== undefined) dbPatch.proof_name = consolidatedPatch.proofName;
          if (consolidatedPatch.balanceProofUrl !== undefined) dbPatch.balance_proof_url = consolidatedPatch.balanceProofUrl;
          if (consolidatedPatch.balancePayMethod !== undefined) dbPatch.balance_pay_method = consolidatedPatch.balancePayMethod;
          if (consolidatedPatch.balancePaidAt !== undefined) {
            dbPatch.balance_paid_at = consolidatedPatch.balancePaidAt
              ? new Date(consolidatedPatch.balancePaidAt).toISOString()
              : null;
          }
          if (consolidatedPatch.balanceVerified !== undefined) dbPatch.balance_verified = Boolean(consolidatedPatch.balanceVerified);
          if (consolidatedPatch.outboundShipment !== undefined) {
            if (consolidatedPatch.outboundShipment && typeof consolidatedPatch.outboundShipment === "object") {
              dbPatch.outbound_shipment = {
                courier: consolidatedPatch.outboundShipment.courier || "JNE",
                number: consolidatedPatch.outboundShipment.number || "",
                shipping_cost: Math.max(
                  0,
                  Number(
                    consolidatedPatch.outboundShipment.shippingCost ??
                      consolidatedPatch.outboundShipment.shipping_cost ??
                      0
                  )
                ),
                proof_url: consolidatedPatch.outboundShipment.proofUrl || consolidatedPatch.outboundShipment.proof_url || "",
                proof_name: consolidatedPatch.outboundShipment.proofName || consolidatedPatch.outboundShipment.proof_name || "",
                shipped_at: consolidatedPatch.outboundShipment.shippedAt || consolidatedPatch.outboundShipment.shipped_at || new Date().toISOString(),
              };
            } else {
              dbPatch.outbound_shipment = null;
            }
          }
          if (consolidatedPatch.returnShipment !== undefined) dbPatch.return_shipment = consolidatedPatch.returnShipment;
          if (consolidatedPatch.refund !== undefined) dbPatch.refund = consolidatedPatch.refund;
          if (consolidatedPatch.depositStatus !== undefined) dbPatch.deposit_status = consolidatedPatch.depositStatus;
          if (consolidatedPatch.depositPenalty !== undefined) dbPatch.deposit_penalty = consolidatedPatch.depositPenalty;
          if (consolidatedPatch.depositRefundProofUrl !== undefined) dbPatch.deposit_refund_proof_url = consolidatedPatch.depositRefundProofUrl;

          if (Object.keys(dbPatch).length > 0) {
            const { error } = await supabase.from("orders").update(dbPatch).eq("id", id);
            if (error) {
              const isIgnorableCol =
                error.message?.includes("balance_") ||
                error.message?.includes("booking_status") ||
                error.message?.includes("return_inspection");
              if (!isIgnorableCol) {
                throw new Error(`Gagal memperbarui pesanan: ${error.message}`);
              }
            }
          }

          if (consolidatedPatch.bookingStatus || consolidatedPatch.paymentStatus) {
            try {
              const { error: histErr } = await supabase.from("booking_status_histories").insert({
                order_id: id,
                booking_status: consolidatedPatch.bookingStatus || existing?.bookingStatus || "pending_payment",
                payment_status: consolidatedPatch.paymentStatus || existing?.paymentStatus || "unpaid",
                note: patch.note || "Pembaruan status",
                changed_by: adminUser?.email || "Admin",
              });
              if (histErr) console.warn("[StoreContext] booking_status_histories warning:", histErr.message);
            } catch {
              // abaikan error non-fatal
            }
          }
        }
        dispatch({ type: "order/update", id, patch: consolidatedPatch });

        // Catat transaksi ke tabel payments & audit_logs sesuai Blueprint
        if (consolidatedPatch.status === "paid" && existing?.status === "pending") {
          recordPayment({
            orderId: id,
            paymentType: existing?.payment === "dp" ? "dp" : "full",
            amount: existing?.totals?.payNow || 0,
            paymentMethod: consolidatedPatch.payMethod || existing?.payMethod || "Transfer Manual",
            proofUrl: consolidatedPatch.proofUrl || existing?.proofUrl || null,
            notes: existing?.payment === "dp" ? "Verifikasi pembayaran DP" : "Verifikasi pembayaran Lunas",
          });
        }
        if (consolidatedPatch.depositStatus === "refunded" || consolidatedPatch.depositStatus === "penalized") {
          const depTotal = Number(existing?.totals?.deposit || 0);
          const shipDed = Number(
            consolidatedPatch.shippingDeduction ??
              consolidatedPatch.outboundShipment?.shippingCost ??
              existing?.shippingDeduction ??
              existing?.outboundShipment?.shippingCost ??
              0
          );
          const pen = Number(consolidatedPatch.depositPenalty || 0);
          const refundAmt = Math.max(0, depTotal - shipDed - pen);
          if (refundAmt > 0) {
            recordPayment({
              orderId: id,
              paymentType: "deposit_refund",
              amount: refundAmt,
              paymentMethod: existing?.refund?.bank ? `Transfer ${existing.refund.bank}` : "Transfer Refund",
              proofUrl: consolidatedPatch.depositRefundProofUrl || null,
              notes: "Pengembalian sisa deposit pasca inspeksi QC",
            });
          }
          if (pen > 0) {
            recordPayment({
              orderId: id,
              paymentType: "penalty",
              amount: pen,
              paymentMethod: "Potongan Deposit",
              notes: consolidatedPatch.returnInspection?.inspectorNotes || "Potongan denda inspeksi QC",
            });
          }
        }
        if (adminUser) {
          recordAuditLog({
            action: consolidatedPatch.returnInspection
              ? "INSPEKSI_QC_DEPOSIT"
              : consolidatedPatch.bookingStatus
              ? `UBAH_STATUS_${String(consolidatedPatch.bookingStatus).toUpperCase()}`
              : "UPDATE_PESANAN",
            entityType: "order",
            entityId: id,
            details: {
              bookingStatus: consolidatedPatch.bookingStatus || existing?.bookingStatus,
              paymentStatus: consolidatedPatch.paymentStatus || existing?.paymentStatus,
              depositStatus: consolidatedPatch.depositStatus || existing?.depositStatus,
              depositPenalty: consolidatedPatch.depositPenalty,
            },
          });
        }
      },

      uploadBalanceProof: async (orderId, file, payMethod = "Transfer Manual") => {
        let uploadedUrl = "";
        if (file) {
          const res = await uploadOrderFile(file, "payments", `${orderId}-pelunasan`);
          uploadedUrl =
            typeof res === "string" ? res.trim() : res?.url || res?.publicUrl || "";
          if (!uploadedUrl || uploadedUrl === "[object Object]") {
            throw new Error("Gagal mendapatkan URL bukti transfer pelunasan.");
          }
        }
        const paidAtIso = new Date().toISOString();
        const paidAtMs = new Date(paidAtIso).getTime();

        if (supabase) {
          const dbPayload = {
            balance_proof_url: uploadedUrl,
            balance_paid_at: paidAtIso,
            balance_verified: false,
          };
          if (payMethod) {
            dbPayload.balance_pay_method = payMethod;
          }
          const { error } = await supabase
            .from("orders")
            .update(dbPayload)
            .eq("id", orderId);
          if (error && !error.message?.includes("balance_")) {
            throw new Error(`Gagal menyimpan data pelunasan ke database: ${error.message}`);
          }
        }

        const patch = {
          balanceProofUrl: uploadedUrl,
          balancePayMethod: payMethod,
          balanceMethod: payMethod,
          balancePaidAt: paidAtMs,
          balanceVerified: false,
        };
        dispatch({ type: "order/update", id: orderId, patch });
        return { url: uploadedUrl, publicUrl: uploadedUrl, ...patch };
      },

      verifyBalancePayment: async (orderId, method = null) => {
        try {
          const existing = state.orders.find((o) => o.id === orderId);
          if (!existing) {
            throw new Error(`Pesanan dengan ID ${orderId} tidak ditemukan.`);
          }

          const isCashOrWa =
            typeof method === "string" &&
            (method.toLowerCase().includes("tunai") || method.toLowerCase().includes("wa"));

          if (!isCashOrWa && !existing.balanceProofUrl) {
            throw new Error(
              "Tidak dapat mengonfirmasi pembayaran karena pelanggan belum mengunggah foto bukti transfer."
            );
          }

          const paidAtMs = existing.balancePaidAt || Date.now();
          const paidAtIso = new Date(paidAtMs).toISOString();
          const updatedMethod =
            method || existing.balancePayMethod || existing.balanceMethod || "Pelunasan Terverifikasi";
          const nextStatus = existing.status === "pending" ? "paid" : existing.status;

          if (supabase) {
            const updatePayload = {
              balance_verified: true,
              status: nextStatus,
            };
            if (!existing.balancePaidAt) {
              updatePayload.balance_paid_at = paidAtIso;
            }
            if (method || !existing.balancePayMethod) {
              updatePayload.balance_pay_method = updatedMethod;
            }
            const { error } = await supabase
              .from("orders")
              .update(updatePayload)
              .eq("id", orderId);
            if (error) {
              console.error("[StoreContext] verifyBalancePayment Supabase error:", error);
              if (!error.message?.includes("balance_")) {
                throw new Error(`Gagal memverifikasi pelunasan di Supabase: ${error.message}`);
              }
            }
          }

          const patch = {
            balanceVerified: true,
            status: nextStatus,
            balancePaidAt: paidAtMs,
            balancePayMethod: updatedMethod,
            balanceMethod: updatedMethod,
          };
          dispatch({ type: "order/update", id: orderId, patch });
          recordPayment({
            orderId,
            paymentType: "balance",
            amount: existing?.totals?.payLater || 0,
            paymentMethod: updatedMethod,
            proofUrl: existing?.balanceProofUrl || null,
            notes: "Verifikasi pelunasan sisa tagihan H-1",
          });
          recordAuditLog({
            action: "VERIFIKASI_PELUNASAN",
            entityType: "order",
            entityId: orderId,
            details: { method: updatedMethod, amount: existing?.totals?.payLater || 0 },
          });
          return patch;
        } catch (err) {
          console.error("[StoreContext] verifyBalancePayment error:", err);
          throw new Error(err.message || "Gagal memverifikasi pelunasan pesanan.");
        }
      },

      updateOutboundShipment: async (orderId, { courier = "JNE", number = "", shippingCost = 0, proofFile = null }) => {
        const cleanNumber = String(number || "").trim().toUpperCase();
        const cleanShippingCost = Math.max(0, Math.round(Number(shippingCost) || 0));
        if (!cleanNumber) {
          throw new Error("Nomor resi pengiriman wajib diisi.");
        }

        const existing = state.orders.find((o) => o.id === orderId);
        let proofUrl = existing?.outboundShipment?.proofUrl || "";
        let proofName = existing?.outboundShipment?.proofName || "";

        if (proofFile) {
          const res = await uploadOrderFile(proofFile, "shipments", `${orderId}-outbound`);
          proofUrl = res?.url || res?.publicUrl || proofUrl;
          proofName = proofFile.name || proofName;
        }

        const shippedAtIso = new Date().toISOString();
        const outboundPayload = {
          courier: courier || "JNE",
          number: cleanNumber,
          shipping_cost: cleanShippingCost,
          proof_url: proofUrl,
          proof_name: proofName,
          shipped_at: shippedAtIso,
        };

        if (supabase) {
          const { error } = await supabase
            .from("orders")
            .update({
              outbound_shipment: outboundPayload,
            })
            .eq("id", orderId);

          if (error) {
            console.error("[StoreContext] updateOutboundShipment error:", error);
            throw new Error(`Gagal menyimpan resi pengiriman ke Supabase: ${error.message}`);
          }
        }

        const patch = {
          outboundShipment: {
            courier: courier || "JNE",
            number: cleanNumber,
            shippingCost: cleanShippingCost,
            proofUrl,
            proofName,
            shippedAt: shippedAtIso,
          },
          shippingDeduction: cleanShippingCost,
        };
        dispatch({ type: "order/update", id: orderId, patch });
        return patch.outboundShipment;
      },

      updateRefundInfo: async (orderId, refundData) => {
        try {
          if (!orderId) throw new Error("ID pesanan tidak valid.");
          const cleanBank = String(refundData?.bank || "BCA").trim();
          const cleanNumber = String(refundData?.number || "").replace(/\s/g, "");
          const cleanHolder = String(refundData?.holder || "").trim();

          if (!cleanNumber || cleanNumber.length < 6) {
            throw new Error("Nomor rekening minimal 6 digit angka.");
          }
          if (!cleanHolder) {
            throw new Error("Nama pemilik rekening wajib diisi.");
          }

          const refundPayload = {
            bank: cleanBank,
            number: cleanNumber,
            holder: cleanHolder,
          };

          if (supabase) {
            const { error } = await supabase
              .from("orders")
              .update({ refund: refundPayload })
              .eq("id", orderId);
            if (error) {
              console.error("[StoreContext] updateRefundInfo error:", error);
              throw new Error(`Gagal menyimpan rekening refund ke database: ${error.message}`);
            }
          }

          dispatch({ type: "order/update", id: orderId, patch: { refund: refundPayload } });
          return refundPayload;
        } catch (err) {
          console.error("[StoreContext] updateRefundInfo exception:", err);
          throw err;
        }
      },

      saveOrderRefund: async (orderId, refundData) => {
        try {
          if (!orderId) throw new Error("ID pesanan tidak valid.");
          const cleanBank = String(refundData?.bank || "BCA").trim();
          const cleanNumber = String(refundData?.number || "").replace(/\s/g, "");
          const cleanHolder = String(refundData?.holder || "").trim();

          if (!cleanNumber || cleanNumber.length < 6) {
            throw new Error("Nomor rekening minimal 6 digit angka.");
          }
          if (!cleanHolder) {
            throw new Error("Nama pemilik rekening wajib diisi.");
          }

          const refundPayload = {
            bank: cleanBank,
            number: cleanNumber,
            holder: cleanHolder,
          };

          if (supabase) {
            const { error } = await supabase
              .from("orders")
              .update({ refund: refundPayload })
              .eq("id", orderId);
            if (error) {
              console.error("[StoreContext] saveOrderRefund error:", error);
              throw new Error(`Gagal menyimpan rekening refund ke database: ${error.message}`);
            }
          }

          dispatch({ type: "order/update", id: orderId, patch: { refund: refundPayload } });
          return refundPayload;
        } catch (err) {
          console.error("[StoreContext] saveOrderRefund exception:", err);
          throw err;
        }
      },

      // ---------- CRUD Katalog Produk (Admin) ----------
      createProduct: async (productData) => {
        const nextId = products.reduce((max, p) => Math.max(max, Number(p.id) || 0), 0) + 1;
        let cleanImg =
          typeof productData.img === "string"
            ? productData.img.trim()
            : productData.img?.url || productData.img?.publicUrl || "";
        if (!cleanImg || cleanImg === "[object Object]") {
          cleanImg = "/assets/img/hero.jpg";
        }

        const newProduct = {
          id: productData.id ? Number(productData.id) : nextId,
          name: productData.name.trim(),
          cat: productData.cat || "wanita",
          sub: productData.sub.trim(),
          img: cleanImg,
          price: Number(productData.price) || 0,
          deposit: Number(productData.deposit) || 0,
          sizes: Array.isArray(productData.sizes) && productData.sizes.length ? productData.sizes : ["M", "L"],
          color: productData.color || "Merah",
          tema: Array.isArray(productData.tema) ? productData.tema : ["Pernikahan"],
          tag: productData.booked ? "Penuh" : productData.tag || "Tersedia",
          booked: Boolean(productData.booked),
          bahan: productData.bahan?.trim() || "",
          ukuran: {
            LD: productData.ukuran?.LD || "88–96 cm",
            Panjang: productData.ukuran?.Panjang || "65 cm",
            Pinggang: productData.ukuran?.Pinggang || "70–78 cm",
          },
          aksesori: Array.isArray(productData.aksesori) && productData.aksesori.length ? productData.aksesori : undefined,
        };

        if (supabase) {
          const { error } = await supabase.from("products").insert({
            id: newProduct.id,
            name: newProduct.name,
            cat: newProduct.cat,
            sub: newProduct.sub,
            img: newProduct.img,
            price: newProduct.price,
            deposit: newProduct.deposit,
            sizes: newProduct.sizes,
            color: newProduct.color,
            tema: newProduct.tema,
            tag: newProduct.tag,
            booked: newProduct.booked,
            bahan: newProduct.bahan,
            ukuran: newProduct.ukuran,
            aksesori: newProduct.aksesori || null,
          });
          if (error) throw new Error(`Gagal menambah produk ke Supabase: ${error.message}`);
        }

        setProducts((prev) => [...prev, newProduct]);
        return newProduct;
      },

      updateProduct: async (id, patch) => {
        const targetId = Number(id);
        const existing = findProduct(targetId);
        if (!existing) throw new Error("Produk tidak ditemukan.");

        let cleanImg = existing.img;
        if (patch.img !== undefined) {
          const raw =
            typeof patch.img === "string"
              ? patch.img.trim()
              : patch.img?.url || patch.img?.publicUrl || "";
          cleanImg = raw && raw !== "[object Object]" ? raw : existing.img || "/assets/img/hero.jpg";
        }

        const updated = {
          ...existing,
          ...patch,
          id: targetId,
          img: cleanImg,
          price: patch.price !== undefined ? Number(patch.price) : existing.price,
          deposit: patch.deposit !== undefined ? Number(patch.deposit) : existing.deposit,
          booked: patch.booked !== undefined ? Boolean(patch.booked) : existing.booked,
          tag:
            patch.tag !== undefined
              ? patch.tag
              : patch.booked === true
              ? "Penuh"
              : patch.booked === false && existing.tag === "Penuh"
              ? "Tersedia"
              : existing.tag,
          ukuran: patch.ukuran ? { ...existing.ukuran, ...patch.ukuran } : existing.ukuran,
        };

        if (supabase) {
          const { error } = await supabase
            .from("products")
            .update({
              name: updated.name,
              cat: updated.cat,
              sub: updated.sub,
              img: updated.img,
              price: updated.price,
              deposit: updated.deposit,
              sizes: updated.sizes,
              color: updated.color,
              tema: updated.tema,
              tag: updated.tag,
              booked: updated.booked,
              bahan: updated.bahan,
              ukuran: updated.ukuran,
              aksesori: updated.aksesori || null,
            })
            .eq("id", targetId);
          if (error) throw new Error(`Gagal memperbarui produk di Supabase: ${error.message}`);
        }

        setProducts((prev) => prev.map((p) => (p.id === targetId ? updated : p)));
        return updated;
      },

      deleteProduct: async (id) => {
        const targetId = Number(id);
        if (supabase) {
          const { error } = await supabase.from("products").delete().eq("id", targetId);
          if (error) throw new Error(`Gagal menghapus produk dari Supabase: ${error.message}`);
        }
        setProducts((prev) => prev.filter((p) => p.id !== targetId));
      },

      uploadFile: async (file, folder = "uploads", prefix = "file") => {
        const res = await uploadOrderFile(file, folder, prefix);
        const resolvedUrl = res?.url || res?.publicUrl || null;
        return {
          ...res,
          url: resolvedUrl,
          publicUrl: resolvedUrl,
        };
      },
      getOrder: (id) => state.orders.find((o) => o.id === id || o.trackingToken === id),

      // Cari pesanan berdasarkan tracking token acak atau Order ID (Blueprint Bab 7.3)
      findOrderByTrackingToken: async (token) => {
        if (!token) return null;
        const clean = String(token).trim();
        const local = state.orders.find(
          (o) =>
            (o.trackingToken && o.trackingToken.toLowerCase() === clean.toLowerCase()) ||
            (o.id && o.id.toUpperCase() === clean.toUpperCase())
        );
        if (local) return local;

        if (supabase) {
          try {
            const { data, error } = await supabase
              .from("orders")
              .select("*, order_items(*)")
              .or(`tracking_token.eq.${clean},id.eq.${clean.toUpperCase()}`)
              .maybeSingle();
            if (!error && data) {
              const mapped = mapDbOrder(data);
              dispatch({ type: "order/create", order: mapped });
              claimMyOrderId(mapped.id);
              return mapped;
            }
          } catch {
            // abaikan
          }
        }
        return null;
      },

      // Cari pesanan berdasarkan Kode Pesanan + Kode Rahasia (PIN 6 Digit) atau Nomor WhatsApp
      findOrderByCodeAndVerify: async (orderCode, verifyInput) => {
        const cleanCode = String(orderCode || "").trim().toUpperCase();
        const cleanRaw = String(verifyInput || "").trim();
        const cleanDigits = cleanRaw.replace(/[^0-9]/g, "");
        if (!cleanCode || !cleanDigits) return null;

        const matchesVerify = (o) => {
          if (!o) return false;
          const pin = String(o.secretPin || "").trim();
          const pinMatch = Boolean(pin && pin === cleanDigits);
          const phoneRaw = String(o.customer?.wa || o.customer?.phone || "").replace(/[^0-9]/g, "");
          const phoneMatch =
            cleanDigits.length >= 8 &&
            phoneRaw.length >= 8 &&
            (phoneRaw.endsWith(cleanDigits.slice(-8)) || cleanDigits.endsWith(phoneRaw.slice(-8)));
          return pinMatch || phoneMatch;
        };

        const local = state.orders.find(
          (o) => String(o.id || "").trim().toUpperCase() === cleanCode && matchesVerify(o)
        );
        if (local) return local;

        if (supabase) {
          try {
            const { data, error } = await supabase
              .from("orders")
              .select("*, order_items(*)")
              .eq("id", cleanCode)
              .maybeSingle();
            if (!error && data) {
              const mapped = mapDbOrder(data);
              if (matchesVerify(mapped)) {
                dispatch({ type: "order/create", order: mapped });
                claimMyOrderId(mapped.id);
                return mapped;
              }
            }
          } catch {
            // abaikan
          }
        }
        return null;
      },

      // ---------- Modul Jadwal Fitting Pelanggan (public.fittings) ----------
      fittings,
      loadingFittings,
      refreshFittings,

      createFitting: async (fittingData) => {
        const secretPin = fittingData.secretPin || genSecretPin();
        const code = String(fittingData.code || "").trim().toUpperCase();
        const nowIso = new Date().toISOString();

        const newFitting = {
          id: Date.now(),
          code,
          secretPin,
          customerName: String(fittingData.customerName || "").trim(),
          whatsapp: String(fittingData.whatsapp || "").trim(),
          email: String(fittingData.email || "").trim() || null,
          fittingDate: fittingData.fittingDate,
          fittingTime: fittingData.fittingTime,
          category: String(fittingData.category || "").trim() || "Konsultasi di butik",
          notes: String(fittingData.notes || "").trim(),
          status: fittingData.status || "confirmed",
          createdAt: Date.now(),
        };

        if (supabase) {
          try {
            const { data, error } = await supabase
              .from("fittings")
              .insert({
                code: newFitting.code,
                secret_pin: newFitting.secretPin,
                customer_name: newFitting.customerName,
                whatsapp: newFitting.whatsapp,
                email: newFitting.email,
                fitting_date: newFitting.fittingDate,
                fitting_time: newFitting.fittingTime,
                category: newFitting.category,
                notes: newFitting.notes,
                status: newFitting.status,
                created_at: nowIso,
              })
              .select()
              .single();
            if (!error && data) {
              newFitting.id = data.id;
            } else if (error) {
              console.warn("[StoreContext] createFitting Supabase error:", error.message);
            }
          } catch (err) {
            console.warn("[StoreContext] createFitting exception:", err);
          }
        }

        setFittings((prev) => {
          const next = [newFitting, ...prev.filter((f) => f.code !== newFitting.code)];
          try {
            localStorage.setItem(FITTINGS_KEY, JSON.stringify(next));
          } catch {}
          return next;
        });

        return newFitting;
      },

      updateFittingStatus: async (fittingCodeOrId, status) => {
        const cleanStatus = String(status || "confirmed").trim();
        const target = fittings.find(
          (f) => String(f.id) === String(fittingCodeOrId) || String(f.code) === String(fittingCodeOrId)
        );
        if (supabase && target) {
          try {
            await supabase
              .from("fittings")
              .update({ status: cleanStatus })
              .eq("code", target.code);
          } catch (err) {
            console.warn("[StoreContext] updateFittingStatus error:", err);
          }
        }
        setFittings((prev) => {
          const next = prev.map((f) =>
            String(f.id) === String(fittingCodeOrId) || String(f.code) === String(fittingCodeOrId)
              ? { ...f, status: cleanStatus }
              : f
          );
          try {
            localStorage.setItem(FITTINGS_KEY, JSON.stringify(next));
          } catch {}
          return next;
        });
      },

      deleteFitting: async (fittingCodeOrId) => {
        const target = fittings.find(
          (f) => String(f.id) === String(fittingCodeOrId) || String(f.code) === String(fittingCodeOrId)
        );
        if (supabase && target) {
          try {
            const { error } = await supabase.from("fittings").delete().eq("code", target.code);
            if (error) console.warn("[StoreContext] deleteFitting warning:", error.message);
          } catch {
            // abaikan
          }
        }
        setFittings((prev) => {
          const next = prev.filter(
            (f) => String(f.id) !== String(fittingCodeOrId) && String(f.code) !== String(fittingCodeOrId)
          );
          try {
            localStorage.setItem(FITTINGS_KEY, JSON.stringify(next));
          } catch {}
          return next;
        });
      },

      findFittingByCode: async (fittingCode, verifyInput) => {
        const cleanCode = String(fittingCode || "").trim().toUpperCase();
        const cleanDigits = String(verifyInput || "").replace(/[^0-9]/g, "");
        if (!cleanCode || !cleanDigits) return null;

        const matchesVerify = (item) => {
          if (!item) return false;
          const pin = String(item.secretPin || "").trim();
          const pinMatch = Boolean(pin && pin === cleanDigits);
          const phoneRaw = String(item.whatsapp || "").replace(/[^0-9]/g, "");
          const phoneMatch =
            cleanDigits.length >= 8 &&
            phoneRaw.length >= 8 &&
            (phoneRaw.endsWith(cleanDigits.slice(-8)) || cleanDigits.endsWith(phoneRaw.slice(-8)));
          return pinMatch || phoneMatch;
        };

        const local = fittings.find(
          (f) => String(f.code || "").trim().toUpperCase() === cleanCode && matchesVerify(f)
        );
        if (local) return local;

        if (supabase) {
          try {
            const { data, error } = await supabase
              .from("fittings")
              .select("*")
              .eq("code", cleanCode)
              .maybeSingle();
            if (!error && data) {
              const mapped = mapDbFitting(data);
              if (matchesVerify(mapped)) {
                setFittings((prev) => {
                  const next = [mapped, ...prev.filter((f) => f.code !== mapped.code)];
                  try {
                    localStorage.setItem(FITTINGS_KEY, JSON.stringify(next));
                  } catch {}
                  return next;
                });
                return mapped;
              }
            }
          } catch {
            // abaikan
          }
        }
        return null;
      },

      // ---------- Modul Pengaturan Tarif Ongkir Luar Kota (Delivery) ----------
      shippingZones,
      updateShippingZones: (nextZones) => {
        if (!Array.isArray(nextZones) || !nextZones.length) {
          throw new Error("Daftar zona ongkir tidak boleh kosong.");
        }
        const normalized = nextZones.map((z, idx) => ({
          id: String(z.id || `zona_${idx + 1}`).trim(),
          label: String(z.label || `Zona ${idx + 1}`).trim(),
          price: Math.max(0, Math.round(Number(z.price) || 0)),
        }));
        setShippingZonesState(normalized);
        try {
          localStorage.setItem(SHIPPING_ZONES_KEY, JSON.stringify(normalized));
        } catch {}
        recordAuditLog({
          action: "UBAH_TARIF_ONGKIR",
          entityType: "shipping_zones",
          entityId: "delivery",
          details: Object.fromEntries(normalized.map((z) => [z.id, z.price])),
        });
        return normalized;
      },

      // ---------- Modul Finansial & Target Blueprint ----------
      expenses,
      expenseCategories,
      monthlyTarget,
      refreshExpenses,
      refreshMonthlyTarget,
      auditLogs,
      loadingAuditLogs,
      refreshAuditLogs,
      recordAuditLog,
      recordPayment,

      addExpense: async ({ categoryName, amount, description, receiptUrl, expenseDate }) => {
        const cleanAmount = Math.max(0, Number(amount) || 0);
        if (!cleanAmount) throw new Error("Nominal pengeluaran harus lebih dari 0.");
        if (!description?.trim()) throw new Error("Deskripsi pengeluaran wajib diisi.");

        const newExp = {
          id: Date.now(),
          category_name: categoryName || "Operasional Butik",
          amount: cleanAmount,
          description: description.trim(),
          receipt_url: receiptUrl || null,
          expense_date: expenseDate || todayISO(),
          created_at: new Date().toISOString(),
        };

        if (supabase) {
          try {
            const { data, error } = await supabase
              .from("expenses")
              .insert({
                category_name: newExp.category_name,
                amount: newExp.amount,
                description: newExp.description,
                receipt_url: newExp.receipt_url,
                expense_date: newExp.expense_date,
              })
              .select()
              .single();
            if (!error && data) {
              newExp.id = data.id;
            }
          } catch {
            // fallback lokal
          }
        }

        setExpenses((prev) => {
          const next = [newExp, ...prev];
          try {
            localStorage.setItem(EXPENSES_KEY, JSON.stringify(next));
          } catch {}
          return next;
        });
        recordAuditLog({
          action: "TAMBAH_PENGELUARAN",
          entityType: "expense",
          entityId: newExp.id,
          details: { category: newExp.category_name, amount: newExp.amount, description: newExp.description },
        });
        return newExp;
      },

      deleteExpense: async (expId) => {
        if (supabase) {
          try {
            const { error } = await supabase.from("expenses").delete().eq("id", expId);
            if (error) console.warn("[StoreContext] deleteExpense warning:", error.message);
          } catch {
            // abaikan
          }
        }
        setExpenses((prev) => {
          const next = prev.filter((e) => e.id !== expId);
          try {
            localStorage.setItem(EXPENSES_KEY, JSON.stringify(next));
          } catch {}
          return next;
        });
      },

      saveMonthlyTarget: async (targetData) => {
        const updated = {
          ...monthlyTarget,
          ...targetData,
          year: Number(targetData.year) || monthlyTarget.year,
          month: Number(targetData.month) || monthlyTarget.month,
          revenue_target: Number(targetData.revenue_target ?? targetData.revenueTarget ?? monthlyTarget.revenue_target),
          booking_target: Number(targetData.booking_target ?? targetData.bookingTarget ?? monthlyTarget.booking_target),
          profit_target: Number(targetData.profit_target ?? targetData.profitTarget ?? monthlyTarget.profit_target),
        };

        if (supabase) {
          try {
            await supabase
              .from("monthly_targets")
              .upsert(updated, { onConflict: "year,month" });
          } catch {
            // fallback lokal
          }
        }

        setMonthlyTargetState(updated);
        try {
          localStorage.setItem(TARGETS_KEY, JSON.stringify(updated));
        } catch {}
        recordAuditLog({
          action: "UBAH_TARGET_BULANAN",
          entityType: "monthly_target",
          entityId: `${updated.year}-${updated.month}`,
          details: { revenue_target: updated.revenue_target, booking_target: updated.booking_target },
        });
        return updated;
      },

      isFav: (id) => state.favorites.includes(id),
      toggleFav: (id) => dispatch({ type: "fav/toggle", id }),
    };
  }, [
    state,
    products,
    categories,
    loadingProducts,
    loadingOrders,
    dbError,
    bookedDatesByProduct,
    scheduleFilter,
    isScheduleModalOpen,
    openScheduleModal,
    closeScheduleModal,
    setScheduleFilter,
    clearScheduleFilter,
    isProductConflictOnSchedule,
    myOrderIds,
    claimMyOrderId,
    adminUser,
    authLoading,
    findProduct,
    refreshProducts,
    refreshOrders,
    expenses,
    expenseCategories,
    monthlyTarget,
    shippingZones,
    refreshExpenses,
    refreshMonthlyTarget,
    fittings,
    loadingFittings,
    refreshFittings,
    auditLogs,
    loadingAuditLogs,
    refreshAuditLogs,
    recordAuditLog,
    recordPayment,
  ]);

  return <StoreCtx.Provider value={api}>{children}</StoreCtx.Provider>;
}

export const useStore = () => useContext(StoreCtx);
