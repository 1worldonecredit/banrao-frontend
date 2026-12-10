import React, { useEffect, useRef, useState } from "react";
import {
  QrCode,
  Camera,
  CheckCircle2,
  Clock,
  Volume2,
  MapPin,
  PackageCheck,
  AlertTriangle,
  X,
} from "lucide-react";

const API_BASE = `${import.meta.env.VITE_API_URL || "https://api.banrao.life"}/api`;

// บีบอัดรูปถ่ายจากกล้องให้ส่งไวและคมชัด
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

function speakThai(text) {
  try {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "th-TH";
    u.rate = 1.02;
    window.speechSynthesis.speak(u);
  } catch {
    // ignore speech errors
  }
}

export default function ShipperActiveDeliveryOverlay({
  activeJob,
  accountId,
  mapEstimatedMinutes = 10,
  onJobUpdated,
}) {
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrPayload, setQrPayload] = useState("");
  const [loading, setLoading] = useState(false);
  const [remainingSec, setRemainingSec] = useState(null);
  const lastSpokenMinRef = useRef(null);
  const lastPrefRef = useRef("");
  const selfieInputRef = useRef(null);
  const dropoffInputRef = useRef(null);

  // แจ้งเตือนเสียงเมื่อลูกค้าเลือก "รับด้วยตนเอง" หรือ "ฝากวางไว้ที่..."
  useEffect(() => {
    if (!activeJob?.job_id) return;
    const prefKey = `${activeJob.buyer_delivery_mode || ""}:${activeJob.buyer_drop_note || ""}`;
    if (lastPrefRef.current && lastPrefRef.current !== prefKey) {
      if (activeJob.buyer_delivery_mode === "LEAVE_AT_DROP") {
        speakThai(`ลูกค้าแจ้งให้ฝากวางสินค้าไว้ที่ ${activeJob.buyer_drop_note || "จุดนัดรับ"} ครับ`);
      } else {
        speakThai("ลูกค้าแจ้งว่าจะออกมารับสินค้าด้วยตนเองครับ");
      }
    }
    lastPrefRef.current = prefKey;
  }, [activeJob?.job_id, activeJob?.buyer_delivery_mode, activeJob?.buyer_drop_note]);

  // ส่งพิกัด GPS เรียลไทม์ระหว่างจัดส่ง (เป็นหลักฐานเส้นทาง)
  useEffect(() => {
    if (!activeJob?.job_id || !accountId) return;
    if (!["ACCEPTED", "MERCHANT_HANDED_OVER", "PICKED_UP"].includes(activeJob.status)) return;
    if (!navigator.geolocation) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        fetch(`${API_BASE}/delivery/shipper/location`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            job_id: activeJob.job_id,
            account_id: accountId,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            speed_kmh: pos.coords.speed ? Number((pos.coords.speed * 3.6).toFixed(1)) : 0,
          }),
        }).catch(() => {});
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [activeJob?.job_id, activeJob?.status, accountId]);

  // นับถอยหลัง (เวลาแผนที่ + 5 นาที) และพูดแจ้งคนขับทุก 1 นาที
  useEffect(() => {
    if (!activeJob?.delivery_deadline_at || activeJob.status !== "PICKED_UP") {
      setRemainingSec(null);
      lastSpokenMinRef.current = null;
      return;
    }

    const tick = () => {
      const diff = Math.floor((new Date(activeJob.delivery_deadline_at).getTime() - Date.now()) / 1000);
      setRemainingSec(diff);
      const minsLeft = Math.ceil(diff / 60);
      if (lastSpokenMinRef.current !== minsLeft) {
        lastSpokenMinRef.current = minsLeft;
        if (minsLeft > 0) {
          speakThai(`เหลือเวลาจัดส่งอีก ${minsLeft} นาทีครับ`);
        } else if (minsLeft === 0) {
          speakThai("ครบกำหนดเวลาจัดส่งแล้วครับ กรุณารีบส่งมอบสินค้า");
        } else {
          speakThai(`ขณะนี้เกินเวลาจัดส่งมา ${Math.abs(minsLeft)} นาทีแล้วครับ`);
        }
      }
    };

    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [activeJob?.delivery_deadline_at, activeJob?.status]);

  if (!activeJob) return null;

  const handleArrivedShop = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/delivery/shipper/arrived-shop`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job_id: activeJob.job_id, account_id: accountId }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      setQrPayload(data.qr_payload);
      setShowQrModal(true);
      onJobUpdated?.(data.job);
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSelfieUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const photoUrl = await compressImageFile(file);
      const res = await fetch(`${API_BASE}/delivery/shipper/pickup-selfie`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: activeJob.job_id,
          account_id: accountId,
          selfie_photo_url: photoUrl,
          map_estimated_minutes: mapEstimatedMinutes,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      speakThai(`รับออเดอร์เรียบร้อย มีเวลาจัดส่ง ${data.total_allowed_minutes} นาทีครับ`);
      onJobUpdated?.(data.job);
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  };

  const handleDropoffUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const photoUrl = await compressImageFile(file);
      const res = await fetch(`${API_BASE}/delivery/shipper/dropoff`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: activeJob.job_id,
          account_id: accountId,
          dropoff_photo_url: photoUrl,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      speakThai(`ส่งสินค้าถึงที่หมายเรียบร้อย ${data.timing_text} แจ้งลูกค้าแล้วครับ`);
      alert(`บันทึกส่งสินค้าสำเร็จ!\n${data.timing_text}\nรอลูกค้ายืนยันภายใน 5 นาที ระบบจะโอนค่าส่งให้ทันที`);
      onJobUpdated?.(data.job);
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  };

  const formatCountdown = (sec) => {
    if (sec === null) return "";
    const abs = Math.abs(sec);
    const m = Math.floor(abs / 60);
    const s = String(abs % 60).padStart(2, "0");
    return sec < 0 ? `เกินเวลา ${m}:${s} น.` : `เหลือ ${m}:${s} น.`;
  };

  const fallbackQr = JSON.stringify({
    type: "BANRAO_PICKUP_QR",
    job_id: activeJob.job_id,
    job_no: activeJob.job_no,
    verify_code: activeJob.pickup_verify_code,
    shipper_account_id: activeJob.assigned_account_id,
  });

  return (
    <>
      {/* แถบคำสั่งจากลูกค้า (แสดงบนแผนที่เมื่อกำลังจัดส่ง) */}
      {activeJob.status === "PICKED_UP" && (
        <div className="absolute top-2 left-2 right-2 z-20 flex flex-wrap items-center justify-between gap-2 bg-slate-900/95 text-white px-3 py-2 rounded-xl shadow-lg border border-slate-700 text-xs">
          <div className="flex items-center gap-2">
            <MapPin size={15} className="text-amber-400 shrink-0" />
            <div>
              <span className="font-bold text-slate-300">วิธีรับของลูกค้า: </span>
              {activeJob.buyer_delivery_mode === "LEAVE_AT_DROP" ? (
                <span className="font-black text-amber-300">
                  ฝากวางไว้ที่: {activeJob.buyer_drop_note || "จุดนัดรับหน้าบ้าน"}
                </span>
              ) : (
                <span className="font-black text-emerald-300">รับด้วยตนเอง</span>
              )}
            </div>
          </div>

          {remainingSec !== null && (
            <div
              className={`px-2.5 py-1 rounded-lg font-black flex items-center gap-1.5 ${
                remainingSec < 0
                  ? "bg-rose-600 text-white animate-pulse"
                  : remainingSec <= 180
                  ? "bg-amber-500 text-slate-950"
                  : "bg-emerald-600 text-white"
              }`}
            >
              <Clock size={13} />
              <span>{formatCountdown(remainingSec)}</span>
              <button
                type="button"
                onClick={() =>
                  speakThai(
                    remainingSec >= 0
                      ? `เหลือเวลาจัดส่งอีก ${Math.ceil(remainingSec / 60)} นาทีครับ`
                      : `เกินเวลาจัดส่งมา ${Math.ceil(Math.abs(remainingSec) / 60)} นาทีแล้วครับ`
                  )
                }
                className="ml-1 p-0.5 rounded bg-black/25 hover:bg-black/40"
                title="ฟังเสียงเวลาที่เหลือ"
              >
                <Volume2 size={12} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* ปุ่มลอยเฉพาะในหน้าแผนที่เดินทาง */}
      <div className="absolute bottom-14 right-3 z-20 flex flex-col gap-2">
        {/* ขั้นตอน 1: ถึงร้าน -> กดเปิด QR Code ให้ร้านสแกน */}
        {activeJob.status === "ACCEPTED" && (
          <button
            type="button"
            disabled={loading}
            onClick={handleArrivedShop}
            className="px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-xl border-2 border-slate-900 flex items-center gap-2 animate-bounce"
          >
            <QrCode size={17} />
            {loading ? "กำลังเปิด QR..." : "ถึงร้านแล้ว • เปิด QR รับออเดอร์"}
          </button>
        )}

        {/* ขั้นตอน 2: ร้านตรวจหน้าและถ่ายรูปส่งมอบแล้ว -> ไรเดอร์ถ่ายเซลฟี่คู่กับสินค้า */}
        {(activeJob.status === "MERCHANT_HANDED_OVER" || activeJob.status === "ACCEPTED") && (
          <>
            <input
              ref={selfieInputRef}
              type="file"
              accept="image/*"
              capture="user"
              onChange={handleSelfieUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => selfieInputRef.current?.click()}
              className={`px-4 py-2.5 rounded-2xl font-black text-xs shadow-xl border-2 flex items-center gap-2 ${
                activeJob.status === "MERCHANT_HANDED_OVER"
                  ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-white"
                  : "bg-slate-800/90 hover:bg-slate-800 text-emerald-300 border-emerald-500/50"
              }`}
            >
              <Camera size={17} />
              {loading ? "กำลังบันทึกเซลฟี่..." : "รับออเดอร์ • เซลฟี่พร้อมสินค้า"}
            </button>
          </>
        )}

        {/* ขั้นตอน 3: กำลังจัดส่ง -> ถึงที่หมาย ถ่ายรูปจบงาน */}
        {activeJob.status === "PICKED_UP" && (
          <>
            <input
              ref={dropoffInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleDropoffUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => dropoffInputRef.current?.click()}
              className="px-4 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-2xl border-2 border-white flex items-center gap-2"
            >
              <PackageCheck size={18} />
              {loading ? "กำลังบันทึกภาพ..." : "ถึงที่หมาย • ถ่ายรูปจบงาน"}
            </button>
          </>
        )}

        {/* ขั้นตอน 4: ส่งถึงแล้ว รอลูกค้ายืนยันภายใน 5 นาที */}
        {activeJob.status === "DELIVERED_PENDING_CONFIRM" && (
          <div className="px-3.5 py-2.5 rounded-2xl bg-slate-900/95 text-emerald-300 border border-emerald-500 text-xs font-extrabold shadow-xl flex items-center gap-2">
            <CheckCircle2 size={16} />
            <span>ส่งถึงแล้ว รอลูกค้ายืนยัน (โอนทันทีใน 5 นาที)</span>
          </div>
        )}
      </div>

      {/* Modal แสดง QR Code ให้ร้านค้าสแกน */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 text-center shadow-2xl relative">
            <button
              type="button"
              onClick={() => setShowQrModal(false)}
              className="absolute top-3 right-3 p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700"
            >
              <X size={18} />
            </button>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black mb-2">
              <QrCode size={14} /> แสดง QR Code ให้ร้านค้าสแกน
            </div>
            <h3 className="text-base font-black text-slate-900">
              งาน #{activeJob.job_no}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              ให้เจ้าของร้านสแกนเพื่อยืนยันใบหน้าคนขับและตรวจรายการสินค้า
            </p>

            <div className="my-4 p-3 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-300 inline-block">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                  qrPayload || fallbackQr
                )}`}
                alt="Pickup QR"
                className="w-48 h-48 mx-auto rounded-lg"
              />
            </div>

            <div className="bg-slate-900 text-white rounded-2xl py-2.5 px-4 mb-3">
              <div className="text-[11px] text-slate-400 font-bold">รหัสยืนยันรับออเดอร์ (PIN)</div>
              <div className="text-2xl font-black tracking-[0.25em] text-amber-400">
                {activeJob.pickup_verify_code || "------"}
              </div>
            </div>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-amber-700 bg-amber-50 p-2 rounded-xl font-bold mb-3">
              <AlertTriangle size={14} className="shrink-0" />
              <span>เมื่อร้านถ่ายรูปส่งมอบแล้ว ให้กดปุ่ม "เซลฟี่พร้อมสินค้า" ต่อทันที</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowQrModal(false);
                selfieInputRef.current?.click();
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-2"
            >
              <Camera size={16} /> ร้านตรวจเสร็จแล้ว • ถ่ายเซลฟี่รับสินค้า
            </button>
          </div>
        </div>
      )}
    </>
  );
}