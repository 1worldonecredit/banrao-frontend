import React, { useEffect, useState, useRef } from "react";
import {
  Store,
  X,
  MapPin,
  CheckCircle2,
  Loader2,
  ImagePlus,
  Clock,
  UserCheck,
} from "lucide-react";
import { uploadToR2, compressImageToBlob } from "../../utils/uploadToR2";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";
const GMAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";

const DAYS_OF_WEEK = [
  { id: "mon", label: "จ." },
  { id: "tue", label: "อ." },
  { id: "wed", label: "พ." },
  { id: "thu", label: "พฤ." },
  { id: "fri", label: "ศ." },
  { id: "sat", label: "ส." },
  { id: "sun", label: "อา." },
];

const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const h = String(Math.floor(i / 2)).padStart(2, "0");
  const m = i % 2 === 0 ? "00" : "30";
  return `${h}:${m}`;
});

// คอมโพเนนต์แผนที่ดาวเทียมแบบลากหมุดและคลิกปักหมุดได้
function DraggablePinMap({ lat, lng, onChange }) {
  const mapDivRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const [mapReady, setMapReady] = useState(Boolean(window.google?.maps));

  // โหลด Google Maps JS API อัตโนมัติถ้ายังไม่ได้โหลด
  useEffect(() => {
    if (window.google?.maps) {
      setMapReady(true);
      return;
    }
    if (!GMAPS_KEY) return;
    const scriptId = "banrao-gmaps-script";
    if (!document.getElementById(scriptId)) {
      const s = document.createElement("script");
      s.id = scriptId;
      s.src = `https://maps.googleapis.com/maps/api/js?key=${GMAPS_KEY}&language=th`;
      s.async = true;
      s.onload = () => setMapReady(true);
      document.head.appendChild(s);
    } else {
      const timer = setInterval(() => {
        if (window.google?.maps) {
          setMapReady(true);
          clearInterval(timer);
        }
      }, 300);
      return () => clearInterval(timer);
    }
  }, []);

  // สร้างแผนที่และหมุดที่ลากได้
  useEffect(() => {
    if (!mapReady || !mapDivRef.current) return;
    const numLat = Number(lat) || 16.263706;
    const numLng = Number(lng) || 101.097023;
    const pos = { lat: numLat, lng: numLng };

    if (!mapRef.current) {
      const map = new window.google.maps.Map(mapDivRef.current, {
        center: pos,
        zoom: 18,
        mapTypeId: "hybrid",
        streetViewControl: false,
        fullscreenControl: true,
      });

      const marker = new window.google.maps.Marker({
        position: pos,
        map,
        draggable: true,
        title: "ลากหมุดไปยังตำแหน่งร้านค้า",
      });

      // ลากหมุดแล้วอัปเดตพิกัด
      marker.addListener("dragend", (e) => {
        onChange(e.latLng.lat().toFixed(6), e.latLng.lng().toFixed(6));
      });

      // คลิกบนแผนที่เพื่อย้ายหมุดมาจุดนั้นทันที
      map.addListener("click", (e) => {
        marker.setPosition(e.latLng);
        onChange(e.latLng.lat().toFixed(6), e.latLng.lng().toFixed(6));
      });

      mapRef.current = map;
      markerRef.current = marker;
    } else {
      markerRef.current?.setPosition(pos);
      mapRef.current?.panTo(pos);
    }
  }, [mapReady, lat, lng]);

  // ถ้าไม่มี API Key ให้ fallback เป็น iframe (ยังพิมพ์/วางพิกัดด้านบนได้)
  if (!mapReady) {
    return (
      <iframe
        title="Shop Pin Preview"
        src={`https://maps.google.com/maps?q=${lat},${lng}&t=h&z=18&output=embed`}
        className="w-full h-44 border-0"
        loading="lazy"
      />
    );
  }

  return <div ref={mapDivRef} className="w-full h-52" />;
}

