import React, { useEffect, useState, useCallback } from "react";
import {
  Store,
  Clock,
  Search,
  MapPin,
  Flame,
  Sparkles,
  Tag,
  SlidersHorizontal,
  ShoppingBag,
  Star,
  X,
  Megaphone,
  Zap,
  Heart,
  UserPlus,
  Utensils,
  Bike,
} from "lucide-react";
import Layout from "../components/Layout";
import ShopApplyModal from "../components/shop/ShopApplyModal";
import ShopDetailModal from "../components/shop/ShopDetailModal";
import NearbyShopsMap from "../components/shop/NearbyShopsMap";
import BuyerMyOrdersModal from "../components/shop/BuyerMyOrdersModal";
import ShopNavigationMapModal from "../components/ShopNavigationMapModal";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

const FEED_TABS = [
  { id: "RECOMMENDED", label: "แนะนำสำหรับคุณ", icon: Sparkles },
  { id: "BEST_SELLER", label: "ขายดี", icon: Flame },
  { id: "NEARBY", label: "ใกล้ฉัน 5 กม.", icon: MapPin },
  { id: "FLASH_DEAL", label: "ลดเวลาจำกัด", icon: Tag },
];

// โทนสี Bento สดใส ไม่น่าเบื่อ สำหรับหมวดหมู่/การ์ดไฮไลต์
const BENTO_GRADIENTS = [
  "from-rose-500 to-pink-600",
  "from-amber-500 to-orange-600",
  "from-emerald-500 to-teal-600",
  "from-sky-500 to-indigo-600",
  "from-violet-500 to-purple-600",
];

