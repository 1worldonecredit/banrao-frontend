import React, { useEffect, useRef, useState } from "react";
import {
  QrCode,
  Camera,
  CheckSquare,
  UserCheck,
  AlertTriangle,
  Star,
  Clock,
  X,
  Search,
} from "lucide-react";
import CompactNumPad from "./CompactNumPad";

const API_BASE = `${import.meta.env.VITE_API_URL || "https://api.banrao.life"}/api`;

async function compressImageFile(file, maxWidth = 900, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function MerchantDriverScanModal({
  isOpen,
  onClose,
  shopId,
  merchantAccountId,
  onHandoverSuccess,
}) {
  const [pinInput, setPinInput] = useState("");
  const [scanResult, setScanResult] = useState(null);
  const [driverMatched, setDriverMatched] = useState(false);
  const [faceMismatchFlag, setFaceMismatchFlag] = useState(false);
  const [checkedItemIds, setCheckedItemIds] = useState({});
  const [loading, setLoading] = useState(false);
  const [cameraScanning, setCameraScanning] = useState(false);
  const videoRef = useRef(null);
  const handoverPhotoRef = useRef(null);

  // เปิดกล้องสแกน QR อัตโนมัติ (รองรับมือถือและเว็บแคม)
  useEffect(() => {
    if (!isOpen || scanResult) {
      setCameraScanning(false);
      return;
    }
    let stream = null;
    let iv = null;

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) return;
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraScanning(true);
        }
        if ("BarcodeDetector" in window) {
          const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
          iv = setInterval(async () => {
            if (!videoRef.current || videoRef.current.readyState < 2) return;
            try {
              const codes = await detector.detect(videoRef.current);
              if (codes.length > 0 && codes[0].rawValue) {
                clearInterval(iv);
                handleLookupDriver(codes[0].rawValue, null);
              }
            } catch {
              // ignore frame errors
            }
          }, 600);
        }
      } catch {
        setCameraScanning(false);
      }
    })();

    return () => {
      if (iv) clearInterval(iv);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [isOpen, scanResult]);

  if (!isOpen) return null;

  const handleLookupDriver = async (qrData, verifyCode) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/delivery/merchant/scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qr_data: qrData || undefined,
          verify_code: verifyCode || undefined,
          shop_id: shopId,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      setScanResult(data);
      setDriverMatched(false);
      setFaceMismatchFlag(false);
      const initChecks = {};
      (data.items || []).forEach((it) => {
        initChecks[it.order_item_id] = false;
      });
      setCheckedItemIds(initChecks);
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleItemCheck = (itemId) => {
    setCheckedItemIds((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  };

  const allItemsChecked =
    (scanResult?.items || []).length > 0 &&
    scanResult.items.every((it) => checkedItemIds[it.order_item_id]);

  const handleHandoverPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !scanResult?.job) return;
    setLoading(true);
    try {
      const photoUrl = await compressImageFile(file);
      const checkedList = (scanResult.items || []).map((it) => ({
        order_item_id: it.order_item_id,
        item_name: it.item_name,
        quantity: it.quantity,
        checked: Boolean(checkedItemIds[it.order_item_id]),
      }));

      const res = await fetch(`${API_BASE}/delivery/merchant/handover`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: scanResult.job.job_id,
          merchant_account_id: merchantAccountId,
          driver_verified: driverMatched && !faceMismatchFlag,
          checked_items: checkedList,
          handover_photo_url: photoUrl,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      alert("บันทึกภาพและส่งมอบออเดอร์ให้ไรเดอร์เรียบร้อยแล้ว!");
      onHandoverSuccess?.(data.job);
      setScanResult(null);
      setPinInput("");
      onClose?.();
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  };

  const job = scanResult?.job;
  const order = scanResult?.order;
  const avgStar =
    job?.shipper_rating_count > 0
      ? (Number(job.shipper_rating_sum) / Number(job.shipper_rating_count)).toFixed(1)
      : "5.0";

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-2.5 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-[305px] w-full p-3.5 shadow-2xl relative my-auto">
        <button
          type="button"
          onClick={() => {
            setScanResult(null);
            onClose?.();
          }}
          className="absolute top-2.5 right-2.5 p-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700"
        >
          <X size={15} />
        </button>

        {!scanResult ? (
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-emerald-700 font-black text-xs pr-6">
              <QrCode size={16} />
              <span>สแกน QR / กดรหัส PIN ไรเดอร์</span>
            </div>

            {/* กรอบกล้องขนาดกะทัดรัด */}
            <div className="rounded-xl overflow-hidden bg-slate-900 h-28 relative flex items-center justify-center">
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              {!cameraScanning && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 text-[11px] px-3 text-center">
                  <QrCode size={22} className="mb-1 text-emerald-400" />
                  <span>กดรหัส PIN 6 หลักจากหน้าจอไรเดอร์ด้านล่าง</span>
                </div>
              )}
            </div>

            {/* แป้นพิมพ์เฉพาะตัวเลข ไม่เด้งคีย์บอร์ดมือถือ */}
            <CompactNumPad
              value={pinInput}
              onChange={(val) => setPinInput(val)}
              maxLength={6}
              mask={false}
              disabled={loading}
            />

            <button
              type="button"
              disabled={loading || pinInput.length < 4}
              onClick={() => handleLookupDriver(null, pinInput)}
              className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-xs flex items-center justify-center gap-1.5"
            >
              <Search size={14} /> {loading ? "กำลังตรวจสอบ..." : "ตรวจสอบรหัสไรเดอร์"}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between pr-6">
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">
                ออเดอร์ #{order.order_no}
              </span>
              <span className="text-[11px] font-bold text-slate-500">#{job.job_no}</span>
            </div>

            {/* ข้อมูลและรูปถ่ายใบหน้าคนขับในระบบ */}
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2.5">
              <img
                src={
                  job.driver_face_photo ||
                  "https://ui-avatars.com/api/?name=" + encodeURIComponent(job.shipper_name || "Rider")
                }
                alt="Driver Face"
                className="w-12 h-12 rounded-xl object-cover border-2 border-emerald-500 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-black text-slate-900 truncate">
                  {job.shipper_name || "ผู้ส่งสินค้าบ้านเรา"}
                </div>
                <div className="text-[11px] text-slate-600 font-bold truncate">
                  {job.shipper_phone || "-"} • {job.vehicle_plate || "-"}
                </div>
                <div className="flex items-center gap-2 mt-0.5 text-[10px] font-extrabold">
                  <span className="inline-flex items-center gap-0.5 text-amber-600">
                    <Star size={11} className="fill-amber-400 text-amber-400" /> {avgStar}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-emerald-700">
                    <Clock size={11} /> ตรงเวลา {job.shipper_on_time_count || 0}/{job.shipper_total_deliveries || 0}
                  </span>
                </div>
              </div>
            </div>

            {/* พฤติกรรมลูกค้าที่สั่งออเดอร์นี้ */}
            <div className="px-2.5 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-[10px] text-blue-900 font-bold leading-snug">
              ลูกค้า: สั่ง {order.buyer_total_orders || 0} ครั้ง • ฝากวาง {order.buyer_leave_at_drop_count || 0} • รอครบ 5 น. {order.buyer_auto_accept_count || 0}
            </div>

            {/* Checkbox ยืนยันใบหน้าคนขับ */}
            <div className="space-y-1">
              <label className="flex items-center gap-2 p-2 rounded-xl border border-emerald-300 bg-emerald-50/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={driverMatched}
                  onChange={(e) => {
                    setDriverMatched(e.target.checked);
                    if (e.target.checked) setFaceMismatchFlag(false);
                  }}
                  className="w-3.5 h-3.5 accent-emerald-600 shrink-0"
                />
                <UserCheck size={14} className="text-emerald-700 shrink-0" />
                <span className="text-[11px] font-black text-emerald-950 leading-tight">
                  ยืนยันใบหน้าคนขับตรงกับรูปในระบบ
                </span>
              </label>

              <label className="flex items-center gap-2 p-2 rounded-xl border border-rose-200 bg-rose-50/60 cursor-pointer">
                <input
                  type="checkbox"
                  checked={faceMismatchFlag}
                  onChange={(e) => {
                    setFaceMismatchFlag(e.target.checked);
                    if (e.target.checked) setDriverMatched(false);
                  }}
                  className="w-3.5 h-3.5 accent-rose-600 shrink-0"
                />
                <AlertTriangle size={14} className="text-rose-600 shrink-0" />
                <span className="text-[10px] font-bold text-rose-800 leading-tight">
                  ใบหน้าไม่ตรงกับระบบ (ห้ามส่งมอบหากผิดคน)
                </span>
              </label>
            </div>

            {/* Checkbox เช็กรายการสินค้าทีละชิ้น */}
            <div>
              <div className="text-[11px] font-black text-slate-800 mb-1 flex items-center gap-1">
                <CheckSquare size={13} className="text-emerald-600" />
                <span>ติ๊กเช็กรายการสินค้าให้ครบ:</span>
              </div>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {(scanResult.items || []).map((it) => (
                  <label
                    key={it.order_item_id}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border cursor-pointer transition ${
                      checkedItemIds[it.order_item_id]
                        ? "bg-emerald-50 border-emerald-500"
                        : "bg-white border-slate-200"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedItemIds[it.order_item_id])}
                        onChange={() => toggleItemCheck(it.order_item_id)}
                        className="w-3.5 h-3.5 accent-emerald-600 shrink-0"
                      />
                      <span className="text-[11px] font-bold text-slate-900 truncate">
                        {it.item_name}
                      </span>
                    </div>
                    <span className="text-[11px] font-black text-emerald-700 shrink-0 ml-1">
                      x{it.quantity}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* ปุ่มส่ง Order -> เปิดกล้องถ่ายรูปบันทึกส่งออเดอร์สำเร็จ */}
            <input
              ref={handoverPhotoRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleHandoverPhoto}
              className="hidden"
            />
            <button
              type="button"
              disabled={loading || !driverMatched || !allItemsChecked || faceMismatchFlag}
              onClick={() => handoverPhotoRef.current?.click()}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:text-slate-500 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow"
            >
              <Camera size={15} />
              {loading ? "กำลังบันทึกภาพ..." : "ส่งออเดอร์ • ถ่ายรูปส่งมอบ"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}