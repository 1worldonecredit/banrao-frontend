import React, { useEffect, useState, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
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
  ScanBarcode,
  Camera,
  ImagePlus,
  Trash2,
  AlertTriangle,
  Award,
  Mic,
  BookOpen,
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

function toLocalDateTimeInput(isoStr) {
  if (!isoStr) return "";
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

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
  const navigate = useNavigate();
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const accountId = userData.account_id || userData.id || "";

  const [activeTab, setActiveTab] = useState("ORDERS");
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [shop, setShop] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [shopGallery, setShopGallery] = useState([]);
  const [suggestedSubCats, setSuggestedSubCats] = useState([]);

  const [shopForm, setShopForm] = useState({
    shop_name: "",
    description: "",
    story_text: "",
    years_open: "",
    shop_highlight: "",
    total_tables: "0",
    available_tables: "0",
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
  const [uploadingGallery, setUploadingGallery] = useState(false);

  // Modal เพิ่ม/แก้ไขสินค้า
  const [showProductModal, setShowProductModal] = useState(false);
  const [showCategorySheet, setShowCategorySheet] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [lookingUpBarcode, setLookingUpBarcode] = useState(false);
  const [barcodeStatusMsg, setBarcodeStatusMsg] = useState("");
  const barcodePhotoRef = useRef(null);

  const [prodForm, setProdForm] = useState({
    item_name: "",
    barcode: "",
    category_id: "",
    sub_category: "",
    unit_name: "ชิ้น",
    quality_grade: "มาตรฐานคัดสรรชุมชน",
    cost_price: "",
    price: "",
    stock_qty: "10",
    min_stock_alert: "5",
    reward_points: "0",
    pack_size: "1",
    pack_price: "",
    discount_value: "0",
    discount_type: "BAHT",
    marketing_fee: "0",
    marketing_fee_type: "BAHT",
    weight_grams: "",
    promo_type: "NONE",
    promo_min_spend: "",
    promo_start_at: "",
    promo_end_at: "",
    description: "",
    product_story: "",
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
        let mergedShop = data.shop;
        let mergedProducts = data.products || [];

        // โหลดข้อมูลเสริม (สตอรี่ร้าน, แกลเลอรี 3-10 ภาพ, บาร์โค้ด, สต็อก, ลิมิต, แต้ม, สตอรี่สินค้า) มารวมให้ครบ
        try {
          const extRes = await fetch(
            `${API_BASE}/api/merchant-voice/shop-readiness/${data.shop.shop_id}`
          );
          const extJson = await extRes.json();
          if (extJson.success && extJson.data) {
            mergedShop = { ...mergedShop, ...(extJson.data.shop || {}) };
            setShopGallery(extJson.data.gallery || []);
            setSuggestedSubCats(extJson.data.category_profile?.sub_categories || []);

            const extMap = new Map(
              (extJson.data.products || []).map((p) => [String(p.item_id), p])
            );
            mergedProducts = mergedProducts.map((p) => ({
              ...(extMap.get(String(p.item_id)) || {}),
              ...p,
              // เก็บค่าฟิลด์ใหม่จาก extMap เสมอเผื่อ API เดิมไม่ได้ select มา
              barcode: extMap.get(String(p.item_id))?.barcode ?? p.barcode ?? "",
              product_story: extMap.get(String(p.item_id))?.product_story ?? p.product_story ?? "",
              sub_category: extMap.get(String(p.item_id))?.sub_category ?? p.sub_category ?? "",
              unit_name: extMap.get(String(p.item_id))?.unit_name ?? p.unit_name ?? "ชิ้น",
              stock_qty: extMap.get(String(p.item_id))?.stock_qty ?? p.stock_qty ?? 0,
              min_stock_alert: extMap.get(String(p.item_id))?.min_stock_alert ?? p.min_stock_alert ?? 5,
              reward_points: extMap.get(String(p.item_id))?.reward_points ?? p.reward_points ?? 0,
              pack_size: extMap.get(String(p.item_id))?.pack_size ?? p.pack_size ?? 1,
              pack_price: extMap.get(String(p.item_id))?.pack_price ?? p.pack_price ?? null,
              discount_value: extMap.get(String(p.item_id))?.discount_value ?? p.discount_value ?? 0,
              discount_type: extMap.get(String(p.item_id))?.discount_type ?? p.discount_type ?? "BAHT",
              quality_grade: extMap.get(String(p.item_id))?.quality_grade ?? p.quality_grade ?? "",
            }));
          }
        } catch {}

        setShop(mergedShop);
        setProducts(mergedProducts);
        setShopForm({
          shop_name: mergedShop.shop_name || "",
          description: mergedShop.description || "",
          story_text: mergedShop.story_text || "",
          years_open: mergedShop.years_open ?? "",
          shop_highlight: mergedShop.shop_highlight || "",
          total_tables: String(mergedShop.total_tables ?? 0),
          available_tables: String(mergedShop.available_tables ?? 0),
          phone: mergedShop.phone || "",
          address: mergedShop.address || "",
          cover_image_url: mergedShop.cover_image_url || "",
          open_time: mergedShop.operating_hours?.open_time || "08:00",
          close_time: mergedShop.operating_hours?.close_time || "18:00",
          closed_days: Array.isArray(mergedShop.operating_hours?.closed_days)
            ? mergedShop.operating_hours.closed_days
            : [],
          has_dine_in: Boolean(mergedShop.has_dine_in),
          has_delivery: Boolean(mergedShop.has_delivery),
          vat_registered: Boolean(mergedShop.vat_registered),
          tax_id: mergedShop.tax_id || "",
          branch_name: mergedShop.branch_name || "",
        });

        if (mergedShop.shop_type_id) {
          fetch(
            `${API_BASE}/api/product-categories?shop_type_id=${encodeURIComponent(
              mergedShop.shop_type_id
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

  const handleUploadGalleryPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !shop) return;
    setUploadingGallery(true);
    try {
      const blob = await compressImageToBlob(file, { maxSide: 1200, quality: 0.82 });
      const url = await uploadToR2(blob, "shops/gallery", "shop-view");
      const res = await fetch(`${API_BASE}/api/merchant-voice/shop-gallery/${shop.shop_id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image_url: url }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      loadMyShop();
    } catch (err) {
      alert(err.message || "อัปโหลดภาพบรรยากาศร้านไม่สำเร็จ");
    } finally {
      setUploadingGallery(false);
    }
  };

  const handleDeleteGalleryPhoto = async (galleryId) => {
    if (!window.confirm("ต้องการลบภาพมุมมองร้านนี้หรือไม่?")) return;
    try {
      await fetch(`${API_BASE}/api/merchant-voice/shop-gallery/${galleryId}`, {
        method: "DELETE",
      });
      loadMyShop();
    } catch {}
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

      // ซิงก์สตอรี่ร้านค้า + ปีที่เปิด + จุดเด่น + โต๊ะว่าง
      await fetch(`${API_BASE}/api/merchant-voice/shop-extended/${shop.shop_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          owner_account_id: accountId,
          story_text: shopForm.story_text,
          years_open: shopForm.years_open,
          shop_highlight: shopForm.shop_highlight,
          total_tables: shopForm.total_tables,
          available_tables: shopForm.available_tables,
        }),
      });

      alert("บันทึกข้อมูลร้านค้าและสตอรี่เรียบร้อยแล้ว");
      loadMyShop();
    } catch (err) {
      alert("บันทึกไม่สำเร็จ: " + err.message);
    } finally {
      setSavingShop(false);
    }
  };

  const openProductModal = (product = null) => {
    setEditingProduct(product);
    setBarcodeStatusMsg("");
    if (product) {
      setProdForm({
        item_name: product.item_name || "",
        barcode: product.barcode || "",
        category_id: product.category_id || "",
        sub_category: product.sub_category || "",
        unit_name: product.unit_name || "ชิ้น",
        quality_grade: product.quality_grade || "มาตรฐานคัดสรรชุมชน",
        cost_price: product.cost_price ?? "",
        price: product.price ?? "",
        stock_qty: String(product.stock_qty ?? 0),
        min_stock_alert: String(product.min_stock_alert ?? 5),
        reward_points: String(product.reward_points ?? 0),
        pack_size: String(product.pack_size ?? 1),
        pack_price: product.pack_price ?? "",
        discount_value: String(product.discount_value ?? 0),
        discount_type: product.discount_type || "BAHT",
        marketing_fee: product.marketing_fee ?? "0",
        marketing_fee_type: product.marketing_fee_type || "BAHT",
        weight_grams: product.weight_grams ?? "",
        promo_type: product.promo_type || "NONE",
        promo_min_spend: product.promo_min_spend ?? "",
        promo_start_at: toLocalDateTimeInput(product.promo_start_at),
        promo_end_at: toLocalDateTimeInput(product.promo_end_at),
        description: product.description || "",
        product_story: product.product_story || "",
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
        barcode: "",
        category_id: categories[0]?.category_id || "",
        sub_category: suggestedSubCats[0] || "",
        unit_name: "ชิ้น",
        quality_grade: "มาตรฐานคัดสรรชุมชน",
        cost_price: "",
        price: "",
        stock_qty: "10",
        min_stock_alert: "5",
        reward_points: "0",
        pack_size: "1",
        pack_price: "",
        discount_value: "0",
        discount_type: "BAHT",
        marketing_fee: "0",
        marketing_fee_type: "BAHT",
        weight_grams: "",
        promo_type: "NONE",
        promo_min_spend: "",
        promo_start_at: "",
        promo_end_at: "",
        description: "",
        product_story: "",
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

  // ค้นหาบาร์โค้ดจากคลังกลาง 15,000+ รายการ แล้วเติมชื่อ/รูป/หมวดย่อยอัตโนมัติ
  const handleLookupBarcode = async (codeOverride = null) => {
    const code = String(codeOverride ?? prodForm.barcode ?? "").trim();
    if (!code || !shop) return;
    setLookingUpBarcode(true);
    setBarcodeStatusMsg("");
    try {
      const res = await fetch(
        `${API_BASE}/api/merchant-voice/barcode/${encodeURIComponent(code)}?shop_id=${encodeURIComponent(shop.shop_id)}`
      );
      const data = await res.json();
      if (data.existing_in_shop && !editingProduct) {
        setBarcodeStatusMsg(
          `พบบาร์โค้ดนี้ในร้านแล้ว ("${data.existing_in_shop.item_name}") หากต้องการแก้แนะนำกดแก้ไขที่รายการเดิม`
        );
      } else if (data.catalog_found && data.catalog_item) {
        const c = data.catalog_item;
        setProdForm((prev) => ({
          ...prev,
          barcode: code,
          item_name: prev.item_name || c.product_name || "",
          sub_category: prev.sub_category || c.category_name || "",
          unit_name: c.unit_name || prev.unit_name || "ชิ้น",
          weight_grams: prev.weight_grams || (c.weight_grams ? String(c.weight_grams) : ""),
          price: prev.price || (c.suggested_price ? String(c.suggested_price) : ""),
          image_url: prev.image_url || c.default_image_url || "",
          description: prev.description || c.description || "",
        }));
        setBarcodeStatusMsg(`ดึงข้อมูลจากคลังกลางสำเร็จ: ${c.product_name}`);
      } else {
        setBarcodeStatusMsg("ยังไม่พบบาร์โค้ดนี้ในคลังกลาง — กรอกชื่อแล้วบันทึก ระบบจะจำเข้าคลังกลางให้อัตโนมัติ");
      }
    } catch {
      setBarcodeStatusMsg("ค้นหาบาร์โค้ดไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setLookingUpBarcode(false);
    }
  };

  // ถ่ายรูปบาร์โค้ด/ฉลากสินค้าให้ AI อ่าน (ใช้ได้ทุกเครื่องรวม iPhone)
  const handleScanBarcodePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !shop) return;
    setLookingUpBarcode(true);
    setBarcodeStatusMsg("ไซรัสกำลังอ่านบาร์โค้ดและฉลากสินค้า...");
    try {
      const blob = await compressImageToBlob(file, { maxSide: 1024, quality: 0.8 });
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const res = await fetch(`${API_BASE}/api/merchant-voice/scan-barcode-image`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ image_base64: reader.result, shop_id: shop.shop_id }),
          });
          const data = await res.json();
          const picked = data.catalog_item || data.ai_extracted || {};
          setProdForm((prev) => ({
            ...prev,
            barcode: data.barcode || picked.barcode || prev.barcode,
            item_name: picked.product_name || prev.item_name,
            sub_category: picked.category_name || picked.sub_category || prev.sub_category,
            unit_name: picked.unit_name || prev.unit_name || "ชิ้น",
            price: prev.price || (picked.suggested_price ? String(picked.suggested_price) : ""),
            image_url: prev.image_url || picked.default_image_url || "",
            description: prev.description || picked.description || "",
          }));
          setBarcodeStatusMsg(
            picked.product_name
              ? `อ่านฉลากสำเร็จ: ${picked.product_name}${data.barcode ? ` (${data.barcode})` : ""}`
              : "อ่านภาพแล้ว กรุณาตรวจสอบและกรอกข้อมูลเพิ่มเติม"
          );
        } catch {
          setBarcodeStatusMsg("อ่านภาพไม่สำเร็จ กรุณาลองถ่ายใหม่ในที่สว่าง");
        } finally {
          setLookingUpBarcode(false);
        }
      };
      reader.readAsDataURL(blob);
    } catch {
      setLookingUpBarcode(false);
    }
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

      // ซิงก์ฟิลด์ใหม่ทั้งหมด (บาร์โค้ด, สต็อก, ลิมิต, แต้ม, แพ็ก/เซ็ต, ส่วนลด, สตอรี่, เกรด)
      const savedItemId =
        editingProduct?.item_id ||
        data.item?.item_id ||
        data.product?.item_id ||
        data.data?.item_id ||
        null;

      await fetch(`${API_BASE}/api/merchant-voice/product-extended`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shop_id: shop.shop_id,
          item_id: savedItemId,
          item_name: prodForm.item_name,
          price: Number(prodForm.price || 0),
          image_url: prodForm.image_url,
          barcode: prodForm.barcode,
          sub_category: prodForm.sub_category,
          unit_name: prodForm.unit_name,
          stock_qty: prodForm.stock_qty,
          min_stock_alert: prodForm.min_stock_alert,
          reward_points: prodForm.reward_points,
          pack_size: prodForm.pack_size,
          pack_price: prodForm.pack_price,
          discount_value: prodForm.discount_value,
          discount_type: prodForm.discount_type,
          product_story: prodForm.product_story,
          quality_grade: prodForm.quality_grade,
        }),
      }).catch(() => {});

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

  const lowStockProducts = products.filter(
    (p) => p.is_available && Number(p.stock_qty ?? 0) <= Number(p.min_stock_alert ?? 5)
  );
  const totalShopPhotos = shopGallery.length + (shopForm.cover_image_url ? 1 : 0);

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-3 sm:px-5 pt-20 pb-24 space-y-4">
        {/* ส่วนหัว + ปุ่มลัดเข้าสตูดิโอเสียงไซรัส */}
        <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-2xl p-4 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Store size={24} />
            </div>
            <div>
              <h1 className="font-black text-base sm:text-lg">บริหารจัดการร้านค้า</h1>
              <p className="text-xs text-emerald-100">
                {shop ? shop.shop_name : "จัดการข้อมูลร้านและสินค้าของคุณ"}
              </p>
            </div>
          </div>

          {shop && (
            <button
              type="button"
              onClick={() => navigate("/merchant-studio")}
              className="px-3.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-900 text-amber-300 border border-amber-400/50 text-xs font-black flex items-center justify-center gap-1.5 shadow transition shrink-0"
            >
              <Mic size={15} className="text-emerald-400" />
              <span>ไซรัสช่วยจัดการร้าน / สแกนบาร์โค้ด</span>
            </button>
          )}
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
            <div className="flex gap-1.5 sm:gap-2 bg-slate-100 p-1 rounded-xl overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setActiveTab("ORDERS")}
                className={`flex-1 min-w-fit px-2.5 py-2.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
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
                className={`flex-1 min-w-fit px-2.5 py-2.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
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
                className={`flex-1 min-w-fit px-2.5 py-2.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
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
                className={`flex-1 min-w-fit px-2.5 py-2.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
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
                className={`flex-1 min-w-fit px-2.5 py-2.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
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

            {/* === แท็บข้อมูลร้านค้า (ลบชุดซ้ำออกแล้ว + เพิ่มสตอรี่ร้าน, แกลเลอรี 3-10 ภาพ, จำนวนโต๊ะ) === */}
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

                {/* แกลเลอรีภาพบรรยากาศร้าน 3–10 มุมมอง */}
                <div className="p-3 rounded-xl border border-blue-200 bg-blue-50/40 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-slate-800">
                      ภาพบรรยากาศร้านหลายมุมมอง ({totalShopPhotos} / 10 ภาพ — แนะนำอย่างน้อย 3 ภาพ)
                    </div>
                    <label
                      className={`px-3 py-1.5 rounded-xl bg-blue-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:bg-blue-700 ${
                        totalShopPhotos >= 10 ? "opacity-40 pointer-events-none" : ""
                      }`}
                    >
                      {uploadingGallery ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <ImagePlus size={13} />
                      )}
                      เพิ่มมุมร้าน
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadGalleryPhoto}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {shopGallery.length === 0 ? (
                    <div className="text-[11px] text-slate-500">
                      เพิ่มภาพหน้าร้าน มุมนั่งทาน หรือครัว 3–10 ภาพ เพื่อให้ไซรัสดึงภาพโชว์ดึงดูดลูกค้าได้เต็มตา
                    </div>
                  ) : (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {shopGallery.map((g) => (
                        <div
                          key={g.gallery_id}
                          className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 shrink-0"
                        >
                          <img src={g.image_url} alt="มุมร้าน" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => handleDeleteGalleryPhoto(g.gallery_id)}
                            className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white"
                          >
                            <Trash2 size={10} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* สตอรี่ร้านค้า (สำหรับไซรัสเล่าดึงดูดลูกค้า) */}
                <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-black text-emerald-900 flex items-center gap-1.5">
                      <BookOpen size={15} /> สตอรี่ / เรื่องราวของร้าน (ไซรัสใช้เล่าดึงดูดลูกค้า)
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate("/merchant-studio")}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 text-amber-300 text-[10px] font-black flex items-center gap-1"
                    >
                      <Sparkles size={11} /> ให้ไซรัสช่วยถามและแต่งให้
                    </button>
                  </div>

                  <textarea
                    rows={3}
                    value={shopForm.story_text}
                    onChange={(e) => setShopForm({ ...shopForm, story_text: e.target.value })}
                    placeholder="เล่าที่มาของร้าน สูตรลับ ความตั้งใจ หรือเหตุผลที่ลูกค้าต้องมาลอง..."
                    className="w-full px-3 py-2 rounded-xl border border-emerald-300 bg-white"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">เปิดให้บริการมากี่ปี</label>
                      <input
                        type="number"
                        min="0"
                        value={shopForm.years_open}
                        onChange={(e) => setShopForm({ ...shopForm, years_open: e.target.value })}
                        placeholder="เช่น 5"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">จุดเด่น / ทีเด็ดประจำร้าน</label>
                      <input
                        type="text"
                        value={shopForm.shop_highlight}
                        onChange={(e) => setShopForm({ ...shopForm, shop_highlight: e.target.value })}
                        placeholder="เช่น น้ำจิ้มสูตรคุณยาย, คั่วกาแฟสดเอง"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                      />
                    </div>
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
                    <label className="block font-bold text-slate-700 mb-1">คำอธิบายร้าน (แบบสั้น)</label>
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

                <div className="space-y-2.5 pt-1 text-xs">
                  <div className="flex flex-wrap gap-3">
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

                  {shopForm.has_dine_in && (
                    <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-amber-50/60 border border-amber-200">
                      <div>
                        <label className="block font-bold text-amber-900 mb-1">จำนวนโต๊ะทั้งหมด</label>
                        <input
                          type="number"
                          min="0"
                          value={shopForm.total_tables}
                          onChange={(e) => setShopForm({ ...shopForm, total_tables: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-amber-900 mb-1">จำนวนโต๊ะว่างขณะนี้</label>
                        <input
                          type="number"
                          min="0"
                          value={shopForm.available_tables}
                          onChange={(e) =>
                            setShopForm({ ...shopForm, available_tables: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white"
                        />
                      </div>
                    </div>
                  )}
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
                {/* แถบแจ้งเตือนสินค้าใกล้หมดสต็อก */}
                {lowStockProducts.length > 0 && (
                  <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="font-bold text-rose-800 flex items-center gap-1.5">
                      <AlertTriangle size={16} className="text-rose-600 shrink-0" />
                      <span>
                        สินค้าสต็อกถึงลิมิตต้องสั่งเพิ่ม ({lowStockProducts.length} รายการ):{" "}
                        {lowStockProducts
                          .slice(0, 3)
                          .map((x) => `${x.item_name} (เหลือ ${x.stock_qty})`)
                          .join(", ")}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate("/merchant-studio")}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-black shrink-0"
                    >
                      สั่งไซรัสเติมสต็อกด้วยเสียง
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => navigate("/merchant-studio")}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 text-amber-300 text-xs font-extrabold flex items-center gap-1.5 shadow hover:bg-slate-800"
                  >
                    <ScanBarcode size={16} className="text-emerald-400" />
                    ไซรัสช่วยเพิ่มสินค้า / สแกนบาร์โค้ด
                  </button>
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
                    ยังไม่มีสินค้าในร้าน กดปุ่ม "เพิ่มสินค้าใหม่" หรือให้ "ไซรัสช่วยเพิ่มสินค้า / สแกนบาร์โค้ด" ได้เลยครับ
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {products.map((item) => {
                      const isLow = Number(item.stock_qty ?? 0) <= Number(item.min_stock_alert ?? 5);
                      return (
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

                              {/* แสดงต้นทุน / สต็อก / บาร์โค้ด / แพ็ก / แต้ม / ค่าคอม */}
                              <div className="flex flex-wrap gap-1 mt-1 text-[10px]">
                                <span
                                  className={`px-1.5 py-0.5 rounded font-black ${
                                    isLow
                                      ? "bg-rose-100 text-rose-700"
                                      : "bg-emerald-50 text-emerald-700"
                                  }`}
                                >
                                  สต็อก {item.stock_qty ?? 0} {item.unit_name || "ชิ้น"}
                                </span>
                                {item.barcode && (
                                  <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-mono font-bold">
                                    BC: {item.barcode}
                                  </span>
                                )}
                                {item.pack_price && (
                                  <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 font-bold">
                                    แพ็ก {item.pack_size}: ฿{Number(item.pack_price).toLocaleString()}
                                  </span>
                                )}
                                {Number(item.discount_value) > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-bold">
                                    ลด {item.discount_value}
                                    {item.discount_type === "PERCENT" ? "%" : "฿"}
                                  </span>
                                )}
                                {Number(item.reward_points) > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 font-bold">
                                    +{item.reward_points} แต้ม
                                  </span>
                                )}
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
                                  <span className="text-slate-500">• {item.weight_grams} กรัม</span>
                                )}
                              </div>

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
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal เพิ่ม / แก้ไขสินค้า (ครบทั้งบาร์โค้ด, สต็อก, ลิมิต, แต้ม, แพ็ก/เซ็ต, สตอรี่ + ฟีเจอร์เดิมทั้งหมด) */}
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

            {/* โซนบาร์โค้ด (ยิงปืนบาร์โค้ด / ค้นคลังกลาง / ถ่ายรูปให้ AI อ่านฉลาก) */}
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-amber-900 flex items-center gap-1">
                  <ScanBarcode size={14} /> บาร์โค้ดสินค้า (ถ้ามี)
                </span>
                <input
                  ref={barcodePhotoRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleScanBarcodePhoto}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={lookingUpBarcode}
                  onClick={() => barcodePhotoRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 text-amber-300 text-[10px] font-black flex items-center gap-1"
                >
                  <Camera size={12} /> ถ่ายสแกนฉลาก (AI)
                </button>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={prodForm.barcode}
                  onChange={(e) => setProdForm({ ...prodForm, barcode: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleLookupBarcode();
                    }
                  }}
                  placeholder="ยิงปืนบาร์โค้ดหรือพิมพ์ 885..."
                  className="flex-1 px-3 py-2 rounded-xl border border-amber-300 bg-white font-mono text-xs font-bold"
                />
                <button
                  type="button"
                  disabled={lookingUpBarcode || !prodForm.barcode.trim()}
                  onClick={() => handleLookupBarcode()}
                  className="px-3 py-2 rounded-xl bg-amber-500 text-white font-black text-xs disabled:opacity-40"
                >
                  {lookingUpBarcode ? <Loader2 size={14} className="animate-spin" /> : "ดึงชื่อ"}
                </button>
              </div>
              {barcodeStatusMsg && (
                <div className="text-[10.5px] font-bold text-amber-900">{barcodeStatusMsg}</div>
              )}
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
                placeholder="เช่น ส้มตำปูปลาร้า, ผักสดแพ็ค, กาแฟเย็น"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                required
              />
            </div>

            {/* หมวดหมู่สินค้า + หมวดย่อยตามประเภทร้าน */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">หมวดหมู่หลัก</label>
                <button
                  type="button"
                  onClick={() => setShowCategorySheet(true)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white flex items-center justify-between text-left text-xs font-semibold text-slate-800 hover:border-emerald-500"
                >
                  <span className="truncate">{selectedCategoryName}</span>
                  <ChevronDown size={15} className="text-slate-400 shrink-0" />
                </button>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">หมวดย่อย (เช่น ผัด/ทอด/กาแฟปั่น)</label>
                <input
                  type="text"
                  list="cyrus-subcats-list"
                  value={prodForm.sub_category}
                  onChange={(e) => setProdForm({ ...prodForm, sub_category: e.target.value })}
                  placeholder="พิมพ์หรือเลือกหมวดย่อย"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
                <datalist id="cyrus-subcats-list">
                  {suggestedSubCats.map((sc) => (
                    <option key={sc} value={sc} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* โซนราคาทุน / ราคาขาย / ส่วนลด / ราคาแพ็ก / ค่าการตลาด */}
            <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2.5">
              <div className="flex items-center gap-1.5 font-extrabold text-emerald-900">
                <Calculator size={14} /> ราคา แพ็ก/เซ็ต ส่วนลด และค่าการตลาด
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
                  <label className="block font-bold text-slate-700 mb-1">ราคาขายเดี่ยว (บาท) *</label>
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

              {/* ราคาเป็นแพ็ก/เซ็ต + ส่วนลดรายชิ้น */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">จำนวนต่อแพ็ก / เซ็ต</label>
                  <input
                    type="number"
                    min="1"
                    value={prodForm.pack_size}
                    onChange={(e) => setProdForm({ ...prodForm, pack_size: e.target.value })}
                    placeholder="1"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ราคาขายยกแพ็ก (บาท)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={prodForm.pack_price}
                    onChange={(e) => setProdForm({ ...prodForm, pack_price: e.target.value })}
                    placeholder="ไม่บังคับ"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">ส่วนลดสินค้า (บาท หรือ %)</label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={prodForm.discount_value}
                    onChange={(e) => setProdForm({ ...prodForm, discount_value: e.target.value })}
                    placeholder="0"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                  <div className="flex rounded-xl border border-slate-300 overflow-hidden bg-white shrink-0">
                    <button
                      type="button"
                      onClick={() => setProdForm({ ...prodForm, discount_type: "BAHT" })}
                      className={`px-3 py-1.5 text-xs font-bold ${
                        prodForm.discount_type === "BAHT" ? "bg-rose-500 text-white" : "text-slate-600"
                      }`}
                    >
                      บาท
                    </button>
                    <button
                      type="button"
                      onClick={() => setProdForm({ ...prodForm, discount_type: "PERCENT" })}
                      className={`px-3 py-1.5 text-xs font-bold ${
                        prodForm.discount_type === "PERCENT" ? "bg-rose-500 text-white" : "text-slate-600"
                      }`}
                    >
                      %
                    </button>
                  </div>
                </div>
              </div>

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

            {/* โซนคลังสต็อก ลิมิตแจ้งเตือน คะแนนสะสม เกรดสินค้า */}
            <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-200 space-y-2">
              <div className="font-extrabold text-blue-900 flex items-center gap-1.5">
                <Award size={14} /> สต็อก แจ้งเตือนลิมิต แต้มสะสม และคุณภาพ
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">จำนวนสต็อก</label>
                  <input
                    type="number"
                    min="0"
                    value={prodForm.stock_qty}
                    onChange={(e) => setProdForm({ ...prodForm, stock_qty: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ลิมิตเตือนสั่งเพิ่ม</label>
                  <input
                    type="number"
                    min="0"
                    value={prodForm.min_stock_alert}
                    onChange={(e) => setProdForm({ ...prodForm, min_stock_alert: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">คะแนนสะสม</label>
                  <input
                    type="number"
                    min="0"
                    value={prodForm.reward_points}
                    onChange={(e) => setProdForm({ ...prodForm, reward_points: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">หน่วยเรียก</label>
                  <input
                    type="text"
                    value={prodForm.unit_name}
                    onChange={(e) => setProdForm({ ...prodForm, unit_name: e.target.value })}
                    placeholder="ชิ้น / แก้ว / จาน / กก."
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">เกรดสินค้า</label>
                  <input
                    type="text"
                    value={prodForm.quality_grade}
                    onChange={(e) => setProdForm({ ...prodForm, quality_grade: e.target.value })}
                    placeholder="เช่น เกรดพรีเมียม / ออร์แกนิก"
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                  />
                </div>
              </div>
            </div>

            {/* สตอรี่สินค้า (ให้ไซรัสเล่าจุดขายให้ลูกค้าฟัง) */}
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                สตอรี่ / เรื่องเล่าสินค้า (ให้ไซรัสใช้แนะนำลูกค้า)
              </label>
              <textarea
                rows={2}
                value={prodForm.product_story}
                onChange={(e) => setProdForm({ ...prodForm, product_story: e.target.value })}
                placeholder="เช่น ใช้เมล็ดกาแฟคั่วสดจากดอยช้าง หอมเข้มไม่ติดเปรี้ยว..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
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
                  <label className="block font-bold text-slate-700 mb-1">ยอดซื้อขั้นต่ำ (บาท)</label>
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
