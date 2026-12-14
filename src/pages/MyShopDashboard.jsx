import React, { useEffect, useState, useCallback } from "react";
import {
  Store,
  Package,
  Plus,
  Edit3,
  Save,
  Upload,
  Loader2,
  Utensils,
  ShoppingBag,
  Bike,
  CheckCircle2,
  XCircle,
  X,
  ChevronDown,
  Search,
  Scale,
  Tag,
  Sparkles,
  Calculator,
  TrendingUp,
  Truck,
} from "lucide-react";
import Layout from "../components/Layout";
import { compressImageToBlob, uploadToR2 } from "../utils/uploadToR2";
import MerchantOrdersTab from "../components/shop/MerchantOrdersTab";
import ThaiPromoCountdown from "../components/shop/ThaiPromoCountdown";
import FinancialSummaryPanel from "../components/shop/FinancialSummaryPanel";
import ThaiDateTimePicker from "../components/shop/ThaiDateTimePicker";
import ShopRidersPerformanceTab from "../components/shop/ShopRidersPerformanceTab";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

const THAI_TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const h = String(Math.floor(i / 2)).padStart(2, "0");
  const m = i % 2 === 0 ? "00" : "30";
  return `${h}:${m}`;
});

const WEEKDAYS = [
  { id: "MON", label: "หยุด จ." },
  { id: "TUE", label: "หยุด อ." },
  { id: "WED", label: "หยุด พ." },
  { id: "THU", label: "หยุด พฤ." },
  { id: "FRI", label: "หยุด ศ." },
  { id: "SAT", label: "หยุด ส." },
  { id: "SUN", label: "หยุด อา." },
];

const PROMO_OPTIONS = [
  { id: "NONE", label: "ไม่มีโปร" },
  { id: "BUY_1_GET_1", label: "ซื้อ 1 แถม 1" },
  { id: "FREE_SHIPPING", label: "ฟรีจัดส่ง" },
  { id: "MIN_SPEND", label: "ซื้อครบขั้นต่ำ" },
];

