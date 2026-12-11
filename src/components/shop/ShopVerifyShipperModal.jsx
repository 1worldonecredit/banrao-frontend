import React, { useState } from "react";
import {
  QrCode,
  Search,
  Camera,
  X,
  Loader2,
  ShieldCheck,
  Car,
  Star,
  RotateCcw,
} from "lucide-react";
import { compressImageToBlob, uploadToR2 } from "../../utils/uploadToR2";
import CompactNumPad from "../CompactNumPad";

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
    if (!code.trim()) return alert("กรุณากดรหัสรับงาน 6 หลักจากคนขับ");
    setSearching(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/shipper/jobs/verify-qr/${encodeURIComponent(
          code.trim()
        )}?shop_id=${encodeURIComponent(shopId || "")}`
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
    <div className="fixed inset-0 z-[160] bg-black/75 flex items-center justify-center p-2.5 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-[305px] w-full p-3.5 space-y-2.5 shadow-2xl text-xs my-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <div className="font-black text-xs text-slate-900 flex items-center gap-1.5">
            <QrCode size={15} className="text-emerald-600" /> ตรวจคนขับ & ส่งมอบสินค้า
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full bg-slate-100 text-slate-500 hover:text-slate-800"
          >
            <X size={15} />
          </button>
        </div>

        {/* ขั้นตอนที่ 1: กดรหัสรับงาน 6 หลักผ่านแป้นตัวเลขในตัว (ไม่เด้งคีย์บอร์ดมือถือ) */}
        {!job ? (
          <div className="space-y-2.5">
            <div className="text-[11px] text-slate-500 text-center">
              กดรหัสรับงาน 6 หลักจากหน้าจอไรเดอร์
            </div>

            <CompactNumPad
              value={code}
              onChange={(val) => setCode(val)}
              maxLength={6}
              mask={false}
              disabled={searching}
            />

            <button
              type="button"
              disabled={searching || code.length < 6}
              onClick={handleSearchCode}
              className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-extrabold text-xs flex items-center justify-center gap-1.5"
            >
              {searching ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
              {searching ? "กำลังตรวจสอบ..." : "ตรวจสอบรหัสรับงาน"}
            </button>
          </div>
        ) : (
          /* ขั้นตอนที่ 2: แสดงข้อมูลคนขับ + รายการสินค้าแบบกะทัดรัด */
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">
                งาน #{job.job_no}
              </span>
              <button
                type="button"
                onClick={() => {
                  setJob(null);
                  setCode("");
                }}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1"
              >
                <RotateCcw size={11} /> กรอกรหัสใหม่
              </button>
            </div>

            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2 flex items-center gap-2.5">
              <img
                src={job.shipper_avatar_url || "/profile-img.jpg"}
                alt={job.shipper_name}
                className="w-12 h-12 rounded-xl object-cover border-2 border-emerald-500 shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="font-black text-xs text-slate-900 truncate">{job.shipper_name}</div>
                <div className="text-[10px] font-bold text-emerald-700">
                  {job.shipper_code} • <Star size={10} className="inline text-amber-500" />{" "}
                  {job.rating_avg}
                </div>
                <div className="text-[10px] text-slate-700 flex items-center gap-1 truncate">
                  <Car size={11} className="shrink-0" /> {job.vehicle_brand} •{" "}
                  <strong>{job.license_plate}</strong>
                </div>
                <div className="text-[10px] text-slate-500">โทร: {job.shipper_phone || "-"}</div>
              </div>
            </div>

            {items.length > 0 && (
              <div className="bg-slate-50 rounded-xl p-2 border border-slate-200 space-y-1 max-h-28 overflow-y-auto">
                <div className="font-black text-[11px] text-slate-700">รายการสินค้าที่ต้องหยิบให้:</div>
                {items.map((it, idx) => (
                  <div key={idx} className="flex justify-between text-[11px] text-slate-700">
                    <span className="truncate pr-2">
                      • {it.item_name} x{it.quantity}
                    </span>
                    <span className="font-bold shrink-0">
                      ฿{Number(it.total_price || 0).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Checkbox ยืนยันหน้าตรงกับระบบ */}
            <label className="flex items-start gap-2 p-2 rounded-xl border border-amber-300 bg-amber-50 cursor-pointer">
              <input
                type="checkbox"
                checked={faceVerified}
                onChange={(e) => setFaceVerified(e.target.checked)}
                className="mt-0.5 w-3.5 h-3.5 accent-emerald-600 shrink-0"
              />
              <span className="text-[11px] font-bold text-amber-950 leading-tight">
                ยืนยันว่าผู้มารับสินค้าตัวจริง <strong>หน้าตรงกับรูปโปรไฟล์</strong> และทะเบียนรถตรงกับระบบ
              </span>
            </label>

            {/* ถ่ายรูปส่งมอบสินค้า */}
            <div className="border border-dashed border-slate-300 rounded-xl p-2 text-center space-y-1.5">
              {photoUrl && (
                <img
                  src={photoUrl}
                  alt="handover"
                  className="w-full h-24 object-cover rounded-lg border"
                />
              )}
              <label className="cursor-pointer inline-flex items-center justify-center gap-1.5 w-full py-1.5 rounded-lg bg-slate-900 text-white font-bold text-[11px]">
                {uploading ? <Loader2 size={13} className="animate-spin" /> : <Camera size={13} />}
                {uploading
                  ? "กำลังอัปโหลด..."
                  : photoUrl
                  ? "ถ่ายรูปส่งมอบใหม่"
                  : "ถ่ายรูปส่งมอบสินค้าให้คนขับ *"}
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
              className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-extrabold text-xs flex items-center justify-center gap-1.5"
            >
              <ShieldCheck size={15} />
              {submitting ? "กำลังบันทึก..." : "ยืนยันส่งมอบสินค้า"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}