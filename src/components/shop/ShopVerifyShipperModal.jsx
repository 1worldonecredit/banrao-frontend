import React, { useState } from "react";
import {
  QrCode,
  Search,
  CheckCircle2,
  Camera,
  X,
  Loader2,
  ShieldCheck,
  Car,
  Star,
} from "lucide-react";
import { compressImageToBlob, uploadToR2 } from "../../utils/uploadToR2";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

export default function ShopVerifyShipperModal({ shopId, onClose, onSuccess }) {
  const [code, setCode] = useState("");
  const [searching, setSearching] = useState(false);
  const [job, setJob] = useState(null);
  const [items, setItems] = useState([]);

  const [faceVerified, setFaceVerified] = useState(false);
  const [photoUrl, setPhotoUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSearchCode = async (e) => {
    e?.preventDefault();
    if (!code.trim()) return alert("กรุณากรอกรหัสรับงาน 6 หลักจากคนขับ");
    setSearching(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/shipper/jobs/verify-qr/${encodeURIComponent(code.trim())}?shop_id=${encodeURIComponent(shopId || "")}`
      );
      const d = await res.json();
      if (d.success && d.job) {
        setJob(d.job);
        setItems(d.items || []);
        setFaceVerified(false);
        setPhotoUrl("");
      } else {
        setJob(null);
        alert(d.message || "ไม่พบรหัสรับงานนี้");
      }
    } finally {
      setSearching(false);
    }
  };

  const handleUploadHandover = async (file) => {
    if (!file || !job) return;
    setUploading(true);
    try {
      const blob = await compressImageToBlob(file, { maxSide: 900, quality: 0.78 });
      const url = await uploadToR2(blob, "shipper/handover", `shop-${job.job_no}`);
      setPhotoUrl(url);
    } catch (err) {
      alert("อัปโหลดรูปไม่สำเร็จ: " + (err.message || ""));
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmHandover = async () => {
    if (!faceVerified) return alert("กรุณาติ๊กยืนยันว่าหน้าคนขับตรงกับระบบ");
    if (!photoUrl) return alert("กรุณาถ่ายรูปขณะส่งมอบสินค้าให้คนขับ");
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/shop-handover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          face_verified: true,
          shop_handover_photo_url: photoUrl,
        }),
      });
      const d = await res.json();
      if (d.success) {
        alert(d.message || "ยืนยันส่งมอบสินค้าแล้ว!");
        onSuccess?.();
        onClose();
      } else {
        alert(d.message || "บันทึกไม่สำเร็จ");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[160] bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-md w-full p-4 space-y-4 shadow-2xl text-xs my-auto">
        <div className="flex items-center justify-between border-b pb-2.5">
          <div className="font-black text-sm text-slate-900 flex items-center gap-1.5">
            <QrCode size={18} className="text-emerald-600" /> ตรวจหน้าคนขับ & ส่งมอบสินค้า
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X size={18} />
          </button>
        </div>

        {/* ช่องกรอก/สแกนรหัสรับงาน 6 หลัก */}
        <form onSubmit={handleSearchCode} className="flex gap-2">
          <input
            type="text"
            maxLength={10}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="กรอกรหัสรับงาน 6 หลักจากคนขับ..."
            className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-black tracking-widest"
          />
          <button
            type="submit"
            disabled={searching}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white font-extrabold flex items-center gap-1"
          >
            {searching ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />} ตรวจ
          </button>
        </form>

        {/* แสดงข้อมูลคนขับ + รายการสินค้า */}
        {job && (
          <div className="space-y-3">
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 flex items-center gap-3">
              <img
                src={job.shipper_avatar_url || "/profile-img.jpg"}
                alt={job.shipper_name}
                className="w-16 h-16 rounded-2xl object-cover border-2 border-emerald-500 shrink-0"
              />
              <div className="space-y-0.5">
                <div className="font-black text-sm text-slate-900">{job.shipper_name}</div>
                <div className="text-[11px] font-bold text-emerald-700">
                  รหัส: {job.shipper_code} • <Star size={11} className="inline text-amber-500" /> {job.rating_avg}
                </div>
                <div className="text-[11px] text-slate-700 flex items-center gap-1">
                  <Car size={12} /> {job.vehicle_brand} • ทะเบียน <strong>{job.license_plate}</strong>
                </div>
                <div className="text-[11px] text-slate-500">โทร: {job.shipper_phone || "-"}</div>
              </div>
            </div>

            {items.length > 0 && (
              <div className="bg-slate-50 rounded-xl p-2.5 border space-y-1">
                <div className="font-black text-slate-700">รายการสินค้าที่ต้องหยิบให้คนขับ (#{job.job_no}):</div>
                {items.map((it, idx) => (
                  <div key={idx} className="flex justify-between text-slate-700">
                    <span>• {it.item_name} x{it.quantity}</span>
                    <span className="font-bold">฿{Number(it.total_price || 0).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Checkbox ยืนยันหน้าตรงกับระบบ */}
            <label className="flex items-start gap-2.5 p-3 rounded-xl border-2 border-amber-300 bg-amber-50 cursor-pointer">
              <input
                type="checkbox"
                checked={faceVerified}
                onChange={(e) => setFaceVerified(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-emerald-600"
              />
              <span className="font-bold text-amber-950 leading-snug">
                ยืนยันว่าผู้มารับสินค้าตัวจริง <strong>หน้าตรงกับรูปโปรไฟล์</strong> และทะเบียนรถตรงกับระบบ
              </span>
            </label>

            {/* ถ่ายรูปส่งมอบสินค้า */}
            <div className="border border-dashed border-slate-300 rounded-xl p-3 text-center space-y-2">
              {photoUrl && (
                <img src={photoUrl} alt="handover" className="w-full h-36 object-cover rounded-lg border" />
              )}
              <label className="cursor-pointer inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-slate-900 text-white font-bold">
                {uploading ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
                {uploading ? "กำลังอัปโหลดรูปขึ้น R2..." : photoUrl ? "ถ่ายรูปส่งมอบใหม่" : "ถ่ายรูปตอนส่งมอบสินค้าให้คนขับ *"}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => handleUploadHandover(e.target.files?.[0])}
                />
              </label>
            </div>

            <button
              type="button"
              disabled={!faceVerified || !photoUrl || submitting}
              onClick={handleConfirmHandover}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-extrabold flex items-center justify-center gap-1.5"
            >
              <ShieldCheck size={16} />
              {submitting ? "กำลังบันทึก..." : "ยืนยันส่งมอบสินค้า (เริ่มนับถอยหลังแจ้งลูกค้า)"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}