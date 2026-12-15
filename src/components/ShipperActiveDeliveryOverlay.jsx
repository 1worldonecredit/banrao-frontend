import React, { useEffect, useRef, useState } from "react";
import {
  QrCode,
  Camera,
  CheckCircle2,
  Clock,
  Volume2,
  MapPin,
  PackageCheck,
  X,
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

function numberToThaiWords(num) {
  const n = Math.floor(Math.abs(Number(num)));
  if (!Number.isFinite(n)) return "";
  if (n === 0) return "ศูนย์";

  const digits = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
  const units = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน", "ล้าน"];

  const readUnderMillion = (x) => {
    const s = String(x);
    const len = s.length;
    let out = "";
    for (let i = 0; i < len; i++) {
      const d = Number(s[i]);
      const pos = len - i - 1;
      if (d === 0) continue;
      if (pos === 1 && d === 1) out += "สิบ";
      else if (pos === 1 && d === 2) out += "ยี่สิบ";
      else if (pos === 0 && d === 1 && len > 1) out += "เอ็ด";
      else out += digits[d] + units[pos];
    }
    return out;
  };

  if (n < 1000000) return readUnderMillion(n);
  const millions = Math.floor(n / 1000000);
  const rem = n % 1000000;
  return `${readUnderMillion(millions)}ล้าน${rem ? readUnderMillion(rem) : ""}`;
}

function toPureThaiSpeech(rawText) {
  return String(rawText || "")
    .replace(/\[รหัสรับสินค้า:\s*\d+\]\s*/g, "")
    .replace(/Banrao/gi, "บ้านเรา")
    .replace(/PIN/gi, "พิน")
    .replace(/QR/gi, "คิวอาร์")
    .replace(/\b(\d+)\b/g, (m) => numberToThaiWords(m))
    .replace(/\s+/g, " ")
    .trim();
}

function speakWithBrowserThaiVoice(thaiText) {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !thaiText) return;
  const doSpeak = () => {
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(thaiText);
      utter.lang = "th-TH";
      utter.rate = 1.02;
      const voices = window.speechSynthesis.getVoices();
      const thVoice =
        voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("th")) ||
        voices.find((v) => /thai|premwadee|niwat|pattara|kanya/i.test(v.name || ""));
      if (thVoice) utter.voice = thVoice;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore
    }
  };

  const voices = window.speechSynthesis.getVoices();
  if (voices && voices.length > 0) {
    doSpeak();
  } else {
    let spoken = false;
    const handleVoices = () => {
      if (spoken) return;
      spoken = true;
      window.speechSynthesis.removeEventListener("voiceschanged", handleVoices);
      doSpeak();
    };
    window.speechSynthesis.addEventListener("voiceschanged", handleVoices);
    setTimeout(() => {
      if (!spoken) {
        spoken = true;
        window.speechSynthesis.removeEventListener("voiceschanged", handleVoices);
        doSpeak();
      }
    }, 350);
  }
}

function speakThai(text) {
  const thaiText = toPureThaiSpeech(text);
  if (!thaiText) return;
  try {
    const audio = new Audio(`${API_BASE}/public/tts?text=${encodeURIComponent(thaiText)}`);
    audio.playbackRate = 1.04;
    audio.play().catch(() => {
      speakWithBrowserThaiVoice(thaiText);
    });
  } catch {
    speakWithBrowserThaiVoice(thaiText);
  }
}

