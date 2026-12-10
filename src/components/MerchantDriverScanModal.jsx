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
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl relative my-auto">
        <button
          type="button"
          onClick={() => {
            setScanResult(null);
            onClose?.();
          }}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700"
        >
          <X size={18} />
        </button>

        {!scanResult ? (
          <>
            <div className="flex items-center gap-2 text-emerald-700 font-black text-base mb-1">
              <QrCode size={20} />
              <span>สแกน QR ไรเดอร์มารับสินค้า</span>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              ส่องกล้องที่ QR Code ของไรเดอร์ หรือกรอกรหัส PIN 6 หลักเพื่อตรวจสอบตัวตนคนขับ
            </p>

            <div className="rounded-2xl overflow-hidden bg-slate-900 aspect-video mb-3 relative flex items-center justify-center">
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              {!cameraScanning && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 text-xs p-4 text-center">
                  <QrCode size={32} className="mb-1 text-emerald-400" />
                  <span>กรอกรหัส PIN 6 หลักจากหน้าจอไรเดอร์ด้านล่างได้เลย</span>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ""))}
                placeholder="กรอกรหัส PIN 6 หลัก เช่น 482910"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-black tracking-widest text-center"
              />
              <button
                type="button"
                disabled={loading || pinInput.length < 4}
                onClick={() => handleLookupDriver(null, pinInput)}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-xs flex items-center gap-1.5"
              >
                <Search size={15} /> {loading ? "กำลังค้นหา..." : "ตรวจสอบ"}
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black">
                ออเดอร์ #{order.order_no}
              </span>
              <span className="text-xs font-bold text-slate-500">งาน #{job.job_no}</span>
            </div>

            {/* ข้อมูลและรูปถ่ายใบหน้าคนขับในระบบ */}
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3">
              <img
                src={
                  job.driver_face_photo ||
                  "https://ui-avatars.com/api/?name=" + encodeURIComponent(job.shipper_name || "Rider")
                }
                alt="Driver Face"
                className="w-16 h-16 rounded-2xl object-cover border-2 border-emerald-500 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-black text-slate-900 truncate">
                  {job.shipper_name || "ผู้ส่งสินค้าบ้านเรา"}
                </div>
                <div className="text-xs text-slate-600 font-bold">
                  โทร: {job.shipper_phone || "-"} • ทะเบียน: {job.vehicle_plate || "-"}
                </div>
                <div className="flex items-center gap-2 mt-1 text-[11px] font-extrabold">
                  <span className="inline-flex items-center gap-0.5 text-amber-600">
                    <Star size={12} className="fill-amber-400 text-amber-400" /> {avgStar}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-emerald-700">
                    <Clock size={12} /> ตรงเวลา {job.shipper_on_time_count || 0}/{job.shipper_total_deliveries || 0} ครั้ง
                  </span>
                </div>
              </div>
            </div>

            {/* พฤติกรรมลูกค้าที่สั่งออเดอร์นี้ */}
            <div className="px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-blue-900 font-bold">
              ประวัติลูกค้า: สั่งแล้ว {order.buyer_total_orders || 0} ครั้ง • ให้ฝากวาง {order.buyer_leave_at_drop_count || 0} ครั้ง • ไม่กดรับเอง (รอครบ 5 น.) {order.buyer_auto_accept_count || 0} ครั้ง
            </div>

            {/* Checkbox ยืนยันใบหน้าคนขับ */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-emerald-300 bg-emerald-50/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={driverMatched}
                  onChange={(e) => {
                    setDriverMatched(e.target.checked);
                    if (e.target.checked) setFaceMismatchFlag(false);
                  }}
                  className="w-4 h-4 accent-emerald-600"
                />
                <UserCheck size={16} className="text-emerald-700 shrink-0" />
                <span className="text-xs font-black text-emerald-950">
                  ยืนยันใบหน้าคนมารับสินค้าตรงกับรูปในระบบ
                </span>
              </label>

              <label className="flex items-center gap-2.5 p-2 rounded-xl border border-rose-200 bg-rose-50/60 cursor-pointer">
                <input
                  type="checkbox"
                  checked={faceMismatchFlag}
                  onChange={(e) => {
                    setFaceMismatchFlag(e.target.checked);
                    if (e.target.checked) setDriverMatched(false);
                  }}
                  className="w-4 h-4 accent-rose-600"
                />
                <AlertTriangle size={15} className="text-rose-600 shrink-0" />
                <span className="text-[11px] font-bold text-rose-800">
                  ใบหน้าไม่ตรงกับระบบ (ให้ตรวจเช็กรายการสินค้าและห้ามส่งมอบหากผิดคน)
                </span>
              </label>
            </div>

            {/* Checkbox เช็กรายการสินค้าทีละชิ้นป้องกันหยิบผิด Order */}
            <div>
              <div className="text-xs font-black text-slate-800 mb-1.5 flex items-center gap-1.5">
                <CheckSquare size={14} className="text-emerald-600" />
                <span>ติ๊กตรวจสอบรายการสินค้าให้ครบก่อนส่งมอบ:</span>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {(scanResult.items || []).map((it) => (
                  <label
                    key={it.order_item_id}
                    className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition ${
                      checkedItemIds[it.order_item_id]
                        ? "bg-emerald-50 border-emerald-500"
                        : "bg-white border-slate-200"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={Boolean(checkedItemIds[it.order_item_id])}
                        onChange={() => toggleItemCheck(it.order_item_id)}
                        className="w-4 h-4 accent-emerald-600"
                      />
                      <span className="text-xs font-black text-slate-900">{it.item_name}</span>
                    </div>
                    <span className="text-xs font-black text-emerald-700">x{it.quantity}</span>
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
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:text-slate-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg"
            >
              <Camera size={17} />
              {loading
                ? "กำลังบันทึกภาพส่งมอบ..."
                : "ส่งออเดอร์ • ถ่ายรูปส่งมอบให้ไรเดอร์"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}