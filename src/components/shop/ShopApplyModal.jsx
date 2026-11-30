import React, { useEffect, useState } from "react";
import {
  Store,
  X,
  MapPin,
  CheckCircle2,
  Loader2,
  ImagePlus,
  Clock,
  UserCheck,
  Utensils,
  Bike,
  Trash2,
} from "lucide-react";
import { uploadToR2, compressImageToBlob } from "../../utils/uploadToR2";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

// รายการวันหยุดประจำสัปดาห์
const DAYS_OF_WEEK = [
  { id: "mon", label: "จ." },
  { id: "tue", label: "อ." },
  { id: "wed", label: "พ." },
  { id: "thu", label: "พฤ." },
  { id: "fri", label: "ศ." },
  { id: "sat", label: "ส." },
  { id: "sun", label: "อา." },
];

// สร้างตัวเลือกเวลาแบบไทย 24 ชั่วโมง (ห่างทีละ 30 นาที: 00:00 - 23:30)
const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const h = String(Math.floor(i / 2)).padStart(2, "0");
  const m = i % 2 === 0 ? "00" : "30";
  return `${h}:${m}`;
});

export default function ShopApplyModal({
  isOpen,
  onClose,
  accountId,
  onSuccess,
}) {
  // ข้อมูลตั้งต้นจากระบบ
  const [shopTypes, setShopTypes] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loadingInit, setLoadingInit] = useState(false);

  // สถานะการทำงานของฟอร์ม
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");

  // รูปปกร้านค้า (1 รูปหลัก)
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState("");

  // รูปบรรยากาศ/หน้าร้านเพิ่มเติม (สูงสุด 6 รูป)
  const [galleryFiles, setGalleryFiles] = useState([]);
  const [galleryPreviews, setGalleryPreviews] = useState([]);

  // เวลาทำการและวันหยุด
  const [openTime, setOpenTime] = useState("08:00");
  const [closeTime, setCloseTime] = useState("18:00");
  const [daysOff, setDaysOff] = useState([]);

  // ข้อมูลฟอร์มหลัก (ครบทุกฟิลด์รวม has_dine_in และ has_delivery)
  const [form, setForm] = useState({
    shop_name: "",
    shop_type_id: "",
    phone: "",
    use_registered_address: true,
    new_address: "",
    lat: "",
    lng: "",
    description: "",
    has_dine_in: false,
    has_delivery: false,
    vat_registered: false,
    tax_id: "",
    branch_name: "สำนักงานใหญ่",
  });

  // โหลดประเภทร้านค้าและโปรไฟล์เจ้าของร้านเมื่อเปิด Modal
  useEffect(() => {
    if (!isOpen || !accountId) return;
    setError("");
    setLoadingInit(true);
    Promise.all([
      fetch(`${API_BASE}/api/shop-types`).then((r) => r.json()),
      fetch(
        `${API_BASE}/api/shops/applicant-profile?account_id=${encodeURIComponent(accountId)}`
      ).then((r) => r.json()),
    ])
      .then(([typesData, profData]) => {
        if (typesData.success && Array.isArray(typesData.items)) {
          setShopTypes(typesData.items);
          if (typesData.items.length > 0 && !form.shop_type_id) {
            setForm((prev) => ({
              ...prev,
              shop_type_id: String(typesData.items[0].shop_type_id),
            }));
          }
        }
        if (profData.success && profData.profile) {
          setProfile(profData.profile);
          setForm((prev) => ({
            ...prev,
            phone: prev.phone || profData.profile.phone || "",
          }));
        }
      })
      .catch(() => setError("โหลดข้อมูลเริ่มต้นไม่สำเร็จ"))
      .finally(() => setLoadingInit(false));
  }, [isOpen, accountId]);

  if (!isOpen) return null;

  // ที่อยู่เต็มจากทะเบียนราษฎรในระบบ (อ่านอย่างเดียว ห้ามแก้)
  const registeredAddress =
    profile?.full_address ||
    (profile?.house_no
      ? `บ้านเลขที่ ${profile.house_no}`
      : "ยังไม่มีข้อมูลที่อยู่ในระบบ");

  // สลับเลือก/ยกเลิกวันหยุดประจำสัปดาห์
  const toggleDayOff = (id) => {
    setDaysOff((prev) =>
      prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id]
    );
  };

  // เพิ่มรูปแกลเลอรีเพิ่มเติม (รวมสูงสุด 6 รูป)
  const handleAddGalleryFiles = (e) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;
    const mergedFiles = [...galleryFiles, ...selected].slice(0, 6);
    setGalleryFiles(mergedFiles);
    setGalleryPreviews(mergedFiles.map((f) => URL.createObjectURL(f)));
    e.target.value = "";
  };

  // ลบรูปแกลเลอรีทีละรูปก่อนส่งคำขอ
  const handleRemoveGalleryAt = (index) => {
    const nextFiles = galleryFiles.filter((_, idx) => idx !== index);
    const nextPreviews = galleryPreviews.filter((_, idx) => idx !== index);
    setGalleryFiles(nextFiles);
    setGalleryPreviews(nextPreviews);
  };

  // ดึงพิกัด GPS ณ ที่ตั้งร้านจริง + แปลงพิกัดเป็นที่อยู่ภาษาไทยอัตโนมัติ (Reverse Geocoding)
  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      return setError("เบราว์เซอร์นี้ไม่รองรับการดึงพิกัด GPS");
    }
    setLocating(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);

        // อัปเดตพิกัดก่อนทันที
        setForm((prev) => ({ ...prev, lat, lng }));

        // แปลงพิกัดเป็นชื่อที่อยู่ภาษาไทยอัตโนมัติ
        try {
          const geoRes = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=th`
          );
          const geoData = await geoRes.json();
          if (geoData?.display_name) {
            const a = geoData.address || {};
            const cleanParts = [
              a.house_number ? `เลขที่ ${a.house_number}` : "",
              a.road || "",
              a.village || a.hamlet || a.suburb || "",
              a.town || a.city_district || "",
              a.county || a.city || "",
              a.state || "",
              a.postcode || "",
            ].filter(Boolean);

            const resolvedAddr =
              cleanParts.length > 0
                ? cleanParts.join(" ")
                : geoData.display_name;

            // เติมลงช่อง "ที่อยู่ร้านใหม่" อัตโนมัติ (ผู้ใช้แก้ไขเพิ่มเติมได้)
            setForm((prev) => ({
              ...prev,
              lat,
              lng,
              new_address: resolvedAddr,
            }));
          }
        } catch {
          // หากแปลงที่อยู่ไม่สำเร็จ ยังคงใช้พิกัดที่ดึงมาได้ตามปกติ
        } finally {
          setLocating(false);
        }
      },
      () => {
        setError(
          "ไม่สามารถดึงพิกัดได้ กรุณาเปิดอนุญาตตำแหน่ง (Location) ณ ที่ตั้งร้านค้าของคุณ"
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // ส่งคำขอเปิดร้านค้า (บีบอัดรูป + อัปโหลดตรงเข้า Cloudflare R2 + บันทึกฐานข้อมูล)
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!accountId)
      return setError("ไม่พบข้อมูลบัญชีผู้ใช้ กรุณาเข้าสู่ระบบใหม่");
    if (!form.shop_name.trim()) return setError("กรุณากรอกชื่อร้านค้า");
    if (!form.shop_type_id) return setError("กรุณาเลือกประเภทร้านค้า");
    if (!form.lat || !form.lng) {
      return setError("กรุณากดดึงพิกัด GPS ณ ที่ตั้งร้านค้าจริงก่อนส่งคำขอ");
    }
    if (!form.use_registered_address && !form.new_address.trim()) {
      return setError("กรุณากรอกที่อยู่ร้านค้าใหม่");
    }
    if (form.vat_registered && form.tax_id.trim().length !== 13) {
      return setError("กรุณากรอกเลขประจำตัวผู้เสียภาษีให้ครบ 13 หลัก");
    }

    setSubmitting(true);
    try {
      // 1. บีบอัดและอัปโหลดรูปปกร้านขึ้น Cloudflare R2
      let coverImageUrl = null;
      if (coverFile) {
        const compressedCover = await compressImageToBlob(coverFile, {
          maxSide: 1200,
          quality: 0.8,
        });
        coverImageUrl = await uploadToR2(
          compressedCover,
          "shops/covers",
          "shop-cover"
        );
      }

      // 2. บีบอัดและอัปโหลดรูปแกลเลอรีเพิ่มเติมขึ้น Cloudflare R2
      const galleryUrls = [];
      for (const gf of galleryFiles) {
        const compressedGallery = await compressImageToBlob(gf, {
          maxSide: 1200,
          quality: 0.78,
        });
        const gUrl = await uploadToR2(
          compressedGallery,
          "shops/gallery",
          "shop-gallery"
        );
        if (gUrl) galleryUrls.push(gUrl);
      }

      // 3. ส่งข้อมูลคำขอเปิดร้านไปยัง Backend API
      const res = await fetch(`${API_BASE}/api/shops/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          owner_account_id: accountId,
          shop_type_id: Number(form.shop_type_id),
          shop_name: form.shop_name.trim(),
          phone: form.phone.trim(),
          cover_image_url: coverImageUrl,
          operating_hours: {
            open_time: openTime,
            close_time: closeTime,
            days_off: daysOff,
          },
          use_registered_address: form.use_registered_address,
          registered_address: registeredAddress,
          new_address: form.new_address.trim(),
          lat: Number(form.lat),
          lng: Number(form.lng),
          description: form.description.trim(),
          has_dine_in: Boolean(form.has_dine_in),
          has_delivery: Boolean(form.has_delivery),
          vat_registered: form.vat_registered,
          tax_id: form.tax_id.trim(),
          branch_name: form.branch_name.trim() || "สำนักงานใหญ่",
          gallery_urls: galleryUrls,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "ส่งคำขอเปิดร้านไม่สำเร็จ");
      }
      if (onSuccess) onSuccess(data.shop);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden my-auto">
        {/* ส่วนหัว Modal */}
        <div className="flex items-center justify-between px-4 py-3 bg-emerald-700 text-white">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Store size={18} />
            <span>ยื่นคำขอเปิดร้านค้า Banrao</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 hover:bg-white/10 rounded-lg"
          >
            <X size={18} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 space-y-3 max-h-[82vh] overflow-y-auto text-xs"
        >
          {/* แจ้งเตือน Error */}
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium">
              {error}
            </div>
          )}

          {/* 1. ข้อมูลเจ้าของร้านจากระบบ (อ่านอย่างเดียว ห้ามแก้) */}
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 flex items-center gap-3">
            <img
              src={
                profile?.profile_image_url ||
                "https://placehold.co/80x80?text=User"
              }
              alt="Profile"
              className="w-12 h-12 rounded-full object-cover border-2 border-emerald-500 shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1 text-emerald-800 font-bold">
                <UserCheck size={14} />
                <span className="truncate">
                  {loadingInit
                    ? "กำลังโหลดข้อมูล..."
                    : `${profile?.first_name || ""} ${profile?.last_name || ""}`.trim() ||
                      "ไม่ระบุชื่อ"}
                </span>
              </div>
              <div className="text-[11px] text-slate-600">
                โทร: {profile?.phone || "-"}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                ที่อยู่เดิม: {registeredAddress}
              </div>
            </div>
          </div>

          {/* 2. รูปปกร้านค้า (อัปโหลดตรงเข้า Cloudflare R2) */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              รูปปกร้านค้า (เก็บที่ Cloudflare R2)
            </label>
            <div
              onClick={() =>
                document.getElementById("shop-cover-input").click()
              }
              className="relative h-28 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center cursor-pointer overflow-hidden hover:border-emerald-500"
            >
              {coverPreview ? (
                <img
                  src={coverPreview}
                  alt="Cover"
                  className="w-full h-full object-cover"
                />
              ) : (
                <>
                  <ImagePlus size={24} className="text-slate-400 mb-1" />
                  <span className="text-[11px] text-slate-500">
                    แตะเพื่อเลือกรูปหน้าร้าน / โลโก้ร้าน
                  </span>
                </>
              )}
              <input
                id="shop-cover-input"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setCoverFile(f);
                    setCoverPreview(URL.createObjectURL(f));
                  }
                }}
              />
            </div>
          </div>

          {/* 3. ชื่อร้านค้า, ประเภทร้าน และคำอธิบายสั้นๆ */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              ชื่อร้านค้า *
            </label>
            <input
              type="text"
              required
              placeholder="เช่น ร้านบ้านเราการค้า, ครัวคุณแม่"
              value={form.shop_name}
              onChange={(e) => setForm({ ...form, shop_name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              ประเภทร้านค้า *
            </label>
            <select
              required
              disabled={loadingInit}
              value={form.shop_type_id}
              onChange={(e) =>
                setForm({ ...form, shop_type_id: e.target.value })
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-emerald-500"
            >
              {shopTypes.map((t) => (
                <option key={t.shop_type_id} value={t.shop_type_id}>
                  {t.name_th}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              แนะนำร้านค้า / จุดเด่น (ไม่บังคับ)
            </label>
            <input
              type="text"
              placeholder="เช่น สเต็กโฮมเมดสูตรคุณยาย วัตถุดิบสดใหม่ทุกวัน"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* 4. เลือกที่ตั้งร้าน: ใช้ที่อยู่เดิม (ล็อก) หรือ เพิ่มที่อยู่ใหม่ */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2">
            <div className="font-bold text-slate-700">
              ที่ตั้งร้านค้า (ใช้แสดงบนใบเสร็จและแผนที่)
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  setForm({ ...form, use_registered_address: true })
                }
                className={`flex-1 py-1.5 rounded-lg font-bold border ${
                  form.use_registered_address
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-white text-slate-600 border-slate-300"
                }`}
              >
                ใช้ที่อยู่เดิมในระบบ
              </button>
              <button
                type="button"
                onClick={() =>
                  setForm({ ...form, use_registered_address: false })
                }
                className={`flex-1 py-1.5 rounded-lg font-bold border ${
                  !form.use_registered_address
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-white text-slate-600 border-slate-300"
                }`}
              >
                + เพิ่มที่อยู่ร้านใหม่
              </button>
            </div>
            {form.use_registered_address ? (
              <div className="px-2.5 py-2 bg-slate-100 border border-slate-200 rounded-lg text-slate-600">
                {registeredAddress} (ล็อกตามข้อมูลทะเบียน)
              </div>
            ) : (
              <textarea
                rows={2}
                required
                placeholder="กรอกที่ตั้งร้านใหม่ (บ้านเลขที่ ถนน ตำบล อำเภอ จังหวัด)"
                value={form.new_address}
                onChange={(e) =>
                  setForm({ ...form, new_address: e.target.value })
                }
                className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
              />
            )}
          </div>

          {/* 5. บังคับพิกัด GPS ณ ที่ตั้งร้านจริง + พรีวิวแผนที่ดาวเทียมเห็นหลังคาบ้าน */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-amber-900">
                พิกัด GPS ณ ที่ตั้งร้านจริง *
              </span>
              <button
                type="button"
                onClick={handleGetLocation}
                disabled={locating}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[11px] hover:bg-emerald-700 disabled:opacity-50"
              >
                {locating ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <MapPin size={13} />
                )}
                <span>
                  {locating ? "กำลังดึงพิกัด..." : "ดึงพิกัด ณ ร้านค้า"}
                </span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                readOnly
                placeholder="ละติจูด (Lat)"
                value={form.lat}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-[11px] text-slate-600"
              />
              <input
                type="text"
                readOnly
                placeholder="ลองจิจูด (Lng)"
                value={form.lng}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-[11px] text-slate-600"
              />
            </div>

            {form.lat && form.lng && (
              <div className="rounded-lg overflow-hidden border border-amber-300 bg-white">
                <iframe
                  title="Shop Pin Preview"
                  src={`https://maps.google.com/maps?q=${form.lat},${form.lng}&t=h&z=18&output=embed`}
                  className="w-full h-36 border-0"
                  loading="lazy"
                />
              </div>
            )}
          </div>

          {/* 6. เวลาเปิด-ปิดแบบไทย 24 ชม. และวันหยุด */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2">
            <div className="flex items-center gap-1 font-bold text-slate-700">
              <Clock size={14} /> เวลาทำการและวันหยุด
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  เวลาเปิด
                </label>
                <select
                  value={openTime}
                  onChange={(e) => setOpenTime(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-medium text-slate-700"
                >
                  {TIME_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t} น.
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  เวลาปิด
                </label>
                <select
                  value={closeTime}
                  onChange={(e) => setCloseTime(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-medium text-slate-700"
                >
                  {TIME_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t} น.
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DAYS_OF_WEEK.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggleDayOff(d.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                    daysOff.includes(d.id)
                      ? "bg-rose-100 text-rose-700 border-rose-300"
                      : "bg-white text-slate-600 border-slate-300"
                  }`}
                >
                  หยุด {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* 7. บริการหน้าร้าน (ทานที่ร้าน / บริการจัดส่ง) และรูปบรรยากาศเพิ่มเติม */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2.5">
            <div className="font-bold text-slate-700">บริการหน้าร้าน</div>
            <div className="grid grid-cols-2 gap-2">
              <label
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border cursor-pointer font-bold transition ${
                  form.has_dine_in
                    ? "bg-amber-50 border-amber-400 text-amber-800"
                    : "bg-white border-slate-200 text-slate-600"
                }`}
              >
                <input
                  type="checkbox"
                  checked={form.has_dine_in}
                  onChange={(e) =>
                    setForm({ ...form, has_dine_in: e.target.checked })
                  }
                  className="rounded text-amber-600"
                />
                <Utensils size={14} className="shrink-0" />
                <span>มีที่นั่งกิน</span>
              </label>

              <label
                className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border cursor-pointer font-bold transition ${
                  form.has_delivery
                    ? "bg-sky-50 border-sky-400 text-sky-800"
                    : "bg-white border-slate-200 text-slate-600"
                }`}
              >
                <input
                  type="checkbox"
                  checked={form.has_delivery}
                  onChange={(e) =>
                    setForm({ ...form, has_delivery: e.target.checked })
                  }
                  className="rounded text-sky-600"
                />
                <Bike size={14} className="shrink-0" />
                <span>มีบริการส่ง</span>
              </label>
            </div>

            {/* อัปโหลดรูปบรรยากาศเพิ่มเติม (สูงสุด 6 รูป ขึ้น R2) */}
            <div className="pt-1 border-t border-slate-200">
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-bold text-slate-700">
                  รูปบรรยากาศ/หน้าร้านเพิ่มเติม ({galleryFiles.length}/6)
                </label>
                {galleryFiles.length < 6 && (
                  <button
                    type="button"
                    onClick={() =>
                      document.getElementById("shop-gallery-input").click()
                    }
                    className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold text-[11px] hover:bg-emerald-200"
                  >
                    + เพิ่มรูป
                  </button>
                )}
              </div>
              <input
                id="shop-gallery-input"
                type="file"
                accept="image/*"
                multiple
                onChange={handleAddGalleryFiles}
                className="hidden"
              />
              {galleryPreviews.length > 0 && (
                <div className="grid grid-cols-3 gap-1.5">
                  {galleryPreviews.map((src, idx) => (
                    <div key={idx} className="relative aspect-square">
                      <img
                        src={src}
                        alt={`Gallery ${idx + 1}`}
                        className="w-full h-full object-cover rounded-lg border border-slate-200"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveGalleryAt(idx)}
                        className="absolute top-1 right-1 p-1 rounded-full bg-black/65 text-white hover:bg-rose-600"
                        title="ลบรูปนี้"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 8. ข้อมูลใบกำกับภาษี (VAT 7%) */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2">
            <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-700">
              <input
                type="checkbox"
                checked={form.vat_registered}
                onChange={(e) =>
                  setForm({ ...form, vat_registered: e.target.checked })
                }
                className="rounded text-emerald-600"
              />
              <span>จดทะเบียนภาษีมูลค่าเพิ่ม (ออกใบกำกับภาษี VAT 7%)</span>
            </label>
            {form.vat_registered && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  maxLength={13}
                  placeholder="เลขผู้เสียภาษี 13 หลัก"
                  value={form.tax_id}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      tax_id: e.target.value.replace(/\D/g, ""),
                    })
                  }
                  className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-[11px]"
                />
                <input
                  type="text"
                  placeholder="สาขา (สำนักงานใหญ่)"
                  value={form.branch_name}
                  onChange={(e) =>
                    setForm({ ...form, branch_name: e.target.value })
                  }
                  className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-[11px]"
                />
              </div>
            )}
          </div>

          {/* ปุ่มส่งคำขอ / ยกเลิก */}
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <CheckCircle2 size={16} />
              )}
              <span>
                {submitting
                  ? "กำลังอัปโหลดและส่งคำขอ..."
                  : "ส่งคำขอเปิดร้านค้า"}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-200 text-slate-700 font-bold"
            >
              ยกเลิก
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}