export default function ShopApplyModal({
  isOpen,
  onClose,
  accountId,
  onSuccess,
}) {
  const [shopTypes, setShopTypes] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loadingInit, setLoadingInit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");

  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState("");

  const [galleryFiles, setGalleryFiles] = useState([]);
  const [galleryPreviews, setGalleryPreviews] = useState([]);

  const [openTime, setOpenTime] = useState("08:00");
  const [closeTime, setCloseTime] = useState("18:00");
  const [daysOff, setDaysOff] = useState([]);

  const [form, setForm] = useState({
    shop_name: "",
    shop_type_id: "",
    phone: "",
    use_registered_address: true,
    new_address: "",
    lat: "",
    lng: "",
    description: "",
    vat_registered: false,
    tax_id: "",
    branch_name: "สำนักงานใหญ่",
  });

  useEffect(() => {
    if (!isOpen || !accountId) return;
    setError("");
    setLoadingInit(true);
    Promise.all([
      fetch(`${API_BASE}/api/shop-types`).then((r) => r.json()),
      fetch(
        `${API_BASE}/api/shops/applicant-profile?account_id=${encodeURIComponent(accountId)}`,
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

  const registeredAddress =
    profile?.full_address ||
    (profile?.house_no
      ? `บ้านเลขที่ ${profile.house_no}`
      : "ยังไม่มีข้อมูลที่อยู่ในระบบ");

  const toggleDayOff = (id) => {
    setDaysOff((prev) =>
      prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id],
    );
  };

  // รองรับการวางพิกัดแบบ "16.263706, 101.097023" ในช่อง Lat แล้วแยกให้อัตโนมัติ
  const handleLatInput = (val) => {
    if (val.includes(",")) {
      const [a, b] = val.split(",").map((s) => s.trim());
      setForm((prev) => ({ ...prev, lat: a || "", lng: b || prev.lng }));
    } else {
      setForm((prev) => ({ ...prev, lat: val.trim() }));
    }
  };

  const handleGetLocation = () => {
    if (!navigator.geolocation)
      return setError("เบราว์เซอร์นี้ไม่รองรับการดึงพิกัด GPS");
    setLocating(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        setForm((prev) => ({ ...prev, lat, lng }));

        try {
          const geoRes = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=th`,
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

            setForm((prev) => ({
              ...prev,
              lat,
              lng,
              new_address: resolvedAddr,
            }));
          }
        } catch {
        } finally {
          setLocating(false);
        }
      },
      () => {
        setError(
          "ไม่สามารถดึงพิกัดได้ สามารถพิมพ์พิกัดหรือลากหมุดบนแผนที่เองได้ครับ",
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!accountId)
      return setError("ไม่พบข้อมูลบัญชีผู้ใช้ กรุณาเข้าสู่ระบบใหม่");
    if (!form.shop_name.trim()) return setError("กรุณากรอกชื่อร้านค้า");
    if (!form.shop_type_id) return setError("กรุณาเลือกประเภทร้านค้า");
    if (!form.lat || !form.lng)
      return setError("กรุณาระบุหรือปักหมุดพิกัด GPS ณ ที่ตั้งร้านค้าก่อนส่งคำขอ");
    if (!form.use_registered_address && !form.new_address.trim()) {
      return setError("กรุณากรอกที่อยู่ร้านค้าใหม่");
    }

    setSubmitting(true);
    try {
      let coverImageUrl = null;
      if (coverFile) {
        const compressedCover = await compressImageToBlob(coverFile, {
          maxSide: 1200,
          quality: 0.8,
        });
        coverImageUrl = await uploadToR2(
          compressedCover,
          "shops/covers",
          "shop-cover",
        );
      }

      const galleryUrls = [];
      for (const gf of galleryFiles) {
        const compressedGallery = await compressImageToBlob(gf, {
          maxSide: 1200,
          quality: 0.78,
        });
        const gUrl = await uploadToR2(
          compressedGallery,
          "shops/gallery",
          "shop-gallery",
        );
        if (gUrl) galleryUrls.push(gUrl);
      }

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
          vat_registered: form.vat_registered,
          tax_id: form.tax_id.trim(),
          branch_name: form.branch_name.trim() || "สำนักงานใหญ่",
          has_dine_in: form.has_dine_in,
          has_delivery: form.has_delivery,
          gallery_urls: galleryUrls,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success)
        throw new Error(data.message || "ส่งคำขอเปิดร้านไม่สำเร็จ");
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
        <div className="flex items-center justify-between px-4 py-3 bg-emerald-700 text-white">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Store size={18} />
            <span>ยื่นคำขอเปิดร้านค้า Banrao</span>
          </div>
          <button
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
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium">
              {error}
            </div>
          )}

          {/* ข้อมูลเจ้าของร้านจากระบบ */}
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

          {/* รูปปกร้าน */}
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

          {/* ที่ตั้งร้านค้า */}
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
                className={`flex-1 py-1.5 rounded-lg font-bold border ${form.use_registered_address ? "bg-emerald-600 text-white border-emerald-600" : "bg-white text-slate-600 border-slate-300"}`}
              >
                ใช้ที่อยู่เดิมในระบบ
              </button>
              <button
                type="button"
                onClick={() =>
                  setForm({ ...form, use_registered_address: false })
                }
                className={`flex-1 py-1.5 rounded-lg font-bold border ${!form.use_registered_address ? "bg-emerald-600 text-white border-emerald-600" : "bg-white text-slate-600 border-slate-300"}`}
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

          {/* พิกัด GPS ณ ที่ตั้งร้านจริง (พิมพ์/วาง/ลากหมุด/คลิกย้ายได้) */}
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
                placeholder="ละติจูด (หรือวาง Lat, Lng)"
                value={form.lat}
                onChange={(e) => handleLatInput(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-[11px] text-slate-800 focus:outline-none focus:border-emerald-500"
              />
              <input
                type="text"
                placeholder="ลองจิจูด (Lng)"
                value={form.lng}
                onChange={(e) =>
                  setForm({ ...form, lng: e.target.value.trim() })
                }
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-[11px] text-slate-800 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="text-[10px] text-amber-800">
              💡 แตะบนแผนที่หรือลากหมุดสีแดงเพื่อย้ายจุดได้ หรือก๊อปปี้พิกัดจาก Google Maps มาวางในช่องละติจูดได้เลย
            </div>

            {form.lat && form.lng ? (
              <div className="rounded-lg overflow-hidden border border-amber-300 bg-white">
                <DraggablePinMap
                  lat={form.lat}
                  lng={form.lng}
                  onChange={(newLat, newLng) =>
                    setForm((prev) => ({ ...prev, lat: newLat, lng: newLng }))
                  }
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    lat: "16.263706",
                    lng: "101.097023",
                  }))
                }
                className="w-full py-2 rounded-lg border border-dashed border-amber-400 bg-white text-amber-800 font-bold text-[11px] hover:bg-amber-100/50"
              >
                เปิดแผนที่เพื่อเลื่อนปักหมุดเอง
              </button>
            )}
          </div>

          {/* เวลาเปิด-ปิด และวันหยุด */}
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
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${daysOff.includes(d.id) ? "bg-rose-100 text-rose-700 border-rose-300" : "bg-white text-slate-600 border-slate-300"}`}
                >
                  หยุด {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* ข้อมูลใบกำกับภาษี */}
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