// แปลง ISO String -> ค่าสำหรับ input datetime-local
function toLocalDateTimeInput(isoStr) {
  if (!isoStr) return "";
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

// Bottom Sheet เลือกหมวดหมู่สินค้า (ออกแบบเฉพาะมือถือ ไม่บีบเล็ก/เพี้ยน)
function MobileBottomSheetSelect({
  isOpen,
  onClose,
  title,
  options,
  selectedValue,
  onSelect,
}) {
  const [q, setQ] = useState("");
  if (!isOpen) return null;

  const filtered = options.filter((o) =>
    o.name_th.toLowerCase().includes(q.trim().toLowerCase())
  );

  return (
    <div
      className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl max-h-[80vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100">
          <span className="font-black text-slate-900 text-sm">{title}</span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-slate-100 text-slate-500"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-3 border-b border-slate-100">
          <div className="relative">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ค้นหาหมวดหมู่สินค้า..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              ไม่พบหมวดหมู่สินค้าที่ค้นหา
            </div>
          ) : (
            filtered.map((opt) => {
              const active = String(selectedValue) === String(opt.category_id);
              return (
                <button
                  key={opt.category_id}
                  type="button"
                  onClick={() => {
                    onSelect(opt.category_id);
                    onClose();
                  }}
                  className={`w-full text-left px-4 py-3 rounded-xl text-sm font-bold flex items-center justify-between transition ${
                    active
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span>{opt.name_th}</span>
                  {active && <CheckCircle2 size={18} className="text-emerald-600" />}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export default function MyShopDashboard() {
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const accountId = userData.account_id || userData.id || "";

  const [activeTab, setActiveTab] = useState("ORDERS");
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [shop, setShop] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);

  const [shopForm, setShopForm] = useState({
    shop_name: "",
    description: "",
    phone: "",
    address: "",
    cover_image_url: "",
    open_time: "08:00",
    close_time: "18:00",
    closed_days: [],
    has_dine_in: true,
    has_delivery: true,
    vat_registered: false,
    tax_id: "",
    branch_name: "",
  });
  const [savingShop, setSavingShop] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  // Modal เพิ่ม/แก้ไขสินค้า
  const [showProductModal, setShowProductModal] = useState(false);
  const [showCategorySheet, setShowCategorySheet] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [prodForm, setProdForm] = useState({
    item_name: "",
    category_id: "",
    cost_price: "",
    price: "",
    marketing_fee: "0",
    marketing_fee_type: "BAHT",
    weight_grams: "",
    promo_type: "NONE",
    promo_min_spend: "",
    promo_start_at: "",
    promo_end_at: "",
    description: "",
    image_url: "",
    image_title: "",
    image_description: "",
    allow_dine_in: true,
    allow_pickup: true,
    allow_delivery: true,
  });
  const [uploadingProdImg, setUploadingProdImg] = useState(false);
  const [savingProd, setSavingProd] = useState(false);

  const loadMyShop = useCallback(async () => {
    if (!accountId) return setLoading(false);
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/merchant/my-shop?account_id=${encodeURIComponent(accountId)}`
      );
      const data = await res.json();
      if (data.success && data.shop) {
        setShop(data.shop);
        setProducts(data.products || []);
        setShopForm({
          shop_name: data.shop.shop_name || "",
          description: data.shop.description || "",
          phone: data.shop.phone || "",
          address: data.shop.address || "",
          cover_image_url: data.shop.cover_image_url || "",
          open_time: data.shop.operating_hours?.open_time || "08:00",
          close_time: data.shop.operating_hours?.close_time || "18:00",
          closed_days: Array.isArray(data.shop.operating_hours?.closed_days)
            ? data.shop.operating_hours.closed_days
            : [],
          has_dine_in: Boolean(data.shop.has_dine_in),
          has_delivery: Boolean(data.shop.has_delivery),
          vat_registered: Boolean(data.shop.vat_registered),
          tax_id: data.shop.tax_id || "",
          branch_name: data.shop.branch_name || "",
        });

        // ดึงหมวดหมู่สินค้าตามประเภทร้าน (shop_type_id)
        if (data.shop.shop_type_id) {
          fetch(
            `${API_BASE}/api/product-categories?shop_type_id=${encodeURIComponent(
              data.shop.shop_type_id
            )}`
          )
            .then((r) => r.json())
            .then((cData) => {
              if (cData.success) setCategories(cData.items || []);
            })
            .catch(() => {});
        }
      }
    } catch (err) {
      console.error("Load my shop error:", err);
    } finally {
      setLoading(false);
    }
  }, [accountId]);

  useEffect(() => {
    loadMyShop();
  }, [loadMyShop]);

  const handleUploadCover = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const blob = await compressImageToBlob(file, { maxSide: 1000, quality: 0.78 });
      const url = await uploadToR2(blob, "shops/covers", "shop-cover");
      setShopForm((prev) => ({ ...prev, cover_image_url: url }));
    } catch (err) {
      alert("อัปโหลดรูปปกร้านไม่สำเร็จ: " + err.message);
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSaveShop = async (e) => {
    e.preventDefault();
    if (!shop) return;
    setSavingShop(true);
    try {
      const res = await fetch(`${API_BASE}/api/merchant/my-shop/${shop.shop_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          owner_account_id: accountId,
          shop_name: shopForm.shop_name,
          description: shopForm.description,
          phone: shopForm.phone,
          address: shopForm.address,
          cover_image_url: shopForm.cover_image_url,
          operating_hours: {
            ...(shop.operating_hours || {}),
            open_time: shopForm.open_time,
            close_time: shopForm.close_time,
            closed_days: shopForm.closed_days,
          },
          has_dine_in: shopForm.has_dine_in,
          has_delivery: shopForm.has_delivery,
          vat_registered: shopForm.vat_registered,
          tax_id: shopForm.tax_id,
          branch_name: shopForm.branch_name,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      alert("บันทึกข้อมูลร้านค้าเรียบร้อยแล้ว");
      loadMyShop();
    } catch (err) {
      alert("บันทึกไม่สำเร็จ: " + err.message);
    } finally {
      setSavingShop(false);
    }
  };

  const openProductModal = (product = null) => {
    setEditingProduct(product);
    if (product) {
      setProdForm({
        item_name: product.item_name || "",
        category_id: product.category_id || "",
        cost_price: product.cost_price ?? "",
        price: product.price ?? "",
        marketing_fee: product.marketing_fee ?? "0",
        marketing_fee_type: product.marketing_fee_type || "BAHT",
        weight_grams: product.weight_grams ?? "",
        promo_type: product.promo_type || "NONE",
        promo_min_spend: product.promo_min_spend ?? "",
        promo_start_at: toLocalDateTimeInput(product.promo_start_at),
        promo_end_at: toLocalDateTimeInput(product.promo_end_at),
        description: product.description || "",
        image_url: product.image_url || "",
        image_title: product.image_title || "",
        image_description: product.image_description || "",
        allow_dine_in: product.allow_dine_in ?? true,
        allow_pickup: product.allow_pickup ?? true,
        allow_delivery: product.allow_delivery ?? true,
      });
    } else {
      setProdForm({
        item_name: "",
        category_id: categories[0]?.category_id || "",
        cost_price: "",
        price: "",
        marketing_fee: "0",
        marketing_fee_type: "BAHT",
        weight_grams: "",
        promo_type: "NONE",
        promo_min_spend: "",
        promo_start_at: "",
        promo_end_at: "",
        description: "",
        image_url: "",
        image_title: "",
        image_description: "",
        allow_dine_in: shop?.has_dine_in ?? true,
        allow_pickup: true,
        allow_delivery: shop?.has_delivery ?? true,
      });
    }
    setShowProductModal(true);
  };

  const handleUploadProductImg = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProdImg(true);
    try {
      const blob = await compressImageToBlob(file, { maxSide: 800, quality: 0.75 });
      const url = await uploadToR2(blob, "shops/menus", "product");
      setProdForm((prev) => ({ ...prev, image_url: url }));
    } catch (err) {
      alert("อัปโหลดรูปสินค้าไม่สำเร็จ: " + err.message);
    } finally {
      setUploadingProdImg(false);
    }
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!shop) return;
    if (prodForm.allow_delivery && (!prodForm.weight_grams || Number(prodForm.weight_grams) <= 0)) {
      return alert("กรุณาระบุน้ำหนักรวมกล่องส่ง (กรัม) เนื่องจากเปิดบริการจัดส่ง");
    }

    setSavingProd(true);
    try {
      const url = editingProduct
        ? `${API_BASE}/api/merchant/products/${editingProduct.item_id}`
        : `${API_BASE}/api/merchant/shops/${shop.shop_id}/products`;
      const method = editingProduct ? "PUT" : "POST";

      const payload = {
        owner_account_id: accountId,
        ...prodForm,
        category_id: prodForm.category_id ? Number(prodForm.category_id) : null,
        cost_price: Number(prodForm.cost_price || 0),
        price: Number(prodForm.price || 0),
        marketing_fee: Number(prodForm.marketing_fee || 0),
        weight_grams: prodForm.allow_delivery ? Number(prodForm.weight_grams || 0) : 0,
        promo_min_spend:
          prodForm.promo_type === "MIN_SPEND" ? Number(prodForm.promo_min_spend || 0) : 0,
        promo_start_at:
          prodForm.promo_type !== "NONE" && prodForm.promo_start_at
            ? new Date(prodForm.promo_start_at).toISOString()
            : null,
        promo_end_at:
          prodForm.promo_type !== "NONE" && prodForm.promo_end_at
            ? new Date(prodForm.promo_end_at).toISOString()
            : null,
      };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      setShowProductModal(false);
      loadMyShop();
    } catch (err) {
      alert("บันทึกสินค้าไม่สำเร็จ: " + err.message);
    } finally {
      setSavingProd(false);
    }
  };

  const handleToggleAvailable = async (product) => {
    try {
      await fetch(`${API_BASE}/api/merchant/products/${product.item_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          owner_account_id: accountId,
          is_available: !product.is_available,
        }),
      });
      loadMyShop();
    } catch {
      alert("เปลี่ยนสถานะไม่สำเร็จ");
    }
  };

  // คำนวณกำไรสุทธิเรียลไทม์สำหรับเจ้าของร้าน
  const sellPriceNum = Number(prodForm.price || 0);
  const costPriceNum = Number(prodForm.cost_price || 0);
  const rawFeeNum = Number(prodForm.marketing_fee || 0);
  const feeInBaht =
    prodForm.marketing_fee_type === "PERCENT"
      ? (sellPriceNum * rawFeeNum) / 100
      : rawFeeNum;
  const netProfit = sellPriceNum - costPriceNum - feeInBaht;

  const selectedCategoryName =
    categories.find((c) => String(c.category_id) === String(prodForm.category_id))
      ?.name_th || "แตะเพื่อเลือกหมวดหมู่สินค้า";

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-3 sm:px-5 pt-20 pb-24 space-y-4">
        <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-2xl p-4 shadow-md flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center">
              <Store size={24} />
            </div>
            <div>
              <h1 className="font-black text-base sm:text-lg">บริหารจัดการร้านค้า</h1>
              <p className="text-xs text-emerald-100">
                {shop ? shop.shop_name : "จัดการข้อมูลร้านและสินค้าของคุณ"}
              </p>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center text-slate-400 gap-2">
            <Loader2 size={28} className="animate-spin text-emerald-600" />
            <span className="text-xs font-bold">กำลังโหลดข้อมูลร้านค้า...</span>
          </div>
        ) : !shop ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
            <Store size={40} className="mx-auto text-slate-300" />
            <div className="font-bold text-slate-700">ยังไม่มีร้านค้าที่ผ่านการอนุมัติ</div>
            <p className="text-xs text-slate-500">
              กรุณายื่นคำขอเปิดร้านค้าที่หน้า ร้านค้า ก่อนครับ
            </p>
          </div>
        ) : (
          <>
            <div className="flex gap-2 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setActiveTab("ORDERS")}
                className={`flex-1 py-2.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                  activeTab === "ORDERS"
                    ? "bg-white text-emerald-700 shadow-sm"
                    : "text-slate-500"
                }`}
              >
                <ShoppingBag size={15} /> ออเดอร์เข้า
                {pendingCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black animate-pulse">
                    {pendingCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("SHOP_INFO")}
                className={`flex-1 py-2.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                  activeTab === "SHOP_INFO"
                    ? "bg-white text-emerald-700 shadow-sm"
                    : "text-slate-500"
                }`}
              >
                <Edit3 size={15} /> ข้อมูลร้านค้า
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("PRODUCTS")}
                className={`flex-1 py-2.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                  activeTab === "PRODUCTS"
                    ? "bg-white text-emerald-700 shadow-sm"
                    : "text-slate-500"
                }`}
              >
                <Package size={15} /> สินค้า / เมนู ({products.length})
              </button>

               <button
                 type="button"
                onClick={() => setActiveTab("SUMMARY")}
                className={`flex-1 py-2.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                  activeTab === "SUMMARY"
                    ? "bg-white text-emerald-700 shadow-sm"
                    : "text-slate-500"
                }`}
              >
                <TrendingUp size={15} /> สรุปรายได้
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("RIDERS")}
                className={`flex-1 py-2.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                  activeTab === "RIDERS"
                    ? "bg-white text-emerald-700 shadow-sm"
                    : "text-slate-500"
                }`}
              >
                <Truck size={15} /> รถ / ไรเดอร์
              </button>
            </div>

               

            {activeTab === "ORDERS" && (
              <MerchantOrdersTab
                shop={shop}
                accountId={accountId}
                onPendingCountChange={setPendingCount}
              />
            )}

            {activeTab === "SHOP_INFO" && (
              <form
                onSubmit={handleSaveShop}
                className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4 shadow-xs"
              >
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    รูปปกร้านค้า
                  </label>
                  <div className="relative h-44 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                    <img
                      src={shopForm.cover_image_url || "https://placehold.co/800x400?text=Shop+Cover"}
                      alt="Cover"
                      className="w-full h-full object-cover"
                    />
                    <label className="absolute bottom-2.5 right-2.5 px-3 py-1.5 rounded-xl bg-slate-900/80 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-slate-900">
                      {uploadingCover ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Upload size={14} />
                      )}
                      เปลี่ยนรูปปก
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadCover}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">ชื่อร้านค้า *</label>
                    <input
                      type="text"
                      value={shopForm.shop_name}
                      onChange={(e) => setShopForm({ ...shopForm, shop_name: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">เบอร์โทรร้าน</label>
                    <input
                      type="text"
                      value={shopForm.phone}
                      onChange={(e) => setShopForm({ ...shopForm, phone: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>

                  <div className="sm:col-span-2 p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3">
                    <div className="font-bold text-slate-800">เวลาทำการและวันหยุด</div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-600 mb-1">เวลาเปิด</label>
                        <select
                          value={shopForm.open_time}
                          onChange={(e) => setShopForm({ ...shopForm, open_time: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                        >
                          {THAI_TIME_OPTIONS.map((t) => (
                            <option key={t} value={t}>
                              {t} น.
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold text-slate-600 mb-1">เวลาปิด</label>
                        <select
                          value={shopForm.close_time}
                          onChange={(e) => setShopForm({ ...shopForm, close_time: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                        >
                          {THAI_TIME_OPTIONS.map((t) => (
                            <option key={t} value={t}>
                              {t} น.
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {WEEKDAYS.map((day) => {
                        const isClosed = shopForm.closed_days.includes(day.id);
                        return (
                          <button
                            key={day.id}
                            type="button"
                            onClick={() =>
                              setShopForm((prev) => ({
                                ...prev,
                                closed_days: isClosed
                                  ? prev.closed_days.filter((d) => d !== day.id)
                                  : [...prev.closed_days, day.id],
                              }))
                            }
                            className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition ${
                              isClosed
                                ? "bg-rose-600 text-white border-rose-600"
                                : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
                            }`}
                          >
                            {day.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="sm:col-span-2 p-3 rounded-xl border border-slate-200 space-y-2.5">
                    <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={shopForm.vat_registered}
                        onChange={(e) =>
                          setShopForm({ ...shopForm, vat_registered: e.target.checked })
                        }
                      />
                      จดทะเบียนภาษีมูลค่าเพิ่ม (ออกใบกำกับภาษี VAT 7%)
                    </label>
                    {shopForm.vat_registered && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            เลขประจำตัวผู้เสียภาษี
                          </label>
                          <input
                            type="text"
                            value={shopForm.tax_id}
                            onChange={(e) => setShopForm({ ...shopForm, tax_id: e.target.value })}
                            placeholder="13 หลัก"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">ชื่อสาขา</label>
                          <input
                            type="text"
                            value={shopForm.branch_name}
                            onChange={(e) =>
                              setShopForm({ ...shopForm, branch_name: e.target.value })
                            }
                            placeholder="ร้านสาขาผู้ตำหน่าย"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">คำอธิบายร้าน</label>
                    <textarea
                      rows={2}
                      value={shopForm.description}
                      onChange={(e) => setShopForm({ ...shopForm, description: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">ที่อยู่ร้านค้า</label>
                    <input
                      type="text"
                      value={shopForm.address}
                      onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-1 text-xs">
                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer font-bold">
                    <input
                      type="checkbox"
                      checked={shopForm.has_dine_in}
                      onChange={(e) => setShopForm({ ...shopForm, has_dine_in: e.target.checked })}
                    />
                    <Utensils size={14} className="text-amber-600" /> มีที่นั่งทานที่ร้าน
                  </label>
                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer font-bold">
                    <input
                      type="checkbox"
                      checked={shopForm.has_delivery}
                      onChange={(e) => setShopForm({ ...shopForm, has_delivery: e.target.checked })}
                    />
                    <Bike size={14} className="text-sky-600" /> มีบริการจัดส่ง
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={savingShop}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 hover:bg-emerald-700"
                >
                  {savingShop ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                  บันทึกข้อมูลร้านค้า
                </button>
              </form>
            )}

            {activeTab === "SHOP_INFO" && (
              <form
                onSubmit={handleSaveShop}
                className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4 shadow-xs"
              >
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    รูปปกร้านค้า
                  </label>
                  <div className="relative h-44 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                    <img
                      src={shopForm.cover_image_url || "https://placehold.co/800x400?text=Shop+Cover"}
                      alt="Cover"
                      className="w-full h-full object-cover"
                    />
                    <label className="absolute bottom-2.5 right-2.5 px-3 py-1.5 rounded-xl bg-slate-900/80 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-slate-900">
                      {uploadingCover ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Upload size={14} />
                      )}
                      เปลี่ยนรูปปก
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadCover}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">ชื่อร้านค้า *</label>
                    <input
                      type="text"
                      value={shopForm.shop_name}
                      onChange={(e) => setShopForm({ ...shopForm, shop_name: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">เบอร์โทรร้าน</label>
                    <input
                      type="text"
                      value={shopForm.phone}
                      onChange={(e) => setShopForm({ ...shopForm, phone: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>

                  <div className="sm:col-span-2 p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3">
                    <div className="font-bold text-slate-800">เวลาทำการและวันหยุด</div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-600 mb-1">เวลาเปิด</label>
                        <select
                          value={shopForm.open_time}
                          onChange={(e) => setShopForm({ ...shopForm, open_time: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                        >
                          {THAI_TIME_OPTIONS.map((t) => (
                            <option key={t} value={t}>
                              {t} น.
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold text-slate-600 mb-1">เวลาปิด</label>
                        <select
                          value={shopForm.close_time}
                          onChange={(e) => setShopForm({ ...shopForm, close_time: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                        >
                          {THAI_TIME_OPTIONS.map((t) => (
                            <option key={t} value={t}>
                              {t} น.
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {WEEKDAYS.map((day) => {
                        const isClosed = shopForm.closed_days.includes(day.id);
                        return (
                          <button
                            key={day.id}
                            type="button"
                            onClick={() =>
                              setShopForm((prev) => ({
                                ...prev,
                                closed_days: isClosed
                                  ? prev.closed_days.filter((d) => d !== day.id)
                                  : [...prev.closed_days, day.id],
                              }))
                            }
                            className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition ${
                              isClosed
                                ? "bg-rose-600 text-white border-rose-600"
                                : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
                            }`}
                          >
                            {day.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="sm:col-span-2 p-3 rounded-xl border border-slate-200 space-y-2.5">
                    <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={shopForm.vat_registered}
                        onChange={(e) =>
                          setShopForm({ ...shopForm, vat_registered: e.target.checked })
                        }
                      />
                      จดทะเบียนภาษีมูลค่าเพิ่ม (ออกใบกำกับภาษี VAT 7%)
                    </label>
                    {shopForm.vat_registered && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">
                            เลขประจำตัวผู้เสียภาษี
                          </label>
                          <input
                            type="text"
                            value={shopForm.tax_id}
                            onChange={(e) => setShopForm({ ...shopForm, tax_id: e.target.value })}
                            placeholder="13 หลัก"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">ชื่อสาขา</label>
                          <input
                            type="text"
                            value={shopForm.branch_name}
                            onChange={(e) =>
                              setShopForm({ ...shopForm, branch_name: e.target.value })
                            }
                            placeholder="สำนักงานใหญ่"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">คำอธิบายร้าน</label>
                    <textarea
                      rows={2}
                      value={shopForm.description}
                      onChange={(e) => setShopForm({ ...shopForm, description: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">ที่อยู่ร้านค้า</label>
                    <input
                      type="text"
                      value={shopForm.address}
                      onChange={(e) => setShopForm({ ...shopForm, address: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-1 text-xs">
                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer font-bold">
                    <input
                      type="checkbox"
                      checked={shopForm.has_dine_in}
                      onChange={(e) => setShopForm({ ...shopForm, has_dine_in: e.target.checked })}
                    />
                    <Utensils size={14} className="text-amber-600" /> มีที่นั่งทานที่ร้าน
                  </label>
                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer font-bold">
                    <input
                      type="checkbox"
                      checked={shopForm.has_delivery}
                      onChange={(e) => setShopForm({ ...shopForm, has_delivery: e.target.checked })}
                    />
                    <Bike size={14} className="text-sky-600" /> มีบริการจัดส่ง
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={savingShop}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 hover:bg-emerald-700"
                >
                  {savingShop ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                  บันทึกข้อมูลร้านค้า
                </button>
              </form>
            )}

            {/* แท็บสรุปรายได้: ทุน-กำไร แยกสั่งตรง vs ผ่านรีวิว / ส่งสำเร็จ vs ส่งคืน */}
            {activeTab === "SUMMARY" && (
              <FinancialSummaryPanel
                mode="MERCHANT"
                shopId={shop.shop_id}
                accountId={accountId}
              />
            )}

            {activeTab === "RIDERS" && (
              <ShopRidersPerformanceTab shopId={shop.shop_id} />
            )}

            {activeTab === "PRODUCTS" && (
              <div className="space-y-3">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => openProductModal(null)}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1.5 shadow hover:bg-emerald-700"
                  >
                    <Plus size={16} /> เพิ่มสินค้าใหม่
                  </button>
                </div>

                {products.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500 text-xs">
                    ยังไม่มีสินค้าในร้าน กดปุ่ม "เพิ่มสินค้าใหม่" เพื่อเริ่มขายได้เลยครับ
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {products.map((item) => (
                      <div
                        key={item.item_id}
                        className={`bg-white rounded-2xl border p-3 flex gap-3 shadow-xs ${
                          item.is_available ? "border-slate-200" : "border-slate-200 opacity-60"
                        }`}
                      >
                        <img
                          src={item.image_url || "https://placehold.co/200x200?text=Product"}
                          alt={item.item_name}
                          className="w-20 h-20 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                        <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="font-extrabold text-slate-900 text-xs truncate">
                                {item.item_name}
                              </div>
                              <div className="font-black text-emerald-600 text-xs shrink-0">
                                ฿{Number(item.price).toLocaleString()}
                              </div>
                            </div>

                            {/* แสดงต้นทุน / ค่าการตลาด (เฉพาะเจ้าของร้าน) */}
                            <div className="flex flex-wrap gap-1.5 mt-1 text-[10px]">
                              {Number(item.cost_price) > 0 && (
                                <span className="text-slate-500">
                                  ทุน ฿{Number(item.cost_price).toLocaleString()}
                                </span>
                              )}
                              {Number(item.marketing_fee) > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                                  ค่าคอม{" "}
                                  {item.marketing_fee_type === "PERCENT"
                                    ? `${item.marketing_fee}%`
                                    : `฿${Number(item.marketing_fee).toLocaleString()}`}
                                </span>
                              )}
                              {Number(item.weight_grams) > 0 && (
                                <span className="text-slate-500">
                                  • {item.weight_grams} กรัม
                                </span>
                              )}
                            </div>

                            {/* นาฬิกานับถอยหลังโปรโมชั่นแบบไทย */}
                            {item.promo_type && item.promo_type !== "NONE" && (
                              <div className="mt-1.5">
                                <ThaiPromoCountdown
                                  promoType={item.promo_type}
                                  promoMinSpend={item.promo_min_spend}
                                  promoStartAt={item.promo_start_at}
                                  promoEndAt={item.promo_end_at}
                                  compact
                                />
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => openProductModal(item)}
                              className="flex-1 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold hover:bg-slate-200"
                            >
                              แก้ไข
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleAvailable(item)}
                              className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 ${
                                item.is_available
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-rose-50 text-rose-600"
                              }`}
                            >
                              {item.is_available ? (
                                <>
                                  <CheckCircle2 size={12} /> เปิดขาย
                                </>
                              ) : (
                                <>
                                  <XCircle size={12} /> ปิดชั่วคราว
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal เพิ่ม / แก้ไขสินค้า */}
      {showProductModal && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
          <form
            onSubmit={handleSaveProduct}
            className="bg-white rounded-2xl max-w-md w-full max-h-[92vh] overflow-y-auto p-4 space-y-3 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="font-black text-slate-900 text-sm">
                {editingProduct ? "แก้ไขสินค้า" : "เพิ่มสินค้าใหม่"}
              </div>
              <button
                type="button"
                onClick={() => setShowProductModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
              >
                <X size={18} />
              </button>
            </div>

            {/* อัปโหลดรูปสินค้า */}
            <div className="flex items-center gap-3">
              <img
                src={prodForm.image_url || "https://placehold.co/200x200?text=No+Image"}
                alt="Preview"
                className="w-20 h-20 rounded-xl object-cover border border-slate-200 shrink-0"
              />
              <div className="flex-1 space-y-1.5">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white font-bold cursor-pointer hover:bg-slate-800">
                  {uploadingProdImg ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Upload size={14} />
                  )}
                  เลือกรูปสินค้า
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadProductImg}
                    className="hidden"
                  />
                </label>
                <div className="text-[10px] text-slate-400">บีบอัดและส่งเข้า R2 อัตโนมัติ</div>
              </div>
            </div>

            {/* ชื่อสินค้า */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">ชื่อสินค้า *</label>
              <input
                type="text"
                value={prodForm.item_name}
                onChange={(e) => setProdForm({ ...prodForm, item_name: e.target.value })}
                placeholder="เช่น ส้มตำปูปลาร้า, ผักสดแพ็ค"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                required
              />
            </div>

            {/* หมวดหมู่สินค้าตามประเภทร้าน (เปิด Bottom Sheet เต็มจอ ไม่บีบเล็กบนมือถือ) */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                หมวดหมู่สินค้า (ตามประเภทร้านของคุณ)
              </label>
              <button
                type="button"
                onClick={() => setShowCategorySheet(true)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white flex items-center justify-between text-left text-sm font-semibold text-slate-800 hover:border-emerald-500"
              >
                <span className="truncate">{selectedCategoryName}</span>
                <ChevronDown size={16} className="text-slate-400 shrink-0" />
              </button>
            </div>

            {/* โซนราคาทุน / ราคาขาย / ค่าการตลาด */}
            <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2.5">
              <div className="flex items-center gap-1.5 font-extrabold text-emerald-900">
                <Calculator size={14} /> ราคาและค่าการตลาด (เห็นเฉพาะร้านค้า)
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ราคาทุน (บาท)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={prodForm.cost_price}
                    onChange={(e) => setProdForm({ ...prodForm, cost_price: e.target.value })}
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ราคาขาย (บาท) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={prodForm.price}
                    onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                    placeholder="50"
                    className="w-full px-3 py-2 rounded-xl border border-emerald-400 bg-white text-sm font-bold text-emerald-700"
                    required
                  />
                </div>
              </div>

              {/* ค่าการตลาด (สำหรับนักรีวิวปักตะกร้า 0 - ไม่จำกัด) */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  ค่าการตลาดให้นักรีวิวปักตะกร้า (0 = ไม่เปิดปักตะกร้า)
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={prodForm.marketing_fee}
                    onChange={(e) => setProdForm({ ...prodForm, marketing_fee: e.target.value })}
                    placeholder="0"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  />
                  <div className="flex rounded-xl border border-slate-300 overflow-hidden bg-white shrink-0">
                    <button
                      type="button"
                      onClick={() => setProdForm({ ...prodForm, marketing_fee_type: "BAHT" })}
                      className={`px-3 py-2 text-xs font-bold ${
                        prodForm.marketing_fee_type === "BAHT"
                          ? "bg-amber-500 text-white"
                          : "text-slate-600"
                      }`}
                    >
                      บาท
                    </button>
                    <button
                      type="button"
                      onClick={() => setProdForm({ ...prodForm, marketing_fee_type: "PERCENT" })}
                      className={`px-3 py-2 text-xs font-bold ${
                        prodForm.marketing_fee_type === "PERCENT"
                          ? "bg-amber-500 text-white"
                          : "text-slate-600"
                      }`}
                    >
                      %
                    </button>
                  </div>
                </div>
              </div>

              {/* สรุปกำไรสุทธิเรียลไทม์ */}
              <div className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-white border border-emerald-200 text-[11px]">
                <span className="text-slate-600 font-bold">กำไรสุทธิต่อชิ้น (หลังหักทุน+ค่าคอม):</span>
                <span
                  className={`font-black text-sm ${
                    netProfit >= 0 ? "text-emerald-700" : "text-rose-600"
                  }`}
                >
                  ฿{netProfit.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* โซนโปรโมชั่น + เวลานับถอยหลังแบบไทย */}
            <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-200 space-y-2.5">
              <div className="flex items-center gap-1.5 font-extrabold text-rose-900">
                <Tag size={14} /> โปรโมชั่นและเวลานับถอยหลัง
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PROMO_OPTIONS.map((p) => {
                  const active = prodForm.promo_type === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setProdForm({ ...prodForm, promo_type: p.id })}
                      className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition ${
                        active
                          ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                          : "bg-white text-slate-600 border-slate-300"
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>

              {prodForm.promo_type === "MIN_SPEND" && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    ยอดซื้อขั้นต่ำ (บาท)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={prodForm.promo_min_spend}
                    onChange={(e) => setProdForm({ ...prodForm, promo_min_spend: e.target.value })}
                    placeholder="เช่น 200"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  />
                </div>
              )}

              {prodForm.promo_type !== "NONE" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">เริ่มโปรโมชั่น</label>
                    <ThaiDateTimePicker
                      value={prodForm.promo_start_at}
                      onChange={(val) => setProdForm({ ...prodForm, promo_start_at: val })}
                      placeholder="เลือกวันเริ่มโปรโมชั่น"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">สิ้นสุดโปรโมชั่น *</label>
                    <ThaiDateTimePicker
                      value={prodForm.promo_end_at}
                      onChange={(val) => setProdForm({ ...prodForm, promo_end_at: val })}
                      placeholder="เลือกวันสิ้นสุดโปรโมชั่น"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* รายละเอียดสินค้า */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">รายละเอียดสินค้า</label>
              <textarea
                rows={2}
                value={prodForm.description}
                onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                placeholder="ระบุส่วนประกอบ ขนาด หรือรายละเอียดเพิ่มเติม..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            {/* ตัวเลือกรูปแบบการรับสินค้า + น้ำหนักรวมกล่องส่ง */}
            <div className="space-y-2">
              <label className="block font-bold text-slate-700">
                ตัวเลือกการรับสินค้าสำหรับลูกค้า
              </label>
              <div className="grid grid-cols-3 gap-2">
                <label className="flex flex-col items-center gap-1 p-2 rounded-xl border border-slate-200 cursor-pointer text-center">
                  <input
                    type="checkbox"
                    checked={prodForm.allow_dine_in}
                    onChange={(e) => setProdForm({ ...prodForm, allow_dine_in: e.target.checked })}
                  />
                  <Utensils size={14} className="text-amber-600" />
                  <span className="text-[10px] font-bold">กินที่ร้าน</span>
                </label>
                <label className="flex flex-col items-center gap-1 p-2 rounded-xl border border-slate-200 cursor-pointer text-center">
                  <input
                    type="checkbox"
                    checked={prodForm.allow_pickup}
                    onChange={(e) => setProdForm({ ...prodForm, allow_pickup: e.target.checked })}
                  />
                  <ShoppingBag size={14} className="text-emerald-600" />
                  <span className="text-[10px] font-bold">มารับเอง</span>
                </label>
                <label className="flex flex-col items-center gap-1 p-2 rounded-xl border border-slate-200 cursor-pointer text-center">
                  <input
                    type="checkbox"
                    checked={prodForm.allow_delivery}
                    onChange={(e) => setProdForm({ ...prodForm, allow_delivery: e.target.checked })}
                  />
                  <Bike size={14} className="text-sky-600" />
                  <span className="text-[10px] font-bold">จัดส่งได้</span>
                </label>
              </div>

              {prodForm.allow_delivery && (
                <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200">
                  <label className="flex items-center gap-1 font-bold text-sky-900 mb-1">
                    <Scale size={13} /> น้ำหนักรวมกล่องส่ง (กรัม) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={prodForm.weight_grams}
                    onChange={(e) => setProdForm({ ...prodForm, weight_grams: e.target.value })}
                    placeholder="เช่น 500 (ครึ่งกิโลกรัม)"
                    className="w-full px-3 py-2 rounded-xl border border-sky-300 bg-white text-sm"
                    required
                  />
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={savingProd}
              className="w-full py-3 rounded-xl bg-emerald-600 text-white font-extrabold text-sm flex items-center justify-center gap-1.5 hover:bg-emerald-700"
            >
              {savingProd && <Loader2 size={15} className="animate-spin" />}
              {editingProduct ? "บันทึกการแก้ไข" : "เพิ่มสินค้าลงร้าน"}
            </button>
          </form>
        </div>
      )}

      {/* Bottom Sheet เลือกหมวดหมู่สินค้า */}
      <MobileBottomSheetSelect
        isOpen={showCategorySheet}
        onClose={() => setShowCategorySheet(false)}
        title="เลือกหมวดหมู่สินค้า"
        options={categories}
        selectedValue={prodForm.category_id}
        onSelect={(catId) => setProdForm((prev) => ({ ...prev, category_id: catId }))}
      />
    </Layout>
  );
}