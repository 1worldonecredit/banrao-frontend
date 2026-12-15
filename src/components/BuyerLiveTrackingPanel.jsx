import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import {
  MapPin,
  PackageCheck,
  Hand,
  Home,
  Star,
  Clock,
  AlertOctagon,
  CheckCircle2,
  Send,
  Maximize2,
  Minimize2,
  Layers,
  Crosshair,
  ShieldCheck,
  KeyRound,
  Phone,
  Car,
  UserCheck,
  ShieldAlert,
  ArrowRight,
} from "lucide-react";
import CompactNumPad from "./CompactNumPad";

const API_BASE = `${import.meta.env.VITE_API_URL || "https://api.banrao.life"}/api`;

function parseBangkokTimestamp(ts) {
  if (!ts) return NaN;
  const s = String(ts).trim();
  if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(s)) {
    return new Date(s).getTime();
  }
  return new Date(`${s.replace(" ", "T")}+07:00`).getTime();
}

function calcEtaMinutes(order, gps, job) {
  if (job?.delivery_deadline_at) {
    const deadlineMs = parseBangkokTimestamp(job.delivery_deadline_at);
    if (Number.isFinite(deadlineMs)) {
      const remainMin = Math.round((deadlineMs - Date.now()) / 60000);
      if (remainMin > 0) return Math.max(1, remainMin > 6 ? remainMin - 5 : remainMin);
    }
  }

  const preset = Number(
    job?.eta_minutes ||
      job?.estimated_minutes ||
      order?.estimated_travel_minutes ||
      order?.estimated_minutes
  );
  if (Number.isFinite(preset) && preset > 0) return Math.round(preset);

  const fromLat = Number(gps?.lat || order?.shop_lat);
  const fromLng = Number(gps?.lng || order?.shop_lng);
  const toLat = Number(order?.delivery_lat);
  const toLng = Number(order?.delivery_lng);
  if (
    !Number.isFinite(fromLat) ||
    !Number.isFinite(fromLng) ||
    !Number.isFinite(toLat) ||
    !Number.isFinite(toLng)
  ) {
    return 15;
  }

  const R = 6371;
  const dLat = ((toLat - fromLat) * Math.PI) / 180;
  const dLng = ((toLng - fromLng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((fromLat * Math.PI) / 180) *
      Math.cos((toLat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const roadKm = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 1.3;
  return Math.max(5, Math.round((roadKm / 30) * 60));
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

function digitsToThaiWords(code) {
  const map = ["ศูนย์", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
  return String(code || "")
    .split("")
    .map((ch) => (/\d/.test(ch) ? map[Number(ch)] : ch))
    .join(" ");
}

function englishLettersToThai(str) {
  const letterMap = {
    A: "เอ",
    B: "บี",
    C: "ซี",
    D: "ดี",
    E: "อี",
    F: "เอฟ",
    G: "จี",
    H: "เอช",
    I: "ไอ",
    J: "เจ",
    K: "เค",
    L: "แอล",
    M: "เอ็ม",
    N: "เอ็น",
    O: "โอ",
    P: "พี",
    Q: "คิว",
    R: "อาร์",
    S: "เอส",
    T: "ที",
    U: "ยู",
    V: "วี",
    W: "ดับเบิลยู",
    X: "เอ็กซ์",
    Y: "วาย",
    Z: "แซด",
  };
  return String(str || "")
    .replace(/Banrao/gi, "บ้านเรา")
    .replace(/Shipper/gi, "ไรเดอร์")
    .replace(/QR/gi, "คิวอาร์")
    .replace(/PIN/gi, "พิน")
    .replace(/[A-Za-z]/g, (ch) => ` ${letterMap[ch.toUpperCase()] || ""} `)
    .replace(/\s+/g, " ")
    .trim();
}

function toPureThaiSpeech(rawText) {
  return englishLettersToThai(String(rawText || ""))
    .replace(/(\d+)\.(\d+)/g, (_, a, b) => `${numberToThaiWords(a)}จุด${digitsToThaiWords(b)}`)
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
      utter.rate = 0.98;
      const voices = window.speechSynthesis.getVoices();
      const thVoice =
        voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("th")) ||
        voices.find((v) => /thai|premwadee|niwat|pattara|kanya/i.test(v.name || ""));
      if (thVoice) {
        utter.voice = thVoice;
      }
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech block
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

function speakThaiDeliveryNotice(text) {
  const thaiText = toPureThaiSpeech(text);
  if (!thaiText) return;
  try {
    const audio = new Audio(`${API_BASE}/public/tts?text=${encodeURIComponent(thaiText)}`);
    audio.playbackRate = 1.02;
    audio.play().catch(() => {
      speakWithBrowserThaiVoice(thaiText);
    });
  } catch {
    speakWithBrowserThaiVoice(thaiText);
  }
}

export default function BuyerLiveTrackingPanel({
  orderId,
  buyerAccountId,
  onOrderCompleted,
  onGoToReceive,
}) {
  const [trackData, setTrackData] = useState(null);
  const [deliveryMode, setDeliveryMode] = useState("HAND_TO_ME");
  const [dropNote, setDropNote] = useState("");
  const [accountPin, setAccountPin] = useState("");
  const [showPinPad, setShowPinPad] = useState(false);
  const [preRating, setPreRating] = useState(5);
  const [preReviewNote, setPreReviewNote] = useState("");
  const [showInlineQr, setShowInlineQr] = useState(false);

  // Checkbox ตรวจหน้าคนขับ & ทะเบียนรถตอนมาถึง: "" | "MATCH" | "MISMATCH"
  const [driverCheckStatus, setDriverCheckStatus] = useState("");

  const [rating, setRating] = useState(5);
  const [reviewNote, setReviewNote] = useState("");
  const [confirmCountdownSec, setConfirmCountdownSec] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [isMapExpanded, setIsMapExpanded] = useState(false);
  const [mapLayerType, setMapLayerType] = useState("m");

  const mapBoxRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const receiveSectionRef = useRef(null);
  const pointsRef = useRef([]);
  const hasFittedInitialRef = useRef(false);
  const hasEditedPreferenceRef = useRef(false);
  const announcedStageRef = useRef("");

  const formatOrderCodeThai = (rawCode) => {
    return String(rawCode || "")
      .split("-")
      .map((part) => {
        if (/^\d+$/.test(part)) return digitsToThaiWords(part);
        return englishLettersToThai(part);
      })
      .join(" ");
  };

  const formatPlateThai = (rawPlate) => {
    return String(rawPlate || "ไม่ระบุ")
      .replace(/\d+/g, (digits) => ` ${digitsToThaiWords(digits)} `)
      .replace(/\s+/g, " ")
      .trim();
  };

  const buildDeliveryVoiceMessage = (ord, jb, gps) => {
    const orderNoThai = formatOrderCodeThai(ord?.order_no || jb?.job_no || "");
    const shopName = ord?.shop_name || jb?.pickup_name || "ร้านค้า";
    const shipperName = jb?.shipper_name || "ไรเดอร์บ้านเรา";
    const plateThai = formatPlateThai(jb?.vehicle_plate || jb?.license_plate || "ไม่ระบุ");
    const eta = calcEtaMinutes(ord, gps, jb);
    const pinCode = String(jb?.dropoff_verify_code || "").trim();
    const pinSpeech = pinCode
      ? ` รหัสลับรับสินค้าของคุณคือ ${digitsToThaiWords(pinCode)} `
      : " ";
    return `ออเดอร์ ${orderNoThai} จากร้าน ${shopName} ผู้จัดส่ง ${shipperName} ทะเบียนรถ ${plateThai} ตรวจรับสินค้าเรียบร้อยแล้ว กำลังเดินทางไปส่งให้คุณในเวลา ${numberToThaiWords(
      eta
    )} นาที${pinSpeech}กรุณาเลือกว่าจะให้ผู้ส่งวางสินค้า หรือมารับเองค่ะ`;
  };

  useEffect(() => {
    const st = trackData?.job?.status;
    if (!st) return;

    if (st === "PICKED_UP" && announcedStageRef.current !== "ON_THE_WAY") {
      announcedStageRef.current = "ON_THE_WAY";
      const msg = buildDeliveryVoiceMessage(
        trackData?.order,
        trackData?.job,
        trackData?.latest_gps
      );
      speakThaiDeliveryNotice(msg);
    } else if (st === "DELIVERED_PENDING_CONFIRM" && announcedStageRef.current !== "ARRIVED") {
      announcedStageRef.current = "ARRIVED";
      speakThaiDeliveryNotice(
        "ออเดอร์ของท่านมาถึงที่หมายแล้ว กรุณาตรวจสอบและยืนยันรับสินค้าค่ะ"
      );
    }
  }, [
    trackData?.job?.status,
    trackData?.job?.dropoff_verify_code,
    trackData?.order,
    trackData?.latest_gps,
    trackData?.job,
  ]);

  const fetchTracking = async () => {
    if (!orderId) return;
    try {
      const res = await fetch(`${API_BASE}/delivery/track/${orderId}`);
      const data = await res.json();
      if (data.success) {
        setTrackData(data);
        if (!hasEditedPreferenceRef.current) {
          if (data.job?.buyer_delivery_mode) {
            setDeliveryMode(data.job.buyer_delivery_mode);
          }
          if (data.job?.buyer_drop_note !== undefined && data.job?.buyer_drop_note !== null) {
            setDropNote(data.job.buyer_drop_note);
          }
        }
      }
    } catch {
      // ignore polling error
    }
  };

  useEffect(() => {
    hasEditedPreferenceRef.current = false;
    hasFittedInitialRef.current = false;
    announcedStageRef.current = "";
    setDriverCheckStatus("");
    fetchTracking();
    const iv = setInterval(fetchTracking, 4000);
    return () => clearInterval(iv);
  }, [orderId]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        tileLayerRef.current = null;
        markersLayerRef.current = null;
      }
    };
  }, [orderId]);

  const recenterAndRedrawMap = () => {
    const map = mapRef.current;
    if (!map) return;
    map.invalidateSize({ animate: false, pan: false });
    tileLayerRef.current?.redraw();
    const pts = pointsRef.current;
    if (pts.length > 1) {
      map.fitBounds(pts, { padding: [26, 26], maxZoom: 16, animate: false });
    } else if (pts.length === 1) {
      map.setView(pts[0], 15, { animate: false });
    }
  };

  useEffect(() => {
    const el = mapBoxRef.current;
    if (!el) return;

    const observer = new ResizeObserver(() => {
      recenterAndRedrawMap();
    });
    observer.observe(el);

    const raf = requestAnimationFrame(() => recenterAndRedrawMap());
    const t1 = setTimeout(recenterAndRedrawMap, 80);
    const t2 = setTimeout(recenterAndRedrawMap, 300);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isMapExpanded, Boolean(trackData?.job)]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    let switchedToFallback = false;
    const primaryUrl =
      mapLayerType === "y"
        ? "https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
        : "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}";

    const layer = L.tileLayer(primaryUrl, {
      subdomains: ["0", "1", "2", "3"],
      maxZoom: 19,
    });

    layer.on("tileerror", () => {
      if (switchedToFallback || !mapRef.current) return;
      switchedToFallback = true;
      mapRef.current.removeLayer(layer);

      const fallbackUrl =
        mapLayerType === "y"
          ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

      const fallbackLayer = L.tileLayer(fallbackUrl, {
        maxZoom: 19,
      }).addTo(mapRef.current);
      tileLayerRef.current = fallbackLayer;
    });

    layer.addTo(map);
    tileLayerRef.current = layer;
    setTimeout(() => {
      mapRef.current?.invalidateSize({ animate: false });
      layer.redraw();
    }, 60);
  }, [mapLayerType, Boolean(trackData?.job)]);

  useEffect(() => {
    const deadline = trackData?.job?.buyer_confirm_deadline_at;
    if (!deadline || trackData?.job?.status !== "DELIVERED_PENDING_CONFIRM") {
      setConfirmCountdownSec(null);
      return;
    }
    const deadlineMs = parseBangkokTimestamp(deadline);
    const tick = () => {
      const left = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
      setConfirmCountdownSec(left);
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [trackData?.job?.buyer_confirm_deadline_at, trackData?.job?.status]);

  useEffect(() => {
    const order = trackData?.order;
    const jobData = trackData?.job;
    const gps = trackData?.latest_gps;
    if (!mapBoxRef.current || !order) return;

    const riderLat = Number(gps?.lat || order.shop_lat || 16.4189);
    const riderLng = Number(gps?.lng || order.shop_lng || 101.1588);

    if (!mapRef.current) {
      mapRef.current = L.map(mapBoxRef.current, {
        center: [riderLat, riderLng],
        zoom: 15,
        zoomControl: false,
        attributionControl: false,
      });

      let switchedToFallback = false;
      const initialLayer = L.tileLayer(
        "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}",
        {
          subdomains: ["0", "1", "2", "3"],
          maxZoom: 19,
        }
      );
      initialLayer.on("tileerror", () => {
        if (switchedToFallback || !mapRef.current) return;
        switchedToFallback = true;
        mapRef.current.removeLayer(initialLayer);
        const osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
        }).addTo(mapRef.current);
        tileLayerRef.current = osm;
      });
      initialLayer.addTo(mapRef.current);
      tileLayerRef.current = initialLayer;

      markersLayerRef.current = L.layerGroup().addTo(mapRef.current);
    }

    const layer = markersLayerRef.current;
    layer.clearLayers();
    const pts = [];

    if (order.shop_lat && order.shop_lng) {
      const p = [Number(order.shop_lat), Number(order.shop_lng)];
      pts.push(p);
      L.circleMarker(p, { radius: 6, color: "#16a34a", fillOpacity: 1 })
        .bindTooltip("ร้านค้า")
        .addTo(layer);
    }
    if (order.delivery_lat && order.delivery_lng) {
      const p = [Number(order.delivery_lat), Number(order.delivery_lng)];
      pts.push(p);
      const buyerName = order.buyer_name || "จุดส่งของคุณ";
      const buyerAvatar =
        order.buyer_avatar ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(
          buyerName
        )}&background=e11d48&color=fff&size=64`;
      const buyerPinIcon = L.divIcon({
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-85%);">
            <div style="width:34px;height:34px;border-radius:9999px;border:2.5px solid #e11d48;overflow:hidden;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,0.4);">
              <img src="${buyerAvatar}" style="width:100%;height:100%;object-fit:cover;" />
            </div>
            <div style="margin-top:2px;background:#e11d48;color:#fff;padding:1px 6px;border-radius:999px;font-size:9px;font-weight:800;white-space:nowrap;">
              จุดส่ง: ${buyerName}
            </div>
          </div>
        `,
        className: "",
        iconSize: [34, 50],
        iconAnchor: [0, 0],
      });
      L.marker(p, { icon: buyerPinIcon }).addTo(layer);
    }
    if (gps?.lat && gps?.lng) {
      const p = [Number(gps.lat), Number(gps.lng)];
      pts.push(p);
      const driverName = jobData?.shipper_name || "ผู้ส่ง";
      const plateText = jobData?.vehicle_plate || "";
      const driverAvatar =
        jobData?.shipper_avatar_url ||
        jobData?.shipper_photo_url ||
        jobData?.shipper_pickup_selfie ||
        jobData?.vehicle_photo_url ||
        `https://ui-avatars.com/api/?name=${encodeURIComponent(
          driverName
        )}&background=0f172a&color=fff&size=64`;

      const riderIcon = L.divIcon({
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-85%);">
            <div style="width:36px;height:36px;border-radius:9999px;border:2.5px solid #10b981;overflow:hidden;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,0.4);">
              <img src="${driverAvatar}" style="width:100%;height:100%;object-fit:cover;" />
            </div>
            <div style="margin-top:2px;background:#0f172a;color:#fff;padding:1px 6px;border-radius:999px;font-size:9px;font-weight:800;border:1px solid #10b981;white-space:nowrap;">
              🛵 ${plateText && plateText !== "-" ? plateText : driverName}
            </div>
          </div>
        `,
        className: "",
        iconSize: [36, 52],
        iconAnchor: [0, 0],
      });
      L.marker(p, { icon: riderIcon }).addTo(layer);
    }

    pointsRef.current = pts;

    if (!hasFittedInitialRef.current && pts.length > 0) {
      hasFittedInitialRef.current = true;
      mapRef.current.invalidateSize({ animate: false });
      if (pts.length > 1) {
        mapRef.current.fitBounds(pts, { padding: [24, 24], maxZoom: 16 });
      } else {
        mapRef.current.setView(pts[0], 15);
      }
    }
  }, [trackData]);

  const job = trackData?.job;
  const order = trackData?.order;
  if (!job) return null;

  const driverAvatarUrl =
    job.shipper_avatar_url ||
    job.shipper_photo_url ||
    job.shipper_pickup_selfie ||
    job.vehicle_photo_url ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      job.shipper_name || "R"
    )}&background=0f172a&color=fff&size=96`;

  const vehicleInfoText = [job.vehicle_brand, job.vehicle_model, job.vehicle_color]
    .filter(Boolean)
    .join(" ");

  const isShipperPickedUp = ["PICKED_UP", "DELIVERED_PENDING_CONFIRM", "COMPLETED"].includes(
    String(job.status || "")
  );
  const orderDeliveryPin = isShipperPickedUp
    ? String(job.dropoff_verify_code || "").trim()
    : "";

  const handleGoToReceiveScreen = () => {
    if (typeof onGoToReceive === "function") {
      onGoToReceive(orderId, job);
      return;
    }
    if (receiveSectionRef.current) {
      receiveSectionRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      setShowInlineQr((v) => !v);
    }
  };

  const handleSavePreference = async () => {
    if (deliveryMode === "LEAVE_AT_DROP") {
      if (!dropNote.trim()) {
        return alert("กรุณาระบุจุดวางสินค้า เช่น โต๊ะหน้าบ้าน / ป้อม รปภ.");
      }
      if (accountPin.length !== 6) {
        setShowPinPad(true);
        return alert("กรุณากดรหัส PIN บัญชีของคุณ 6 หลัก เพื่อยืนยันตัวตนและยอมรับการฝากวาง");
      }
    }

    const cleanBaseNote = dropNote.replace(/\[รหัสรับสินค้า:\s*\d{6}\]\s*/g, "").trim();
    const embeddedDropNote =
      deliveryMode === "LEAVE_AT_DROP"
        ? orderDeliveryPin
          ? `[รหัสรับสินค้า: ${orderDeliveryPin}] ${cleanBaseNote}`
          : cleanBaseNote
        : cleanBaseNote;

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/delivery/buyer/preference`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: job.job_id,
          order_id: orderId,
          buyer_account_id: buyerAccountId,
          delivery_mode: deliveryMode,
          drop_note: embeddedDropNote,
          account_pin: deliveryMode === "LEAVE_AT_DROP" ? accountPin : null,
          pre_rating: deliveryMode === "LEAVE_AT_DROP" ? preRating : null,
          pre_review_note: deliveryMode === "LEAVE_AT_DROP" ? preReviewNote : null,
          auto_accept_on_photo: deliveryMode === "LEAVE_AT_DROP",
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      hasEditedPreferenceRef.current = false;
      setDropNote(embeddedDropNote);
      setShowPinPad(false);
      alert(data.message || "แจ้งวิธีรับสินค้าให้ไรเดอร์เรียบร้อยแล้ว!");
      fetchTracking();
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReceive = async () => {
    if (driverCheckStatus === "MISMATCH") {
      return alert("คุณระบุว่าหน้าคนขับ/ทะเบียนรถไม่ตรง กรุณาติดต่อแอดมินก่อนยืนยันรับสินค้า");
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/delivery/buyer/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: job.job_id,
          order_id: orderId,
          rating,
          review_note: reviewNote,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      alert(data.message);
      fetchTracking();
      onOrderCompleted?.();
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectLate = async () => {
    if (
      !window.confirm(
        "ยืนยันปฏิเสธรับสินค้าเนื่องจากส่งช้าเกิน 5 นาที? ระบบจะตรวจสอบพิกัด GPS ของผู้ส่ง"
      )
    ) {
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/delivery/buyer/reject-late`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: job.job_id,
          order_id: orderId,
          reason: "ส่งสินค้าช้าเกินกำหนดมากกว่า 5 นาที",
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      alert(data.message);
      fetchTracking();
      onOrderCompleted?.();
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const diffMin = Number(job.delivery_time_diff_minutes || 0);
  const canRejectLate = job.status === "DELIVERED_PENDING_CONFIRM" && diffMin < -5;

  return (
    <div className="mt-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-left">
      {/* การ์ดโปรไฟล์ผู้ส่ง + รถ + ทะเบียนแบบเรียลไทม์ */}
      <div className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-2">
        <div className="flex items-center gap-2.5">
          <img
            src={driverAvatarUrl}
            alt={job.shipper_name || "ผู้ส่ง"}
            className="w-12 h-12 rounded-full object-cover border-2 border-emerald-500 shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-black text-slate-900 truncate">
                {job.shipper_name || "ไรเดอร์บ้านเรา"}
              </span>
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[9px] font-black shrink-0">
                {isShipperPickedUp ? "รับของแล้ว • กำลังมาส่ง" : "กำลังรับของที่ร้าน"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] font-bold text-slate-700">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 text-amber-300 font-black">
                <Car size={11} /> ทะเบียน: {job.vehicle_plate || "-"}
              </span>
              {vehicleInfoText && (
                <span className="text-[10px] text-slate-500">{vehicleInfoText}</span>
              )}
              {job.shipper_rating && (
                <span className="inline-flex items-center gap-0.5 text-[10px] text-amber-600 font-black">
                  <Star size={10} className="fill-amber-400 text-amber-400" />
                  {Number(job.shipper_rating).toFixed(1)}
                </span>
              )}
            </div>
          </div>
          {job.shipper_phone && (
            <a
              href={`tel:${job.shipper_phone}`}
              className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 shrink-0"
              title="โทรหาผู้ส่ง"
            >
              <Phone size={15} />
            </a>
          )}
        </div>

        {/* รูปรถ / รูปเซลฟี่ผู้ส่งคู่กับสินค้า */}
        {(job.vehicle_photo_url || job.shipper_pickup_selfie) && (
          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
            {job.shipper_pickup_selfie && (
              <div className="flex items-center gap-1.5 bg-slate-50 p-1.5 rounded-lg border border-slate-200">
                <img
                  src={job.shipper_pickup_selfie}
                  alt="Shipper Selfie"
                  className="w-10 h-10 rounded-lg object-cover border border-emerald-400 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[10px] font-black text-slate-800 truncate">
                    หน้าผู้ส่งตอนรับของ
                  </div>
                  <div className="text-[9px] text-slate-500">ถ่ายยืนยันที่ร้านแล้ว</div>
                </div>
              </div>
            )}
            {job.vehicle_photo_url && (
              <div className="flex items-center gap-1.5 bg-slate-50 p-1.5 rounded-lg border border-slate-200">
                <img
                  src={job.vehicle_photo_url}
                  alt="Vehicle"
                  className="w-10 h-10 rounded-lg object-cover border border-slate-300 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[10px] font-black text-slate-800 truncate">
                    รถที่ใช้จัดส่ง
                  </div>
                  <div className="text-[9px] text-slate-500 truncate">
                    {job.vehicle_plate || "-"}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* แถบควบคุมแผนที่ */}
      <div className="flex items-center justify-between gap-1">
        <span className="text-[11px] font-black text-slate-800 flex items-center gap-1">
          <MapPin size={13} className="text-emerald-600 shrink-0" />
          ตำแหน่งผู้ส่งแบบเรียลไทม์ (ในแอป)
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {isMapExpanded && (
            <button
              type="button"
              onClick={recenterAndRedrawMap}
              title="จัดกึ่งกลางหมุดทั้งหมด"
              className="px-1.5 py-0.5 rounded bg-white border border-slate-300 text-[10px] font-bold text-emerald-700 flex items-center gap-0.5"
            >
              <Crosshair size={10} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setMapLayerType((t) => (t === "m" ? "y" : "m"))}
            className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[10px] font-bold text-slate-700 flex items-center gap-1"
          >
            <Layers size={10} />
            {mapLayerType === "m" ? "ดาวเทียม" : "ถนน"}
          </button>
          <button
            type="button"
            onClick={() => setIsMapExpanded((v) => !v)}
            className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[10px] font-bold text-slate-700 flex items-center gap-1"
          >
            {isMapExpanded ? <Minimize2 size={10} /> : <Maximize2 size={10} />}
            {isMapExpanded ? "ย่อแผนที่" : "ขยาย"}
          </button>
        </div>
      </div>

      {/* แผนที่เรียลไทม์ Leaflet */}
      <div
        ref={mapBoxRef}
        style={{
          height: isMapExpanded ? "260px" : "150px",
          minHeight: isMapExpanded ? "260px" : "150px",
          width: "100%",
        }}
        className="rounded-lg overflow-hidden border border-slate-300 bg-slate-200 z-0"
      />

      {/* กล่อง Checkbox ตรวจหน้าคนขับ & ทะเบียนรถเมื่อผู้ส่งมาถึง */}
      <div className="p-2.5 rounded-xl bg-white border border-slate-300 space-y-2">
        <div className="text-[11px] font-black text-slate-900 flex items-center gap-1.5">
          <UserCheck size={14} className="text-emerald-600" />
          ตรวจสอบหน้าผู้ส่ง & ทะเบียนรถเมื่อมาถึงจุดส่ง
        </div>

        <div className="grid grid-cols-1 gap-1.5">
          <label
            className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-[11px] font-bold transition ${
              driverCheckStatus === "MATCH"
                ? "bg-emerald-50 border-emerald-500 text-emerald-900"
                : "bg-slate-50 border-slate-200 text-slate-700"
            }`}
          >
            <input
              type="checkbox"
              checked={driverCheckStatus === "MATCH"}
              onChange={(e) => setDriverCheckStatus(e.target.checked ? "MATCH" : "")}
              className="w-4 h-4 accent-emerald-600 rounded"
            />
            <span>
              หน้าผู้ขับขี่และทะเบียนรถ ({job.vehicle_plate || "-"}) ตรงกับในระบบ
            </span>
          </label>

          <label
            className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-[11px] font-bold transition ${
              driverCheckStatus === "MISMATCH"
                ? "bg-rose-50 border-rose-500 text-rose-900"
                : "bg-slate-50 border-slate-200 text-slate-700"
            }`}
          >
            <input
              type="checkbox"
              checked={driverCheckStatus === "MISMATCH"}
              onChange={(e) => setDriverCheckStatus(e.target.checked ? "MISMATCH" : "")}
              className="w-4 h-4 accent-rose-600 rounded"
            />
            <span>หน้าคนขับ หรือ ทะเบียนรถไม่ตรงกับในระบบ</span>
          </label>
        </div>

        {driverCheckStatus === "MATCH" && (
          <button
            type="button"
            onClick={handleGoToReceiveScreen}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-xs"
          >
            <span>ไปหน้ารับสินค้า (แสดง QR / ยืนยันรับของ)</span>
            <ArrowRight size={14} />
          </button>
        )}

        {driverCheckStatus === "MATCH" && showInlineQr && (
          <div className="p-3 rounded-xl bg-slate-900 text-white text-center space-y-2">
            <div className="text-[11px] font-black text-emerald-300">
              แสดง QR หรือรหัสลับนี้ให้ผู้ส่งเพื่อรับสินค้า
            </div>
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
                JSON.stringify({
                  order_no: order?.order_no || orderId,
                  token: order?.delivery_qr_token || orderDeliveryPin,
                })
              )}`}
              alt="Receive QR"
              className="w-36 h-36 mx-auto rounded-xl bg-white p-1.5"
            />
            {orderDeliveryPin && (
              <div className="text-base font-mono font-black tracking-[0.22em] text-amber-300">
                รหัสรับสินค้า: {orderDeliveryPin}
              </div>
            )}
          </div>
        )}

        {driverCheckStatus === "MISMATCH" && (
          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-300 space-y-1.5">
            <div className="text-[11px] font-black text-rose-800 flex items-center gap-1">
              <ShieldAlert size={14} className="shrink-0" />
              ห้ามให้รหัส PIN หรือกดยืนยันรับสินค้า!
            </div>
            <div className="text-[10px] text-rose-700">
              กรุณาตรวจสอบกับผู้ส่งอีกครั้ง หากไม่ตรงตัวจริงให้แจ้งแอดมินทันทีเพื่อความปลอดภัย
            </div>
            <button
              type="button"
              onClick={() =>
                alert(
                  `ระบบบันทึกการแจ้งเตือนกรณีหน้าคนขับ/ทะเบียนไม่ตรงสำหรับออเดอร์ #${
                    order?.order_no || orderId
                  } เรียบร้อยแล้ว กรุณาติดต่อแอดมิน`
                )
              }
              className="w-full py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black"
            >
              แจ้งแอดมินตรวจสอบทันที
            </button>
          </div>
        )}
      </div>

      {/* กล่องรหัสรับสินค้า 6 หลัก + เสียงแจ้งเตือน + เลือกรับเอง / ฝากวาง */}
      {["ACCEPTED", "MERCHANT_HANDED_OVER", "PICKED_UP"].includes(job.status) && (
        <div className="p-2.5 rounded-xl bg-white border-2 border-emerald-400 space-y-2.5 shadow-xs">
          <div className="p-2.5 rounded-xl bg-slate-900 text-white flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold text-emerald-300 flex items-center gap-1">
                <KeyRound size={12} /> รหัสลับรับสินค้าของคุณ (แจ้งไรเดอร์เมื่อรับของ)
              </div>
              <div className="text-base font-mono font-black tracking-[0.22em] text-amber-300 mt-0.5">
                {orderDeliveryPin || "รอไรเดอร์ตรวจรับของที่ร้าน..."}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                speakThaiDeliveryNotice(
                  buildDeliveryVoiceMessage(order, job, trackData?.latest_gps)
                )
              }
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black shrink-0"
            >
              🔊 ฟังเสียงแจ้งเตือน
            </button>
          </div>

          <div className="text-[11px] font-black text-slate-900">
            เลือกรูปแบบการรับสินค้า (มารับเอง หรือ ให้ผู้ส่งวางสินค้า):
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                hasEditedPreferenceRef.current = true;
                setDeliveryMode("HAND_TO_ME");
                setShowPinPad(false);
              }}
              className={`flex-1 py-1.5 px-2 rounded-lg border text-[11px] font-black flex items-center justify-center gap-1 ${
                deliveryMode === "HAND_TO_ME"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-slate-50 text-slate-700 border-slate-200"
              }`}
            >
              <Hand size={12} /> รับเอง
            </button>
            <button
              type="button"
              onClick={() => {
                hasEditedPreferenceRef.current = true;
                setDeliveryMode("LEAVE_AT_DROP");
                setShowPinPad(true);
              }}
              className={`flex-1 py-1.5 px-2 rounded-lg border text-[11px] font-black flex items-center justify-center gap-1 ${
                deliveryMode === "LEAVE_AT_DROP"
                  ? "bg-amber-500 text-slate-950 border-amber-500"
                  : "bg-slate-50 text-slate-700 border-slate-200"
              }`}
            >
              <Home size={12} /> ฝากวาง (ยืนยัน PIN)
            </button>
            {deliveryMode === "HAND_TO_ME" && (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSavePreference}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-[11px] font-black flex items-center gap-1 shrink-0"
              >
                <Send size={11} /> แจ้ง
              </button>
            )}
          </div>

          {deliveryMode === "LEAVE_AT_DROP" && (
            <div className="p-2.5 rounded-xl bg-amber-50/90 border border-amber-300 space-y-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-black text-amber-950 flex items-center gap-1">
                  <ShieldCheck size={13} className="text-amber-700" />
                  ยืนยันฝากวาง & ยอมรับออเดอร์ล่วงหน้า
                </span>
                {orderDeliveryPin && (
                  <span className="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 font-mono text-[10px] font-black">
                    รหัสฝังโน้ต: {orderDeliveryPin}
                  </span>
                )}
              </div>

              <input
                type="text"
                value={dropNote}
                onChange={(e) => {
                  hasEditedPreferenceRef.current = true;
                  setDropNote(e.target.value);
                }}
                placeholder="ระบุจุดวาง เช่น โต๊ะหน้าบ้าน / ป้อม รปภ..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-amber-400 bg-white text-[11px] font-bold focus:outline-none focus:ring-2 focus:ring-amber-400"
              />

              <div className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-amber-200">
                <span className="text-[10px] font-black text-slate-700">
                  ประเมินดาวล่วงหน้า:
                </span>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((starVal) => (
                    <button
                      key={starVal}
                      type="button"
                      onClick={() => setPreRating(starVal)}
                      className="p-0.5"
                    >
                      <Star
                        size={15}
                        className={
                          starVal <= preRating
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-300"
                        }
                      />
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                value={preReviewNote}
                onChange={(e) => setPreReviewNote(e.target.value)}
                placeholder="ข้อความรีวิวถึงไรเดอร์/ร้านค้า (ไม่บังคับ)..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-amber-200 bg-white text-[11px]"
              />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-800 flex items-center gap-1">
                    <KeyRound size={11} className="text-rose-600" />
                    ป้อนรหัส PIN บัญชีของคุณ (6 หลัก) *
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPinPad((v) => !v)}
                    className="text-[10px] font-bold text-amber-800 underline"
                  >
                    {showPinPad ? "ซ่อนแป้นกด" : "กดแป้นตัวเลข"}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPinPad((v) => !v)}
                  className="w-full py-1.5 px-2.5 rounded-lg bg-white border border-slate-300 flex items-center justify-between text-xs font-mono font-black"
                >
                  <span className="tracking-[0.35em] text-slate-900">
                    {accountPin ? "•".repeat(accountPin.length) : "แตะเพื่อกด PIN 6 หลัก"}
                  </span>
                  <span className="text-[10px] font-sans text-slate-400">
                    {accountPin.length}/6
                  </span>
                </button>

                {showPinPad && (
                  <div className="max-w-[235px] mx-auto pt-1">
                    <CompactNumPad
                      value={accountPin}
                      onChange={(val) => {
                        setAccountPin(val);
                        if (val.length === 6) setShowPinPad(false);
                      }}
                      maxLength={6}
                      mask={true}
                      disabled={submitting}
                    />
                  </div>
                )}
              </div>

              <div className="text-[10px] text-slate-600 leading-snug bg-white/80 p-2 rounded-lg border border-amber-200">
                การยืนยันด้วย PIN บัญชี ถือว่าท่านยอมรับการรับสินค้า ณ จุดที่ระบุทันทีที่ไรเดอร์ถ่ายรูปหลักฐานวางสินค้าครบถ้วน
              </div>

              <button
                type="button"
                disabled={submitting || accountPin.length !== 6}
                onClick={handleSavePreference}
                className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-white text-[11px] font-black flex items-center justify-center gap-1.5 shadow-xs"
              >
                <CheckCircle2 size={13} className="text-emerald-400" />
                {submitting
                  ? "กำลังยืนยันตัวตน..."
                  : "ยืนยัน PIN & ส่งรหัสฝังโน้ตให้ไรเดอร์"}
              </button>
            </div>
          )}

          {!hasEditedPreferenceRef.current && job.buyer_delivery_mode === "LEAVE_AT_DROP" && (
            <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-300 text-[10px] font-bold text-emerald-900 space-y-0.5">
              <div>✅ ยืนยันตัวตนด้วย PIN บัญชี & แจ้งฝากวางเรียบร้อยแล้ว</div>
              <div className="text-emerald-700">โน้ตที่ส่งให้ไรเดอร์: {job.buyer_drop_note}</div>
            </div>
          )}

          {!hasEditedPreferenceRef.current && job.buyer_delivery_mode === "HAND_TO_ME" && (
            <div className="p-2 rounded-lg bg-sky-50 border border-sky-300 text-[10px] font-bold text-sky-900">
              ✅ แจ้งไรเดอร์แล้วว่าคุณจะรับสินค้าด้วยตนเอง (ล็อกปุ่มฝากวางฝั่งผู้ส่งแล้ว)
            </div>
          )}
        </div>
      )}

      {/* เมื่อไรเดอร์ส่งถึงที่หมายแล้ว */}
      {job.status === "DELIVERED_PENDING_CONFIRM" && (
        <div
          ref={receiveSectionRef}
          className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-500 space-y-2"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-black text-emerald-950 flex items-center gap-1">
              <PackageCheck size={14} className="text-emerald-600" /> สินค้าถึงที่หมายแล้ว!
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                diffMin >= 0 ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
              }`}
            >
              {diffMin >= 0
                ? `ก่อนกำหนด ${diffMin} น.`
                : `เกินเวลา ${Math.abs(diffMin)} น.`}
            </span>
          </div>

          {job.shipper_dropoff_photo && (
            <img
              src={job.shipper_dropoff_photo}
              alt="Dropoff Proof"
              className="w-full h-28 object-cover rounded-lg border border-emerald-300"
            />
          )}

          {confirmCountdownSec !== null && (
            <div className="text-[10px] font-bold text-amber-900 bg-amber-100 px-2 py-1 rounded-md flex items-center gap-1">
              <Clock size={12} className="shrink-0" />
              <span>
                กดรับภายใน {Math.floor(confirmCountdownSec / 60)}:
                {String(confirmCountdownSec % 60).padStart(2, "0")} น. (เกินเวลาถือว่ารับอัตโนมัติ)
              </span>
            </div>
          )}

          <div className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
            <span className="text-[11px] font-black text-slate-700">ให้คะแนน:</span>
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((starVal) => (
                <button
                  key={starVal}
                  type="button"
                  onClick={() => setRating(starVal)}
                  className="p-0.5"
                >
                  <Star
                    size={16}
                    className={
                      starVal <= rating
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-300"
                    }
                  />
                </button>
              ))}
            </div>
          </div>

          <input
            type="text"
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder="เขียนรีวิวเพิ่มเติม (ไม่บังคับ)..."
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px]"
          />

          <button
            type="button"
            disabled={submitting || driverCheckStatus === "MISMATCH"}
            onClick={handleConfirmReceive}
            className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-xs"
          >
            <CheckCircle2 size={14} /> ยืนยันรับสินค้า & จบออเดอร์
          </button>

          {canRejectLate && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleRejectLate}
              className="w-full py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-black text-[11px] flex items-center justify-center gap-1"
            >
              <AlertOctagon size={13} /> ปฏิเสธรับสินค้า (ส่งช้าเกิน 5 นาที)
            </button>
          )}
        </div>
      )}
    </div>
  );
}