export default function Shop() {

  const [showMyOrders, setShowMyOrders] = useState(false);
const [activeOrderCount, setActiveOrderCount] = useState(0);
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const accountId = userData.account_id || userData.id || "";

  const [shopStatus, setShopStatus] = useState({
    loading: true,
    has_approved_shop: false,
    has_pending_shop: false,
  });
  const [showApplyModal, setShowApplyModal] = useState(false);

  const [shopTypes, setShopTypes] = useState([]);
  const [selectedTypeId, setSelectedTypeId] = useState("ALL");
  const [activeTab, setActiveTab] = useState("RECOMMENDED");
  const [searchQuery, setSearchQuery] = useState("");
  const [todayKeywords, setTodayKeywords] = useState([]);

  // ข่าวส่วนลด & โฆษณาเด้งแทรก (ตั้งค่าจากหลังบ้านแอดมิน / ร้านที่จ่ายเงิน)
  const [heroBanners, setHeroBanners] = useState([]);
  const [bannerIdx, setBannerIdx] = useState(0);
  const [popupAd, setPopupAd] = useState(null);
  const [popupCountdown, setPopupCountdown] = useState(0);

  // รายการสินค้า + สลับการ์ดอัตโนมัติแบบมีหลักการ (ไม่แสดงนิ่งๆ)
  const [products, setProducts] = useState([]);
  const [pulseTick, setPulseTick] = useState(0);

  const checkMyShopStatus = useCallback(async () => {
    if (!accountId) return setShopStatus((p) => ({ ...p, loading: false }));
    try {
      const res = await fetch(
        `${API_BASE}/api/shops/my?account_id=${encodeURIComponent(accountId)}`,
      );
      const data = await res.json();
      if (data.success) {
        setShopStatus({
          loading: false,
          has_approved_shop: Boolean(data.has_approved_shop),
          has_pending_shop: Boolean(data.has_pending_shop),
        });
      }
    } catch {
      setShopStatus((p) => ({ ...p, loading: false }));
    }
  }, [accountId]);

  // วางเพิ่มในส่วน State ของ Shop.jsx
  // ดึงพิกัดแคชจาก localStorage มาเป็นค่าเริ่มต้นทันที (ไม่ต้องรอ GPS ก่อนยิง API)
  const [userCoords, setUserCoords] = useState(() => {
    try {
      const cached = JSON.parse(
        localStorage.getItem("lastUserCoords") || "null",
      );
      if (cached?.lat && cached?.lng) return cached;
    } catch {}
    return { lat: 16.264304, lng: 101.09745 };
  });

  const [radiusKm, setRadiusKm] = useState(5);
  const [nearbyShops, setNearbyShops] = useState([]);
  const [locatingGps, setLocatingGps] = useState(false);

  const [selectedShop, setSelectedShop] = useState(null);
  const [navShop, setNavShop] = useState(null);

  const refreshCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) return;
    setLocatingGps(true);

    const onSuccess = (pos) => {
      const coords = {
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
      };
      setUserCoords(coords);
      localStorage.setItem("lastUserCoords", JSON.stringify(coords));
      setLocatingGps(false);
    };

    // รอบแรก: ดึงแบบแม่นยำสูง (GPS)
    navigator.geolocation.getCurrentPosition(
      onSuccess,
      () => {
        // รอบสอง (Fallback): ถ้าในอาคารจับดาวเทียมช้า ให้ใช้ 4G/Wi-Fi แทน
        navigator.geolocation.getCurrentPosition(
          onSuccess,
          () => {
            // ถ้ายังไม่ได้จริงๆ ให้ดึงพิกัดล่าสุดที่เคยบันทึกไว้มาใช้ก่อน
            const cached = JSON.parse(
              localStorage.getItem("lastUserCoords") || "null",
            );
            if (cached?.lat && cached?.lng) setUserCoords(cached);
            setLocatingGps(false);
          },
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 },
    );
  }, []);

  // ดึงพิกัดทันทีเมื่อเข้าหน้า /shop
  useEffect(() => {
    refreshCurrentLocation();
  }, [refreshCurrentLocation]);

 // โหลดร้านค้า: ถ้าไม่ได้อยู่แท็บ "NEARBY" ให้ดึงทั้งหมด (show_all=true) | ถ้าอยู่แท็บ "NEARBY" กรองตามรัศมี + แสดงร้านของเจ้าของเสมอ
  useEffect(() => {
    const isNearbyTab = activeTab === "NEARBY";
    if (isNearbyTab && !userCoords) return;

    const qs = new URLSearchParams({
      shop_type_id: selectedTypeId || "ALL",
    });

    if (userCoords?.lat && userCoords?.lng) {
      qs.set("lat", String(userCoords.lat));
      qs.set("lng", String(userCoords.lng));
    }

    if (isNearbyTab) {
      qs.set("radius_km", String(radiusKm));
    } else {
      qs.set("show_all", "true");
    }

    if (accountId) {
      qs.set("account_id", String(accountId));
    }

    fetch(`${API_BASE}/api/shops/nearby?${qs.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setNearbyShops(d.items || []);
      })
      .catch(() => {});
  }, [userCoords, radiusKm, selectedTypeId, accountId, activeTab]);

  useEffect(() => {
    if (!accountId) {
      setShopStatus((p) => ({ ...p, loading: false }));
    } else {
      fetch(
        `${API_BASE}/api/shops/my?account_id=${encodeURIComponent(accountId)}`,
      )
        .then((r) => r.json())
        .then((data) => {
          if (data.success) {
            setShopStatus({
              loading: false,
              has_approved_shop: Boolean(data.has_approved_shop),
              has_pending_shop: Boolean(data.has_pending_shop),
            });
          } else {
            setShopStatus((p) => ({ ...p, loading: false }));
          }
        })
        .catch(() => setShopStatus((p) => ({ ...p, loading: false })));
    }

    fetch(`${API_BASE}/api/shop-types`)
      .then((r) => r.json())
      .then((d) => d.success && setShopTypes(d.items || []))
      .catch(() => {});

    fetch(
      `${API_BASE}/api/shop/ads/active?account_id=${encodeURIComponent(accountId)}`,
    )
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setHeroBanners(d.hero_banners || []);
          if (d.popup_ad) {
            setPopupAd(d.popup_ad);
            setPopupCountdown(d.popup_ad.auto_close_seconds || 8);
          }
        }
      })
      .catch(() => {});

    if (accountId) {
      fetch(
        `${API_BASE}/api/shop/user-context?account_id=${encodeURIComponent(accountId)}`,
      )
        .then((r) => r.json())
        .then((d) => d.success && setTodayKeywords(d.today_keywords || []))
        .catch(() => {});
    }
  }, [accountId]);

  // สไลด์ข่าวส่วนลดอัตโนมัติทุก 5 วินาที
  useEffect(() => {
    if (heroBanners.length <= 1) return;
    const t = setInterval(
      () => setBannerIdx((i) => (i + 1) % heroBanners.length),
      5000,
    );
    return () => clearInterval(t);
  }, [heroBanners.length]);

  // นับถอยหลังปิดโฆษณาเด้งแทรกอัตโนมัติ
  useEffect(() => {
    if (!popupAd || popupCountdown <= 0) {
      if (popupAd && popupCountdown <= 0) setPopupAd(null);
      return;
    }
    const t = setTimeout(() => setPopupCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [popupAd, popupCountdown]);

  // สลับตำแหน่งการ์ดแบบนุ่มนวลทุก 20 วินาที (แยกกลุ่มร้านจ่ายเงินขึ้นก่อน แต่สลับภายในกลุ่ม)
  useEffect(() => {
    if (products.length <= 3) return;
    const t = setInterval(() => {
      setPulseTick((n) => n + 1);
      setProducts((prev) => {
        const paid = prev.filter((p) => p.is_paid_boost);
        const normal = prev.filter((p) => !p.is_paid_boost);
        if (paid.length > 1) paid.push(paid.shift());
        if (normal.length > 1) normal.push(normal.shift());
        return [...paid, ...normal];
      });
    }, 20000);
    return () => clearInterval(t);
  }, [products.length]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const kw = searchQuery.trim();
    if (!kw || !accountId) return;
    fetch(`${API_BASE}/api/shop/track-search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        account_id: accountId,
        keyword: kw,
        shop_type_id: selectedTypeId !== "ALL" ? Number(selectedTypeId) : null,
      }),
    }).catch(() => {});
    setTodayKeywords((prev) =>
      [kw, ...prev.filter((k) => k !== kw)].slice(0, 5),
    );
  };

  const currentBanner = heroBanners[bannerIdx];

  return (
    <Layout>
      <div className="w-full max-w-[1440px] mx-auto px-2 sm:px-4 lg:px-6 pt-3 pb-8 space-y-3">
        {/* 1. แถบค้นหาอัจฉริยะ (บันทึกคำค้นหาวันนี้) */}
        <form
          onSubmit={handleSearchSubmit}
          className="sticky top-0 z-20 bg-[#f8fafc]/95 backdrop-blur-md py-1.5 -mx-2 px-2 sm:-mx-4 sm:px-4 lg:-mx-6 lg:px-6"
        >
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาสินค้า ร้านค้า หรือบริการใกล้คุณ..."
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-full shadow-sm focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
            <button
              type="submit"
              className="shrink-0 flex items-center gap-1 px-3.5 py-2 rounded-full bg-emerald-600 text-white text-xs font-bold shadow-sm hover:bg-emerald-700"
            >
              <span>ค้นหา</span>
            </button>
          </div>

          {/* แท็กคำค้นหาล่าสุดของวันนี้ */}
          {todayKeywords.length > 0 && (
            <div className="flex items-center gap-1.5 mt-1.5 overflow-x-auto no-scrollbar">
              <span className="text-[10px] font-bold text-slate-400 shrink-0">
                ค้นหาวันนี้:
              </span>
              {todayKeywords.map((kw) => (
                <button
                  key={kw}
                  type="button"
                  onClick={() => setSearchQuery(kw)}
                  className="shrink-0 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold"
                >
                  {kw}
                </button>
              ))}
            </div>
          )}
        </form>

        {/* 2. แบนเนอร์ข่าวส่วนลด / โปรโมชั่น (สไลด์อัตโนมัติ ไม่นิ่ง) */}
        {currentBanner ? (
          <div className="relative rounded-2xl overflow-hidden shadow-md h-32 sm:h-44 bg-gradient-to-r from-rose-600 to-amber-500 text-white">
            <img
              src={currentBanner.image_url}
              alt={currentBanner.title}
              className="w-full h-full object-cover opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-transparent p-4 flex flex-col justify-between">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-900 text-[10px] font-black flex items-center gap-1">
                  <Zap size={11} /> {currentBanner.badge_text || "ข่าวส่วนลด"}
                </span>
              </div>
              <div>
                <div className="font-black text-sm sm:text-lg leading-tight">
                  {currentBanner.title}
                </div>
                {currentBanner.subtitle && (
                  <div className="text-[11px] sm:text-xs text-white/90 line-clamp-1">
                    {currentBanner.subtitle}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* แบนเนอร์ขอเปิดร้านค้า: ซ่อนถาวรทันทีเมื่อมีร้านที่อนุมัติแล้ว */
          !shopStatus.loading &&
          !shopStatus.has_approved_shop && (
            <div className="bg-gradient-to-r from-emerald-700 via-teal-600 to-sky-600 text-white rounded-2xl px-4 py-3.5 shadow-sm flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 font-extrabold text-xs sm:text-sm">
                  <Store size={16} className="shrink-0" />
                  <span className="truncate">เปิดร้านค้าชุมชนบน Banrao</span>
                </div>
                {shopStatus.has_pending_shop ? (
                  <div className="flex items-center gap-1 text-[11px] sm:text-xs text-amber-200 font-medium">
                    <Clock size={13} className="shrink-0" />
                    <span className="truncate">
                      ส่งคำขอเปิดร้านแล้ว กำลังรอแอดมินตรวจสอบอนุมัติ
                    </span>
                  </div>
                ) : (
                  <p className="text-[11px] sm:text-xs text-emerald-50 line-clamp-1">
                    ขายหน้าร้าน ออนไลน์ แผนที่ใกล้ฉัน
                    และลงโฆษณาโปรโมตร้านได้ทันที
                  </p>
                )}
              </div>
              {!shopStatus.has_pending_shop && (
                <button
                  onClick={() => setShowApplyModal(true)}
                  className="shrink-0 px-3.5 py-2 rounded-xl bg-white text-emerald-800 font-extrabold text-[11px] sm:text-xs shadow hover:bg-emerald-50 transition"
                >
                  ขอเปิดร้านค้า
                </button>
              )}
            </div>
          )
        )}

        {/* 3. หมวดหมู่สีสันสดใสแบบ Bento Pill (ดึงจาก master_shop_types ไม่ฝังโค้ด) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedTypeId("ALL")}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-extrabold transition ${
              selectedTypeId === "ALL"
                ? "bg-slate-900 text-white shadow"
                : "bg-white text-slate-600 border border-slate-200"
            }`}
          >
            ทั้งหมด
          </button>
          {shopTypes.map((t, idx) => {
            const active = selectedTypeId === String(t.shop_type_id);
            return (
              <button
                key={t.shop_type_id}
                type="button"
                onClick={() => setSelectedTypeId(String(t.shop_type_id))}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition ${
                  active
                    ? `bg-gradient-to-r ${BENTO_GRADIENTS[idx % BENTO_GRADIENTS.length]} text-white shadow`
                    : "bg-white text-slate-700 border border-slate-200 hover:border-emerald-400"
                }`}
              >
                {t.name_th}
              </button>
            );
          })}
        </div>

        {/* 4. แท็บฟีดอัจฉริยะ */}
        <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto border-b border-slate-200 no-scrollbar">
          {FEED_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 flex items-center gap-1 px-3 sm:px-4 py-2 text-[11px] sm:text-xs font-extrabold border-b-2 transition ${
                  active
                    ? "border-emerald-600 text-emerald-700"
                    : "border-transparent text-slate-500"
                }`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
        {/* แถบพิกัดพื้นที่ปัจจุบัน (เปลี่ยนร้านค้าอัตโนมัติตามจุดที่อยู่) */}
        <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 text-[11px]">
          <div className="flex items-center gap-1.5 text-slate-700 font-bold min-w-0">
            <MapPin size={14} className="text-emerald-600 shrink-0" />
            <span className="truncate">
              {userCoords
                ? `พื้นที่ปัจจุบัน: รัศมี ${radiusKm} กม. (พบ ${nearbyShops.length} ร้าน)`
                : locatingGps
                  ? "กำลังค้นหาพิกัดปัจจุบันของคุณ..."
                  : "ยังไม่ได้เปิดสิทธิ์ตำแหน่ง GPS"}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 font-bold text-slate-700"
            >
              <option value={5}>5 กม.</option>
              <option value={10}>10 กม.</option>
              <option value={25}>25 กม.</option>
            </select>
            <button
              type="button"
              onClick={refreshCurrentLocation}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
            >
              อัปเดตจุดนี้
            </button>
          </div>
        </div>

        {/* การ์ดร้านค้าในพื้นที่ปัจจุบัน */}
        {nearbyShops.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
            {nearbyShops.map((shop) => (
              <div
                key={shop.shop_id}
                onClick={() => setSelectedShop(shop)}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition cursor-pointer flex flex-col"
              >
                <div className="relative aspect-[16/10] bg-slate-100">
                  <img
                    src={
                      shop.cover_image_url ||
                      "https://placehold.co/400x250?text=Shop"
                    }
                    alt={shop.shop_name}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-bold">
                    {shop.shop_type_name}
                  </span>
                  <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                    {shop.distance_km} กม.
                  </span>
                </div>
                <div className="p-2 flex-1 flex flex-col justify-between gap-1.5 text-xs">
                  <div>
                    <div className="font-extrabold text-slate-800 truncate">
                      {shop.shop_name}
                    </div>
                    <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                      <Clock size={11} />
                      <span>
                        {shop.operating_hours?.open_time || "08:00"} -{" "}
                        {shop.operating_hours?.close_time || "18:00"} น.
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {shop.has_dine_in && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold">
                          มีที่นั่งกิน
                        </span>
                      )}
                      {shop.has_delivery && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[9px] font-bold">
                          มีบริการส่ง
                        </span>
                      )}
                    </div>

                    {/* รูปโปรไฟล์ + ชื่อเจ้าของร้าน + จำนวนสินค้า */}
                    <div className="flex items-center gap-2 pt-1.5 mt-1.5 border-t border-slate-100">
                      <img
                        src={
                          shop.owner_profile_image_url ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(
                            shop.owner_name || "U",
                          )}&background=10b981&color=fff&size=64`
                        }
                        alt={shop.owner_name}
                        className="w-6 h-6 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                      <span className="text-[11px] font-bold text-slate-700 truncate flex-1">
                        {shop.owner_name || "เจ้าของร้านชุมชน"}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold shrink-0">
                        สินค้า {shop.product_count || 0} รายการ
                      </span>
                    </div>

                    {/* แถบรูปแกลเลอรีเพิ่มเติม (ถ้ามี) */}
                    {Array.isArray(shop.gallery_urls) &&
                      shop.gallery_urls.length > 0 && (
                        <div className="flex items-center gap-1 pt-1">
                          {shop.gallery_urls.slice(0, 3).map((imgUrl, idx) => (
                            <img
                              key={idx}
                              src={imgUrl}
                              alt=""
                              className="w-8 h-8 rounded-md object-cover border border-slate-200"
                            />
                          ))}
                          {shop.gallery_urls.length > 3 && (
                            <span className="w-8 h-8 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold flex items-center justify-center">
                              +{shop.gallery_urls.length - 3}
                            </span>
                          )}
                          
                        </div>
                      )}
                  </div>
                      <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setNavShop(shop);
                      }}
                      className="w-full py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold flex items-center justify-center gap-1 transition"
                    >
                      <MapPin size={12} /> ดูแผนที่ / นำทาง
                    </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Modal รายละเอียดร้านค้า (คลิกที่การ์ดเพื่อดูรูปเพิ่มเติม + แผนที่) */}
        {selectedShop && (
          <div className="fixed inset-0 z-[120] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3">
            <div className="bg-white rounded-2xl max-w-md w-full max-h-[85vh] overflow-y-auto shadow-2xl">
              <div className="relative h-48 bg-slate-100">
                <img
                  src={
                    selectedShop.cover_image_url ||
                    "https://placehold.co/600x350?text=Shop"
                  }
                  alt={selectedShop.shop_name}
                  className="w-full h-full object-cover"
                />
                <button
                  onClick={() => setSelectedShop(null)}
                  className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/60 text-white"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="p-4 space-y-3 text-xs">
                <div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    {selectedShop.shop_type_name}
                  </span>
                  <h3 className="font-black text-base text-slate-900 mt-1">
                    {selectedShop.shop_name}
                  </h3>
                  <p className="text-slate-600 mt-0.5">
                    {selectedShop.address}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="px-2 py-1 rounded-lg bg-slate-100 font-bold text-slate-700">
                    เวลาทำการ:{" "}
                    {selectedShop.operating_hours?.open_time || "08:00"} -{" "}
                    {selectedShop.operating_hours?.close_time || "18:00"} น.
                  </span>
                  {selectedShop.has_dine_in && (
                    <span className="px-2 py-1 rounded-lg bg-amber-100 font-bold text-amber-800">
                      มีที่นั่งกิน
                    </span>
                  )}
                  {selectedShop.has_delivery && (
                    <span className="px-2 py-1 rounded-lg bg-sky-100 font-bold text-sky-800">
                      มีบริการส่ง
                    </span>
                  )}
                </div>

                {Array.isArray(selectedShop.gallery_urls) &&
                  selectedShop.gallery_urls.length > 0 && (
                    <div>
                      <div className="font-bold text-slate-700 mb-1.5">
                        รูปภาพเพิ่มเติม ({selectedShop.gallery_urls.length})
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {selectedShop.gallery_urls.map((url, idx) => (
                          <a
                            key={idx}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <img
                              src={url}
                              alt=""
                              className="w-full aspect-square object-cover rounded-lg border"
                            />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${selectedShop.lat},${selectedShop.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold flex items-center justify-center gap-1.5 hover:bg-emerald-700"
                >
                  <MapPin size={16} /> เปิดแผนที่และนำทาง (Google Maps)
                </a>
              </div>
            </div>
          </div>
        )}

        {/* 5. แยกแท็บ "ใกล้ฉัน 5 กม." ออกจากแท็บสินค้าอื่นๆ อย่างสะอาดตา */}
        {activeTab === "NEARBY" ? (
          <div className="space-y-3">
            {/* แถบพิกัดพื้นที่ปัจจุบัน */}
            <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 text-[11px]">
              <div className="flex items-center gap-1.5 text-slate-700 font-bold min-w-0">
                <MapPin size={14} className="text-emerald-600 shrink-0" />
                <span className="truncate">
                  {userCoords
                    ? `รัศมี ${radiusKm} กม. (${nearbyShops.length} ร้าน)`
                    : locatingGps
                      ? "กำลังค้นหาพิกัด..."
                      : "ยังไม่เปิด GPS"}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <select
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 font-bold text-slate-700"
                >
                  <option value={5}>5 กม.</option>
                  <option value={10}>10 กม.</option>
                  <option value={25}>25 กม.</option>
                </select>
                <button
                  type="button"
                  onClick={refreshCurrentLocation}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                >
                  อัปเดต
                </button>
              </div>
            </div>

            {/* การ์ดร้านค้าใกล้ฉัน (รูปปก + รูป Profile เจ้าของ + ดาว + Like + ป้ายบริการ) */}
            {nearbyShops.length === 0 ? (
              <div className="bg-white border border-slate-200/80 rounded-2xl py-12 px-4 text-center space-y-2">
                <MapPin size={28} className="mx-auto text-slate-400" />
                <div className="font-extrabold text-slate-700 text-sm">
                  ไม่พบร้านค้าในรัศมี {radiusKm} กม.
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
                {nearbyShops.map((shop) => (
                  <div
                    key={shop.shop_id}
                    onClick={() => setSelectedShop(shop)}
                    className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs hover:shadow-md transition cursor-pointer flex flex-col"
                  >
                    <div className="relative aspect-[16/10] bg-slate-100">
                      <img
                        src={
                          shop.cover_image_url ||
                          "https://placehold.co/400x250?text=Shop"
                        }
                        alt={shop.shop_name}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-black/65 text-white text-[9px] font-bold">
                        {shop.shop_type_name}
                      </span>
                      <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-900 text-[9px] font-black flex items-center gap-0.5">
                        <Star size={9} className="fill-slate-900" />{" "}
                        {shop.avg_rating || "0.0"}
                      </span>
                      <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-emerald-600 text-white text-[9px] font-bold">
                        {shop.distance_km} กม.
                      </span>
                      {/* รูป Profile เจ้าของร้าน */}
                      <img
                        src={
                          shop.owner_profile_image_url ||
                          "https://placehold.co/80x80?text=O"
                        }
                        alt={shop.owner_name}
                        className="absolute bottom-1.5 left-1.5 w-8 h-8 rounded-full object-cover border-2 border-white shadow bg-white"
                      />
                    </div>

                    <div className="p-2 flex-1 flex flex-col justify-between gap-1.5 text-xs">
                      <div>
                        <div className="font-extrabold text-slate-800 truncate">
                          {shop.shop_name}
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-slate-500 mt-0.5">
                          <span className="flex items-center gap-0.5">
                            <Clock size={10} />{" "}
                            {shop.operating_hours?.open_time || "08:00"}-
                            {shop.operating_hours?.close_time || "18:00"}
                          </span>
                          <span className="flex items-center gap-1.5 font-bold">
                            <span className="flex items-center gap-0.5 text-rose-500">
                              <Heart size={10} /> {shop.like_count || 0}
                            </span>
                            <span className="flex items-center gap-0.5 text-emerald-600">
                              <UserPlus size={10} /> {shop.follower_count || 0}
                            </span>
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 pt-1 border-t border-slate-100">
                        {shop.has_dine_in && (
                          <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[9px] font-bold">
                            <Utensils size={9} /> ทานที่ร้าน
                          </span>
                        )}
                        {shop.has_delivery && (
                          <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-800 text-[9px] font-bold">
                            <Bike size={9} /> +{shop.delivery_fee || 10}฿
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-white border border-slate-200/80 rounded-2xl py-12 px-4 text-center space-y-2.5">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow">
              <ShoppingBag size={24} />
            </div>
            <div className="font-extrabold text-slate-800 text-sm">
              ตลาดสินค้าชุมชนอัจฉริยะ Banrao
            </div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              พร้อมคัดสรรสินค้าตามความสนใจและคำค้นหาของคุณแบบเรียลไทม์
            </p>
          </div>
        ) : (
          <div
            key={pulseTick}
            className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-1.5 sm:gap-2.5 transition-all duration-500"
          >
            {products.map((item) => {
              const isFeatured = Boolean(item.is_paid_boost);
              return (
                <div
                  key={item.product_id}
                  className={`group rounded-xl overflow-hidden transition duration-300 flex flex-col cursor-pointer ${
                    isFeatured
                      ? "col-span-2 bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-amber-400 shadow-md"
                      : "col-span-1 bg-white border border-slate-200/80 shadow-xs hover:shadow-md"
                  }`}
                >
                  <div
                    className={`relative w-full bg-slate-100 overflow-hidden ${isFeatured ? "aspect-[2/1]" : "aspect-square"}`}
                  >
                    <img
                      src={item.image_url}
                      alt={item.name}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    {isFeatured && (
                      <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-600 text-white text-[9px] font-black shadow flex items-center gap-0.5">
                        <Megaphone size={10} /> แนะนำ
                      </span>
                    )}
                    {item.discount_percent > 0 && (
                      <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black shadow">
                        -{item.discount_percent}%
                      </span>
                    )}
                  </div>
                  <div className="p-1.5 sm:p-2 flex-1 flex flex-col justify-between gap-1">
                    <h3 className="text-[11px] sm:text-xs font-bold text-slate-800 line-clamp-2 leading-tight">
                      {item.name}
                    </h3>
                    <div className="flex items-center justify-between">
                      <span className="text-xs sm:text-sm font-black text-emerald-700">
                        ฿{Number(item.price || 0).toLocaleString()}
                      </span>
                      <span className="flex items-center gap-0.5 text-[9px] text-slate-400">
                        <Star
                          size={10}
                          className="fill-amber-400 text-amber-400"
                        />
                        {item.rating || "5.0"}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {/* แผนที่ดาวเทียมเต็มจอสำหรับแท็บ "ใกล้ฉัน 5 กม." */}
      {activeTab === "NEARBY" && (
        <NearbyShopsMap
          shops={nearbyShops}
          userCoords={userCoords}
          radiusKm={radiusKm}
          onRadiusChange={setRadiusKm}
          shopTypes={shopTypes}
          selectedTypeId={selectedTypeId}
          onSelectType={setSelectedTypeId}
          locatingGps={locatingGps}
          onRefreshGps={refreshCurrentLocation}
          onSelectShop={(shop) => setSelectedShop(shop)}
          onClose={() => setActiveTab("RECOMMENDED")}
        />
      )}

      {/* Popup รายละเอียดร้านค้า (เมนู+GP, โพสต์กิจกรรม+คอมเม้นต์, ดาว 4 ด้าน, แผนที่ในแอป) */}
      {selectedShop && (
        <ShopDetailModal
          shop={selectedShop}
          accountId={accountId}
          userCoords={userCoords}
          onClose={() => setSelectedShop(null)}
        />
      )}
        {/* แผนที่ดาวเทียมนำทางเรียลไทม์ (รูปรถ GPS + หมุดร้านปลายทาง) */}
      {navShop && (
        <ShopNavigationMapModal
          shop={navShop}
          initialCoords={userCoords}
          onClose={() => setNavShop(null)}
        />
      )}
      {/* โฆษณาเด้งแทรก (ตั้งค่าโดยแอดมิน / ร้านที่จ่ายเงิน ปิดเองได้และนับถอยหลังหายเอง) */}
      {popupAd && (
        <div className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative bg-white rounded-2xl max-w-xs w-full overflow-hidden shadow-2xl animate-bounce-once">
            <button
              onClick={() => setPopupAd(null)}
              className="absolute top-2 right-2 z-10 px-2 py-1 rounded-full bg-black/70 text-white text-[10px] font-bold flex items-center gap-1"
            >
              <span>ปิด ({popupCountdown}s)</span>
              <X size={12} />
            </button>
            <img
              src={popupAd.image_url}
              alt={popupAd.title}
              className="w-full h-48 object-cover"
            />
            <div className="p-3.5 space-y-1.5">
              <span className="inline-block px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-black">
                {popupAd.badge_text || "โปรโมชั่นพิเศษ"}
              </span>
              <div className="font-extrabold text-sm text-slate-900">
                {popupAd.title}
              </div>
              {popupAd.subtitle && (
                <p className="text-xs text-slate-600">{popupAd.subtitle}</p>
              )}
            </div>
          </div>
        </div>
      )}

      <ShopApplyModal
        isOpen={showApplyModal}
        onClose={() => setShowApplyModal(false)}
        accountId={accountId}
        onSuccess={() => checkMyShopStatus()}
      />

      {/* ปุ่มลอยดูออเดอร์ของฉันแบบเรียลไทม์ */}
   <button
     type="button"
     onClick={() => setShowMyOrders(true)}
     className="fixed bottom-20 right-4 z-40 px-4 py-3 rounded-full bg-slate-900 text-white font-extrabold text-xs shadow-xl flex items-center gap-2 hover:bg-slate-800 border-2 border-emerald-400"
   >
     <ShoppingBag size={16} className="text-emerald-400" />
     ออเดอร์ของฉัน
     {activeOrderCount > 0 && (
       <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black animate-pulse">
         {activeOrderCount}
       </span>
     )}
   </button>

   {showMyOrders && (
     <BuyerMyOrdersModal
       onClose={() => setShowMyOrders(false)}
       onActiveCountChange={setActiveOrderCount}
     />
   )}
    </Layout>
  );
}