export default function ShipperActiveDeliveryOverlay({
  activeJob,
  accountId,
  mapEstimatedMinutes = 10,
  onJobUpdated,
  onOpenPickupModal,
  onOpenDeliveryModal,
}) {
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrPayload, setQrPayload] = useState("");
  const [loading, setLoading] = useState(false);
  const [remainingSec, setRemainingSec] = useState(null);
  const lastSpokenMinRef = useRef(null);
  const lastPrefRef = useRef("");
  const selfieInputRef = useRef(null);
  const dropoffInputRef = useRef(null);

  useEffect(() => {
    if (!activeJob?.job_id) return;
    const prefKey = `${activeJob.buyer_delivery_mode || ""}:${activeJob.buyer_drop_note || ""}`;
    if (lastPrefRef.current && lastPrefRef.current !== prefKey) {
      if (activeJob.buyer_delivery_mode === "LEAVE_AT_DROP") {
        speakThai(`ลูกค้าแจ้งให้ฝากวางสินค้าไว้ที่ ${activeJob.buyer_drop_note || "จุดนัดรับ"} ครับ`);
      } else if (activeJob.buyer_delivery_mode === "HAND_TO_ME") {
        speakThai("ลูกค้าแจ้งว่าจะออกมารับสินค้าด้วยตนเองครับ");
      }
    }
    lastPrefRef.current = prefKey;
  }, [activeJob?.job_id, activeJob?.buyer_delivery_mode, activeJob?.buyer_drop_note]);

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
      alert(`ส่งสำเร็จ! ${data.timing_text}`);
      onJobUpdated?.(data.job);
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  };

  const triggerPickupCheck = () => {
    if (typeof onOpenPickupModal === "function") {
      onOpenPickupModal(activeJob);
    } else {
      selfieInputRef.current?.click();
    }
  };

  const formatCountdown = (sec) => {
    if (sec === null) return "";
    const abs = Math.abs(sec);
    const m = Math.floor(abs / 60);
    const s = String(abs % 60).padStart(2, "0");
    return sec < 0 ? `-${m}:${s}` : `${m}:${s}`;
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
      <input
        ref={selfieInputRef}
        type="file"
        accept="image/*"
        capture="user"
        onChange={handleSelfieUpload}
        className="hidden"
      />
      <input
        ref={dropoffInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleDropoffUpload}
        className="hidden"
      />

      {/* แถบสถานะแบบบางเฉียบ ไม่บังแผนที่ */}
      {activeJob.status === "PICKED_UP" && (
        <div className="absolute top-1.5 left-1.5 right-1.5 z-20 flex items-center justify-between gap-1.5 bg-slate-900/90 text-white px-2.5 py-1 rounded-lg shadow text-[10px]">
          <div className="flex items-center gap-1 min-w-0 truncate">
            <MapPin size={12} className="text-amber-400 shrink-0" />
            <span className="truncate font-bold">
              {activeJob.buyer_delivery_mode === "LEAVE_AT_DROP"
                ? `ฝากวาง: ${activeJob.buyer_drop_note || "จุดนัดรับ"}`
                : "รับด้วยตนเอง"}
            </span>
          </div>

          {remainingSec !== null && (
            <div
              className={`px-2 py-0.5 rounded font-black flex items-center gap-1 shrink-0 ${
                remainingSec < 0
                  ? "bg-rose-600 text-white"
                  : remainingSec <= 180
                  ? "bg-amber-500 text-slate-950"
                  : "bg-emerald-600 text-white"
              }`}
            >
              <Clock size={11} />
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
                className="p-0.5 rounded bg-black/25"
              >
                <Volume2 size={10} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* ปุ่มลอยขนาดกะทัดรัดมุมขวาล่างของแผนที่ */}
      <div className="absolute bottom-2 right-2 z-20 flex flex-col items-end gap-1.5">
        {activeJob.status === "ACCEPTED" && (
          <button
            type="button"
            disabled={loading}
            onClick={handleArrivedShop}
            className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] shadow-md border border-slate-900 flex items-center gap-1.5"
          >
            <QrCode size={14} />
            {loading ? "กำลังเปิด..." : "ถึงร้าน • QR รับของ"}
          </button>
        )}

        {(activeJob.status === "MERCHANT_HANDED_OVER" || activeJob.status === "ACCEPTED") && (
          <button
            type="button"
            disabled={loading}
            onClick={triggerPickupCheck}
            className={`px-3 py-1.5 rounded-xl font-black text-[11px] shadow-md border flex items-center gap-1.5 ${
              activeJob.status === "MERCHANT_HANDED_OVER"
                ? "bg-emerald-500 text-slate-950 border-white animate-pulse"
                : "bg-slate-900/90 text-emerald-300 border-emerald-500/50"
            }`}
          >
            <Camera size={14} />
            {activeJob.status === "MERCHANT_HANDED_OVER"
              ? "ร้านส่งของแล้ว • ตรวจรับ & เซลฟี่"
              : "ตรวจรับสินค้า & เซลฟี่"}
          </button>
        )}

        {activeJob.status === "PICKED_UP" && (
          <button
            type="button"
            disabled={loading}
            onClick={() =>
              typeof onOpenDeliveryModal === "function"
                ? onOpenDeliveryModal(activeJob)
                : dropoffInputRef.current?.click()
            }
            className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] shadow-md border border-white flex items-center gap-1.5"
          >
            <PackageCheck size={14} />
            {loading ? "กำลังบันทึก..." : "ถึงที่หมาย • ถ่ายรูปจบงาน"}
          </button>
        )}

        {activeJob.status === "DELIVERED_PENDING_CONFIRM" && (
          <div className="px-2.5 py-1 rounded-lg bg-slate-900/90 text-emerald-300 border border-emerald-500 text-[10px] font-bold flex items-center gap-1">
            <CheckCircle2 size={12} />
            <span>รอลูกค้ายืนยัน (5 น.)</span>
          </div>
        )}
      </div>

      {/* Modal QR ขนาดกะทัดรัดพอดีจอมือถือ */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl max-w-[290px] w-full p-4 text-center shadow-2xl relative">
            <button
              type="button"
              onClick={() => setShowQrModal(false)}
              className="absolute top-2.5 right-2.5 p-1 rounded-full bg-slate-100 text-slate-700"
            >
              <X size={16} />
            </button>

            <div className="text-xs font-black text-emerald-700 mb-0.5">
              ให้ร้านสแกน QR • #{activeJob.job_no}
            </div>

            <div className="my-2.5 p-2 bg-slate-50 rounded-xl border border-dashed border-slate-300 inline-block">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                  qrPayload || fallbackQr
                )}`}
                alt="Pickup QR"
                className="w-36 h-36 mx-auto rounded"
              />
            </div>

            <div className="bg-slate-900 text-white rounded-xl py-1.5 px-3 mb-2.5">
              <div className="text-[10px] text-slate-400">รหัส PIN ให้ร้านกรอก</div>
              <div className="text-xl font-black tracking-[0.2em] text-amber-400">
                {activeJob.pickup_verify_code || "------"}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowQrModal(false);
                triggerPickupCheck();
              }}
              className="w-full py-2 rounded-xl bg-emerald-600 text-white font-black text-xs flex items-center justify-center gap-1.5"
            >
              <Camera size={14} /> ร้านตรวจแล้ว • ตรวจรับสินค้า & เซลฟี่
            </button>
          </div>
        </div>
      )}
    </>
  );
}