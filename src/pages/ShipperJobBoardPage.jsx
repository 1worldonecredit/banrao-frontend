import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Truck,
  Utensils,
  Car,
  Package,
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Layers,
  History,
  Star,
  RefreshCw,
  ShieldAlert,
  XCircle,
  Camera,
  Loader2,
  Clock,
  Volume2,
  BellRing,
  Navigation,
  Map as MapIcon,
  List as ListIcon,
  ShieldCheck,
  Wallet,
  QrCode,
  Store,
} from "lucide-react";
import { compressImageToBlob, uploadToR2 } from "../utils/uploadToR2";
import TopNavbar from "../components/TopNavbar";
import BottomNavbar from "../components/BottomNavbar";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

const ALL_CATEGORIES = [
  { id: "FOOD_DELIVERY", label: "ส่งอาหาร / สินค้า", icon: Utensils, defaultRadius: 5 },
  { id: "PASSENGER", label: "รถโดยสาร", icon: Car, defaultRadius: 15 },
  { id: "FREIGHT_MOVING", label: "ย้ายของ / ขนส่ง", icon: Package, defaultRadius: 30 },
];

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

function formatThaiSpeechText(raw = "") {
  return String(raw)
    .replace(/AI\s*Cyrus/gi, "เอไอ ไซรัส")
    .replace(/Shipper/gi, "ชิปเปอร์")
    .replace(/Wallet/gi, "วอลเล็ต")
    .replace(/(\d+)\.(\d+)\s*กิโลเมตร/g, (_, a, b) => {
      const decWords = String(b)
        .split("")
        .map((d) => numberToThaiWords(Number(d)))
        .join("");
      return `${numberToThaiWords(Number(a))}จุด${decWords}กิโลเมตร`;
    })
    .replace(/฿\s*([0-9,]+)/g, (_, amt) => `${numberToThaiWords(Number(amt.replace(/,/g, "")))}บาท`)
    .replace(/([0-9][0-9,]*)\s*บาท/g, (_, amt) => `${numberToThaiWords(Number(amt.replace(/,/g, "")))}บาท`)
    .replace(/\b([0-9]+)\b/g, (m) => numberToThaiWords(Number(m)));
}

function calcHaversineKm(lat1, lng1, lat2, lng2) {
  if (
    lat1 == null ||
    lng1 == null ||
    lat2 == null ||
    lng2 == null ||
    Number.isNaN(Number(lat1)) ||
    Number.isNaN(Number(lat2))
  ) {
    return null;
  }
  const R = 6371;
  const dLat = ((Number(lat2) - Number(lat1)) * Math.PI) / 180;
  const dLng = ((Number(lng2) - Number(lng1)) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((Number(lat1) * Math.PI) / 180) *
      Math.cos((Number(lat2) * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

function formatMinutesAgo(createdAt, nowTs) {
  if (!createdAt) return "เพิ่งเข้ามา";
  const t = new Date(createdAt).getTime();
  if (Number.isNaN(t)) return "เพิ่งเข้ามา";
  const diffMin = Math.max(0, Math.floor((nowTs - t) / 60000));
  if (diffMin < 1) return "เพิ่งขอเมื่อสักครู่";
  if (diffMin < 60) return `ขอมาแล้ว ${diffMin} นาที`;
  const hrs = Math.floor(diffMin / 60);
  const remMin = diffMin % 60;
  return `ขอมาแล้ว ${hrs} ชม. ${remMin} นาที`;
}

function ShopPickupQrPlugSlot({ job, shipper, isOpen, onToggle }) {
  if (!job) return null;

  const qrPayload = JSON.stringify({
    type: "BANRAO_SHIPPER_PICKUP",
    job_id: job.job_id,
    job_no: job.job_no,
    order_id: job.order_id || job.job_no,
    pickup_verify_code: job.pickup_verify_code || "",
    shipper_id: shipper?.shipper_id || shipper?.id || "",
    shipper_code: shipper?.shipper_code || "",
  });

  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
    qrPayload
  )}`;

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/80 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-black text-indigo-950">
          <QrCode size={15} className="text-indigo-600" />
          <span>หน้าจอ QR ให้ร้านสแกนรับ Order #{job.order_id || job.job_no}</span>
        </div>
        <button
          type="button"
          onClick={onToggle}
          className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-extrabold"
        >
          {isOpen ? "ซ่อน QR" : "แสดง QR ให้ร้านสแกน"}
        </button>
      </div>

      {isOpen && (
        <div className="rounded-xl bg-white border border-indigo-200 p-3 flex flex-col sm:flex-row items-center gap-3">
          <img
            src={qrImageUrl}
            alt={`QR รับงาน ${job.job_no}`}
            className="w-36 h-36 rounded-xl border p-1.5 bg-white shrink-0"
          />
          <div className="text-xs space-y-1 text-slate-700 flex-1">
            <div className="font-black text-slate-900">
              ยื่นหน้าจอนี้ให้ร้าน {job.pickup_name} สแกน
            </div>
            <div>
              <strong>เลขที่งาน / Order:</strong> #{job.order_id || job.job_no}
            </div>
            <div>
              <strong>รหัสยืนยันรับงาน:</strong>{" "}
              <span className="font-mono font-black text-indigo-700">
                {job.pickup_verify_code || "-"}
              </span>
            </div>
            <div>
              <strong>ผู้รับงาน:</strong> {shipper?.full_name || shipper?.shipper_code || "-"}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ShipperJobBoardPage({ extraSlots = {} }) {
  const navigate = useNavigate();
  const userData = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("userData") || "{}");
    } catch {
      return {};
    }
  }, []);
  const accountId = userData.account_id || userData.id || "";

  const [tab, setTab] = useState("BOARD");
  const [category, setCategory] = useState("");
  const [viewMode, setViewMode] = useState("MAP");
  const [mapType, setMapType] = useState("m");
  const [loading, setLoading] = useState(true);
  const [nowTs, setNowTs] = useState(() => Date.now());

  const [gpsPos, setGpsPos] = useState(null);
  const [shipper, setShipper] = useState(null);
  const [compliance, setCompliance] = useState({
    can_accept_jobs: false,
    blockers: [],
    warnings: [],
  });
  const [activeJobs, setActiveJobs] = useState([]);
  const [openJobs, setOpenJobs] = useState([]);
  const [nearbyShops, setNearbyShops] = useState([]);
  const [history, setHistory] = useState([]);
  const [busyJobId, setBusyJobId] = useState("");
  const [uploadingKey, setUploadingKey] = useState("");
  const [openQrJobId, setOpenQrJobId] = useState("");

  const [voiceScripts, setVoiceScripts] = useState({});
  const [selectedMapJob, setSelectedMapJob] = useState(null);
  const [floatingAlertJob, setFloatingAlertJob] = useState(null);
  const announcedJobIdsRef = useRef(new Set());

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/public/cyrus-scripts/SHIPPER_JOB_BOARD`);
        if (!res.ok) return;
        const data = await res.json();
        const rawScripts = data?.data || data?.scripts || [];
        if (!active || !Array.isArray(rawScripts)) return;

        const map = {};
        for (const item of rawScripts) {
          const key = item?.step_key || item?.code || item?.key;
          const text = item?.script_text || item?.text;
          if (key && text) {
            map[String(key)] = {
              text: String(text),
              rate: Number(item?.speech_rate || item?.rate || 1.05) || 1.05,
            };
          }
        }
        setVoiceScripts(map);
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const renderTemplate = (tpl, vars = {}) =>
    String(tpl || "").replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) =>
      vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : ""
    );

  const speakFromSystem = useCallback(
    (scriptKey, vars = {}, fallbackText = "") => {
      const entry = voiceScripts[scriptKey];
      const rawText = entry?.text ? renderTemplate(entry.text, vars) : fallbackText;
      const thaiText = formatThaiSpeechText(rawText);
      if (!thaiText) return;

      try {
        const audio = new Audio(
          `${API_BASE}/api/public/tts?text=${encodeURIComponent(thaiText)}`
        );
        audio.playbackRate = entry?.rate || 1.05;
        audio.play().catch(() => {
          if (typeof window !== "undefined" && "speechSynthesis" in window) {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(thaiText);
            utter.lang = "th-TH";
            utter.rate = entry?.rate || 1.05;
            window.speechSynthesis.speak(utter);
          }
        });
      } catch {
        // ignore
      }
    },
    [voiceScripts]
  );

  useEffect(() => {
    const t = setInterval(() => setNowTs(Date.now()), 20000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsPos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {}
    );
  }, []);

  const visibleCategories = useMemo(() => {
    if (!shipper) return [ALL_CATEGORIES[0]];
    const allowed =
      Array.isArray(shipper.allowed_categories) && shipper.allowed_categories.length > 0
        ? shipper.allowed_categories
        : [shipper.service_category || "FOOD_DELIVERY"];
    const filtered = ALL_CATEGORIES.filter((c) => allowed.includes(c.id));
    return filtered.length > 0 ? filtered : [ALL_CATEGORIES[0]];
  }, [shipper]);

  useEffect(() => {
    if (!visibleCategories.length) return;
    const stillValid = visibleCategories.some((c) => c.id === category);
    if (!stillValid) {
      setCategory(visibleCategories[0].id);
    }
  }, [visibleCategories, category]);

  const activeCategory = category || visibleCategories[0]?.id || "FOOD_DELIVERY";

  // รัศมีรับงานที่ Admin กำหนด (คนขับปรับเองไม่ได้)
  const adminAssignedRadiusKm = useMemo(() => {
    if (Number(shipper?.effective_radius_km) > 0) {
      return Number(shipper.effective_radius_km);
    }
    if (Number(shipper?.admin_radius_km) > 0) {
      return Number(shipper.admin_radius_km);
    }
    const catMeta = ALL_CATEGORIES.find((c) => c.id === activeCategory);
    return catMeta?.defaultRadius || 5;
  }, [shipper, activeCategory]);

  // พิกัดที่คนขับลงทะเบียนไว้ (อันดับ 1 ป้องกัน IP กรุงเทพฯ ดึงแผนที่หนี)
  const registeredPos = useMemo(() => {
    const lat = Number(
      shipper?.registered_lat ?? shipper?.base_lat ?? shipper?.lat ?? userData?.lat
    );
    const lng = Number(
      shipper?.registered_lng ?? shipper?.base_lng ?? shipper?.lng ?? userData?.lng
    );
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0) {
      return { lat, lng };
    }
    return null;
  }, [shipper, userData]);

  const effectiveDriverPos = useMemo(() => {
    if (registeredPos && gpsPos) {
      const diffKm = calcHaversineKm(registeredPos.lat, registeredPos.lng, gpsPos.lat, gpsPos.lng);
      if (diffKm !== null && diffKm <= 80) return gpsPos;
      return registeredPos;
    }
    return registeredPos || gpsPos;
  }, [registeredPos, gpsPos]);

  // ดึงร้านค้าใกล้ฉันจากเส้นเดียวกับหน้า /shop ตามพิกัดลงทะเบียนและรัศมีที่ Admin กำหนด
  useEffect(() => {
    if (!effectiveDriverPos?.lat || !effectiveDriverPos?.lng) return;
    let active = true;
    (async () => {
      try {
        const qs = new URLSearchParams({
          lat: String(effectiveDriverPos.lat),
          lng: String(effectiveDriverPos.lng),
          radius_km: String(adminAssignedRadiusKm),
        });
        if (accountId) qs.set("account_id", String(accountId));

        const res = await fetch(`${API_BASE}/api/shops/nearby?${qs.toString()}`);
        if (!res.ok) return;
        const d = await res.json();
        if (!active || !d.success) return;

        const list = Array.isArray(d.items)
          ? d.items
          : Array.isArray(d.shops)
          ? d.shops
          : [];
        setNearbyShops(list);
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, [effectiveDriverPos, adminAssignedRadiusKm, accountId]);

  const loadBoard = useCallback(async () => {
    if (!accountId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/shipper/jobs/board?account_id=${encodeURIComponent(
          accountId
        )}&category=${activeCategory}`
      );
      if (!res.ok) return;
      const d = await res.json();
      if (d.success) {
        setShipper(d.shipper || null);
        setCompliance(
          d.compliance || { can_accept_jobs: false, blockers: [], warnings: [] }
        );
        setActiveJobs(Array.isArray(d.active_jobs) ? d.active_jobs : []);
        setOpenJobs(Array.isArray(d.open_jobs) ? d.open_jobs : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [accountId, activeCategory]);

  const loadHistory = useCallback(async () => {
    if (!accountId) return;
    try {
      const res = await fetch(
        `${API_BASE}/api/shipper/jobs/history?account_id=${encodeURIComponent(accountId)}`
      );
      if (!res.ok) return;
      const d = await res.json();
      if (d.success) setHistory(Array.isArray(d.history) ? d.history : []);
    } catch {
      // ignore
    }
  }, [accountId]);

  useEffect(() => {
    loadBoard();
    const timer = setInterval(loadBoard, 12000);
    return () => clearInterval(timer);
  }, [loadBoard]);

  useEffect(() => {
    if (tab === "HISTORY") loadHistory();
  }, [tab, loadHistory]);

  const filteredOpenJobs = useMemo(() => {
    return (openJobs || [])
      .map((job) => {
        const distFromDriverKm = effectiveDriverPos
          ? calcHaversineKm(
              effectiveDriverPos.lat,
              effectiveDriverPos.lng,
              job.pickup_lat,
              job.pickup_lng
            )
          : null;
        const routeKm = Number((Number(job.distance_meters || 0) / 1000).toFixed(2));
        return {
          ...job,
          distFromDriverKm,
          routeKm,
        };
      })
      .filter((job) => {
        if (job.distFromDriverKm === null) return true;
        return job.distFromDriverKm <= adminAssignedRadiusKm;
      });
  }, [openJobs, effectiveDriverPos, adminAssignedRadiusKm]);


  useEffect(() => {
    if (!filteredOpenJobs.length) return;
    const newest = filteredOpenJobs[0];
    if (!announcedJobIdsRef.current.has(newest.job_id)) {
      announcedJobIdsRef.current.add(newest.job_id);
      setFloatingAlertJob(newest);
      if (!selectedMapJob) setSelectedMapJob(newest);

      const storeName = newest.pickup_name || "ร้านค้าในพื้นที่";
      const distanceKm = newest.routeKm > 0 ? newest.routeKm : newest.distFromDriverKm || 1;
      const totalOrderPrice =
        Number(newest.item_collateral_amount || 0) +
        Number(newest.delivery_fee || newest.shipper_net_earning || 0);
      const netIncome = Number(newest.shipper_net_earning || 0);

      speakFromSystem(
        "SHIPPER_NEW_JOB_ALERT",
        {
          shop_name: storeName,
          distance_km: distanceKm,
          total_price: totalOrderPrice,
          net_earning: netIncome,
        },
        `มีงานใหม่เข้ามาครับ จากร้าน ${storeName} ระยะทาง ${distanceKm} กิโลเมตร ราคางานรวม ${totalOrderPrice} บาท รายได้สุทธิของคุณ ${netIncome} บาทครับ`
      );
    }
  }, [filteredOpenJobs, selectedMapJob, speakFromSystem]);

  useEffect(() => {
    if (!activeJobs.length || !navigator.geolocation) return;
    const pushGPS = () => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setGpsPos({ lat, lng });
          activeJobs.forEach((job) => {
            fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/live-location`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ role: "SHIPPER", lat, lng }),
            }).catch(() => {});
          });
        },
        () => {}
      );
    };
    pushGPS();
    const timer = setInterval(pushGPS, 15000);
    return () => clearInterval(timer);
  }, [activeJobs]);

  const hasOngoingJob = activeJobs.length > 0;

  const handleAcceptJob = async (job) => {
    if (hasOngoingJob) {
      const warn =
        "คุณยังมีงานที่กำลังจัดส่งค้างอยู่ครับ กรุณาส่งมอบงานเดิมให้สำเร็จก่อนรับงานใหม่ครับ";
      speakFromSystem("SHIPPER_ACTIVE_JOB_LOCK", {}, warn);
      return alert(warn);
    }

    if (!compliance.can_accept_jobs) {
      return alert(compliance.blockers?.[0] || "ไม่สามารถรับงานได้ในขณะนี้");
    }

    const col = Number(job.item_collateral_amount || 0);
    const net = Number(job.shipper_net_earning || 0);
    const confirmText =
      `ยืนยันรับงาน #${job.job_no} จากร้าน ${job.pickup_name}?\n` +
      `• ระบบจะกันเงินประกันเท่าราคาสินค้า: ฿${col.toLocaleString()} จาก Wallet\n` +
      `• เมื่อส่งมอบสำเร็จ: คืนเงินประกัน ฿${col.toLocaleString()} + รับรายได้ ฿${net.toLocaleString()} เข้ากระเป๋าทันที\n` +
      `• ข้อมูลโปรไฟล์และรถของคุณจะส่งให้ร้านค้าตรวจสอบทันที`;

    if (!window.confirm(confirmText)) return;

    setBusyJobId(job.job_id);
    try {
      const distToShopKm = effectiveDriverPos
        ? calcHaversineKm(
            effectiveDriverPos.lat,
            effectiveDriverPos.lng,
            job.pickup_lat,
            job.pickup_lng
          )
        : null;

      const res = await fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account_id: accountId,
          driver_lat: effectiveDriverPos?.lat || null,
          driver_lng: effectiveDriverPos?.lng || null,
          distance_to_pickup_km: distToShopKm,
        }),
      });
      const d = await res.json();
      if (!res.ok || !d.success) {
        alert(d.message || "ไม่สามารถรับงานได้");
        return;
      }

      setFloatingAlertJob(null);
      setOpenQrJobId(String(job.job_id));
      speakFromSystem(
        "SHIPPER_JOB_ACCEPTED",
        {
          shop_name: job.pickup_name || "",
          collateral_amount: col,
        },
        `รับงานสำเร็จครับ ระบบหักเงินค้ำประกันสินค้า ${col} บาท และส่งข้อมูลโปรไฟล์กับทะเบียนรถของคุณให้ร้าน ${job.pickup_name} เรียบร้อยแล้วครับ`
      );
      alert(d.message || "รับงานสำเร็จ! ส่งข้อมูลโปรไฟล์และรถให้ร้านค้าแล้ว");
      loadBoard();
    } finally {
      setBusyJobId("");
    }
  };

  const handleShipperPickupPhoto = async (job, file) => {
    if (!file) return;
    setUploadingKey(`pickup-${job.job_id}`);
    try {
      const blob = await compressImageToBlob(file, { maxSide: 900, quality: 0.78 });
      const url = await uploadToR2(blob, "shipper/pickup", `pickup-${job.job_no}`);
      const res = await fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/shipper-pickup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_id: accountId, shipper_pickup_photo_url: url }),
      });
      const d = await res.json();
      alert(d.message || "บันทึกภาพรับสินค้าแล้ว");
      loadBoard();
    } catch (err) {
      alert("อัปโหลดไม่สำเร็จ: " + (err.message || ""));
    } finally {
      setUploadingKey("");
    }
  };

  const handleDropOffPhoto = async (job, file) => {
    if (!file) return;
    const note = window.prompt(
      "ระบุจุดที่วางสินค้า (เช่น แขวนไว้หน้าประตูรั้ว):",
      "วางสินค้าไว้ตามจุดที่ลูกค้าแจ้ง"
    );
    if (note === null) return;
    setUploadingKey(`dropoff-${job.job_id}`);
    try {
      const blob = await compressImageToBlob(file, { maxSide: 900, quality: 0.78 });
      const url = await uploadToR2(blob, "shipper/dropoff", `dropoff-${job.job_no}`);
      const res = await fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/drop-off`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account_id: accountId,
          dropoff_photo_url: url,
          dropoff_note: note,
        }),
      });
      const d = await res.json();
      alert(d.message || "ส่งภาพวางสินค้าแล้ว");
      loadBoard();
    } catch (err) {
      alert("อัปโหลดไม่สำเร็จ: " + (err.message || ""));
    } finally {
      setUploadingKey("");
    }
  };

  const handleCompleteJob = async (job) => {
    if (!window.confirm(`ยืนยันส่งมอบสินค้างาน #${job.job_no} ถึงมือลูกค้าเรียบร้อยแล้ว?`))
      return;
    setBusyJobId(job.job_id);
    try {
      const res = await fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_id: accountId }),
      });
      const d = await res.json();
      if (d.success) {
        const col = Number(job.item_collateral_amount || 0);
        const net = Number(job.shipper_net_earning || 0);
        speakFromSystem(
          "SHIPPER_JOB_COMPLETED",
          {
            collateral_amount: col,
            net_earning: net,
          },
          `ส่งมอบงานสำเร็จครับ ระบบคืนเงินประกันสินค้า ${col} บาท และโอนรายได้ค่าส่ง ${net} บาท เข้ากระเป๋าเงินของคุณเรียบร้อยแล้วครับ`
        );
      }
      alert(d.message || "ดำเนินการสำเร็จ");
      loadBoard();
    } finally {
      setBusyJobId("");
    }
  };

  const handleCancelJob = async (job) => {
    const reason = window.prompt(
      "ระบุเหตุผลยกเลิกงาน (ยกเลิกครบ 3 ครั้ง/เดือน ถูกระงับสิทธิ์ 1 เดือน):"
    );
    if (!reason) return;
    setBusyJobId(job.job_id);
    try {
      const res = await fetch(`${API_BASE}/api/shipper/jobs/${job.job_id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_id: accountId, reason }),
      });
      const d = await res.json();
      alert(d.message || "ยกเลิกงานแล้ว");
      loadBoard();
    } finally {
      setBusyJobId("");
    }
  };

  const focusShop = nearbyShops[0] || null;
  const mapFocusJob = selectedMapJob || filteredOpenJobs[0] || activeJobs[0] || null;
  const mapCenterLat =
    mapFocusJob?.pickup_lat ||
    effectiveDriverPos?.lat ||
    focusShop?.lat ||
    16.419;
  const mapCenterLng =
    mapFocusJob?.pickup_lng ||
    effectiveDriverPos?.lng ||
    focusShop?.lng ||
    101.156;

  return (
    <div className="min-h-screen bg-slate-100 pt-20 pb-36">
      <TopNavbar />

      {floatingAlertJob && !hasOngoingJob && (
        <div className="fixed top-20 left-3 right-3 z-40 max-w-2xl mx-auto">
          <div className="rounded-2xl bg-slate-950/95 text-white border-2 border-emerald-400 shadow-2xl p-3.5 backdrop-blur-md">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300">
                  <BellRing size={18} />
                </span>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black text-emerald-400">
                      งานใหม่เข้าใกล้คุณ! #{floatingAlertJob.job_no}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-extrabold">
                      {formatMinutesAgo(floatingAlertJob.created_at, nowTs)}
                    </span>
                  </div>
                  <div className="text-sm font-black text-white mt-0.5">
                    ร้าน: {floatingAlertJob.pickup_name}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">
                    ระยะทาง {floatingAlertJob.routeKm} กม. • ราคางาน ฿
                    {(
                      Number(floatingAlertJob.item_collateral_amount || 0) +
                      Number(floatingAlertJob.shipper_net_earning || 0)
                    ).toLocaleString()}{" "}
                    •{" "}
                    <strong className="text-emerald-400">
                      รายได้ของคุณ ฿{Number(floatingAlertJob.shipper_net_earning || 0).toLocaleString()}
                    </strong>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setFloatingAlertJob(null)}
                className="text-xs text-slate-400 hover:text-white px-2 py-1"
              >
                ปิด
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 mt-3 pt-2.5 border-t border-slate-800">
              <button
                type="button"
                onClick={() =>
                  speakFromSystem(
                    "SHIPPER_NEW_JOB_ALERT",
                    {
                      shop_name: floatingAlertJob.pickup_name || "",
                      distance_km: floatingAlertJob.routeKm,
                      total_price:
                        Number(floatingAlertJob.item_collateral_amount || 0) +
                        Number(floatingAlertJob.shipper_net_earning || 0),
                      net_earning: Number(floatingAlertJob.shipper_net_earning || 0),
                    },
                    `งานจากร้าน ${floatingAlertJob.pickup_name} ระยะทาง ${
                      floatingAlertJob.routeKm
                    } กิโลเมตร รายได้สุทธิ ${Number(
                      floatingAlertJob.shipper_net_earning || 0
                    )} บาทครับ`
                  )
                }
                className="px-3 py-1.5 rounded-xl bg-slate-800 text-emerald-300 border border-emerald-500/40 text-xs font-extrabold flex items-center gap-1"
              >
                <Volume2 size={14} /> ฟังเสียง AI
              </button>
              <button
                type="button"
                disabled={busyJobId === floatingAlertJob.job_id}
                onClick={() => handleAcceptJob(floatingAlertJob)}
                className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black"
              >
                {busyJobId === floatingAlertJob.job_id ? "กำลังรับงาน..." : "กดรับงานทันที"}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-4xl mx-auto px-4 space-y-4">
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 text-white rounded-2xl p-4 shadow-lg flex items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-black flex items-center gap-2">
              <Truck className="text-emerald-400" size={20} /> กระดานรับงาน บ้านเรา Shipper
            </h1>
            {shipper ? (
              <div className="text-[11px] text-slate-300 mt-1 flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-white/10 font-bold text-emerald-300">
                  {shipper.shipper_code}
                </span>
                <span className="text-amber-400 flex items-center gap-0.5 font-bold">
                  <Star size={11} fill="currentColor" /> {shipper.rating_avg || "5.00"}
                </span>
                <span>• ร้องเรียน {shipper.complaint_count || 0}/3</span>
                <span>• ยกเลิกเดือนนี้ {shipper.monthly_cancel_count || 0}/3</span>
              </div>
            ) : (
              <div className="text-[11px] text-amber-300 mt-0.5">ยังไม่ได้ลงทะเบียน Shipper</div>
            )}
          </div>
          <button
            type="button"
            onClick={loadBoard}
            className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
            title="รีเฟรชงานใหม่"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        {hasOngoingJob && (
          <div className="bg-amber-950 text-amber-100 border border-amber-500/60 rounded-2xl p-3.5 text-xs flex items-center justify-between gap-2 shadow">
            <div className="flex items-center gap-2">
              <ShieldAlert size={18} className="text-amber-400 shrink-0" />
              <span>
                <strong>ติดงานกำลังจัดส่ง ({activeJobs.length} งาน):</strong> ระบบล็อกปุ่มรับงานใหม่ชั่วคราว จนกว่าคุณจะส่งมอบงานปัจจุบันสำเร็จ
              </span>
            </div>
          </div>
        )}

        {compliance.blockers?.length > 0 && (
          <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 space-y-2">
            <div className="text-xs font-black text-rose-700 flex items-center gap-1.5">
              <ShieldAlert size={16} /> ไม่สามารถกดรับงานได้ในขณะนี้:
            </div>
            {compliance.blockers.map((b, i) => (
              <div key={i} className="text-xs text-rose-800">
                • {b}
              </div>
            ))}
            <button
              type="button"
              onClick={() => navigate("/shipper-register")}
              className="mt-1 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold"
            >
              ไปหน้าลงทะเบียน / ชำระค่าสมัคร / อัปเดตเอกสาร
            </button>
          </div>
        )}

        {compliance.warnings?.length > 0 && (
          <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3 text-xs text-amber-900 space-y-1">
            <div className="font-black flex items-center gap-1.5">
              <AlertTriangle size={15} className="text-amber-600" /> แจ้งเตือนเอกสารใกล้หมดอายุ:
            </div>
            {compliance.warnings.map((w, i) => (
              <div key={i}>• {w}</div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setTab("BOARD")}
            className={`py-2.5 rounded-xl text-xs font-extrabold ${
              tab === "BOARD"
                ? "bg-emerald-600 text-white shadow"
                : "bg-white border text-slate-600"
            }`}
          >
            กระดานรับงาน ({filteredOpenJobs.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("HISTORY")}
            className={`py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 ${
              tab === "HISTORY"
                ? "bg-emerald-600 text-white shadow"
                : "bg-white border text-slate-600"
            }`}
          >
            <History size={14} /> ประวัติรับงาน & คะแนน
          </button>
        </div>

        {tab === "BOARD" ? (
          <>
            {visibleCategories.length > 1 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {visibleCategories.map((c) => {
                  const Icon = c.icon;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategory(c.id)}
                      className={`p-2.5 rounded-xl border text-[11px] font-extrabold flex items-center justify-center gap-1.5 ${
                        activeCategory === c.id
                          ? "bg-slate-900 text-white border-slate-900 shadow"
                          : "bg-white text-slate-600 border-slate-200"
                      }`}
                    >
                      <Icon size={15} />
                      {c.label}
                    </button>
                  );
                })}
              </div>
            )}

            {activeJobs.map((job) => {
              const qrExpanded = openQrJobId === String(job.job_id);
              return (
                <div
                  key={job.job_id}
                  className="bg-emerald-50 border-2 border-emerald-500 rounded-2xl p-4 space-y-3 shadow"
                >
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-black text-emerald-900">
                      งานที่กำลังจัดส่ง #{job.job_no} ({job.status})
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-amber-300 text-xs font-black tracking-widest">
                      รหัสรับงาน: {job.pickup_verify_code}
                    </span>
                  </div>

                  {extraSlots.shopQrComponent ? (
                    extraSlots.shopQrComponent({ job, shipper })
                  ) : (
                    <ShopPickupQrPlugSlot
                      job={job}
                      shipper={shipper}
                      isOpen={qrExpanded}
                      onToggle={() =>
                        setOpenQrJobId((prev) =>
                          prev === String(job.job_id) ? "" : String(job.job_id)
                        )
                      }
                    />
                  )}

                  <div className="rounded-xl bg-white border border-emerald-300 p-3 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs text-slate-800">
                      <ShieldCheck size={18} className="text-emerald-600 shrink-0" />
                      <div>
                        <div className="font-black text-emerald-900">
                          ส่งโปรไฟล์ & ข้อมูลรถให้ร้าน {job.pickup_name} ตรวจสอบแล้ว
                        </div>
                        <div className="text-[11px] text-slate-600">
                          เงินค้ำประกันสินค้า ฿
                          {Number(job.item_collateral_amount || 0).toLocaleString()} ถูกกันไว้ในระบบ (คืนทันทีเมื่อส่งมอบสำเร็จ)
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                        job.shop_verified_shipper
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {job.shop_verified_shipper
                        ? "ร้านค้า Checked ยืนยันตัวตนแล้ว"
                        : "รอร้านค้า Checked หน้าร้าน"}
                    </span>
                  </div>

                  <div className="text-xs space-y-1 text-slate-800">
                    <div>
                      <strong>จุดรับ:</strong> {job.pickup_name} ({job.pickup_address})
                    </div>
                    <div>
                      <strong>จุดส่ง:</strong> {job.dropoff_name} ({job.dropoff_address})
                    </div>
                    <div className="text-emerald-800 font-bold">
                      ระยะทาง: {(Number(job.distance_meters || 0) / 1000).toFixed(2)} กม. • รายได้ค่าส่งสุทธิ: ฿
                      {Number(job.shipper_net_earning || 0).toLocaleString()}
                    </div>
                  </div>

                  {job.dropoff_lat && job.dropoff_lng && (
                    <div className="space-y-1.5">
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setMapType((m) => (m === "m" ? "k" : "m"))}
                          className="px-2.5 py-1 rounded-lg bg-white border text-[11px] font-bold flex items-center gap-1"
                        >
                          <Layers size={12} />{" "}
                          {mapType === "m" ? "สลับเป็นดาวเทียม" : "สลับเป็นแผนที่ถนน"}
                        </button>
                      </div>
                      <iframe
                        title={`map-${job.job_id}`}
                        className="w-full h-44 rounded-xl border"
                        src={`https://maps.google.com/maps?q=${job.dropoff_lat},${job.dropoff_lng}&t=${mapType}&z=15&output=embed`}
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {!job.shipper_pickup_photo_url ? (
                      <label className="cursor-pointer py-2.5 px-3 rounded-xl bg-sky-600 text-white font-extrabold text-xs flex items-center justify-center gap-1.5">
                        {uploadingKey === `pickup-${job.job_id}` ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Camera size={14} />
                        )}
                        ถ่ายรูปรับสินค้าจากร้าน (ยืนยันการรับของ)
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={(e) => handleShipperPickupPhoto(job, e.target.files?.[0])}
                        />
                      </label>
                    ) : (
                      <label className="cursor-pointer py-2.5 px-3 rounded-xl bg-amber-600 text-white font-extrabold text-xs flex items-center justify-center gap-1.5">
                        {uploadingKey === `dropoff-${job.job_id}` ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Clock size={14} />
                        )}
                        วางสินค้า + ถ่ายรูป (นับถอยหลังรับอัตโนมัติ)
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={(e) => handleDropOffPhoto(job, e.target.files?.[0])}
                        />
                      </label>
                    )}

                    <button
                      type="button"
                      disabled={busyJobId === job.job_id}
                      onClick={() => handleCompleteJob(job)}
                      className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 size={14} /> ส่งมอบสำเร็จ (คืนเงินประกัน + รับค่าส่ง)
                    </button>
                  </div>

                  {job.status === "ACCEPTED" && (
                    <button
                      type="button"
                      disabled={busyJobId === job.job_id}
                      onClick={() => handleCancelJob(job)}
                      className="w-full py-2 rounded-xl bg-rose-100 text-rose-700 font-bold text-xs flex items-center justify-center gap-1"
                    >
                      <XCircle size={13} /> ยกเลิกงาน (มีผลต่อโควต้ายกเลิกรายเดือน)
                    </button>
                  )}
                </div>
              );
            })}

            {/* รัศมีที่ Admin กำหนด (คนขับปรับเองไม่ได้) + สลับมุมมองแผนที่ถนน / รายการ */}
            <div className="bg-white border border-slate-200 rounded-2xl p-3 shadow-xs space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-black text-slate-800">
                  <Navigation size={14} className="text-emerald-600 shrink-0" />
                  <span>
                    รัศมีรับงานพื้นที่ของคุณ:{" "}
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black">
                      ไม่เกิน {adminAssignedRadiusKm} กม.
                    </span>
                  </span>
                </div>

                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setViewMode("MAP")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-1 ${
                      viewMode === "MAP" ? "bg-slate-900 text-white" : "text-slate-600"
                    }`}
                  >
                    <MapIcon size={12} /> แผนที่ถนน
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("LIST")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold flex items-center gap-1 ${
                      viewMode === "LIST" ? "bg-slate-900 text-white" : "text-slate-600"
                    }`}
                  >
                    <ListIcon size={12} /> รายการ
                  </button>
                </div>
              </div>

              <div className="text-[11px] text-slate-500">
                * รัศมีรับงานกำหนดโดยผู้ดูแลระบบตามความหนาแน่นของร้านค้าและจำนวนคนขับในพื้นที่ เพื่อรักษาคุณภาพและความสดใหม่ของอาหารและเครื่องดื่ม
              </div>
            </div>

                    
                    {viewMode === "MAP" && (
  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
    <div className="p-3 bg-slate-900 text-white flex items-center justify-between gap-2">
      <span className="text-xs font-extrabold">
        แผนที่ถนนโซนรับงาน (รัศมี {adminAssignedRadiusKm} กม. • {filteredOpenJobs.length} งาน • {nearbyShops.length} ร้าน)
      </span>
      <button
        type="button"
        onClick={() => setMapType((m) => (m === "m" ? "k" : "m"))}
        className="px-2.5 py-1 rounded-lg bg-white/10 text-[11px] font-bold flex items-center gap-1"
      >
        <Layers size={12} /> {mapType === "m" ? "สลับเป็นดาวเทียม" : "สลับเป็นแผนที่ถนน"}
      </button>
    </div>

    <div className="relative w-full h-72 border-b bg-slate-200 overflow-hidden">
      <iframe
        title="shipper-jobs-radar-map"
        className="w-full h-full"
        src={`https://maps.google.com/maps?q=${mapCenterLat},${mapCenterLng}&t=${mapType}&z=15&output=embed`}
      />

      {nearbyShops.length > 0 && (
        <div className="absolute bottom-2.5 left-2.5 right-2.5 z-10 flex items-center gap-2 overflow-x-auto pb-1">
          {nearbyShops.map((shop) => {
            const shopImg =
              shop.cover_image_url ||
              shop.logo_url ||
              (Array.isArray(shop.gallery_urls) ? shop.gallery_urls[0] : "") ||
              "";
            const isSelected = String(focusShop?.shop_id) === String(shop.shop_id);

            return (
              <button
                key={shop.shop_id}
                type="button"
                onClick={() =>
                  setSelectedMapJob({
                    job_id: `shop-${shop.shop_id}`,
                    pickup_name: shop.shop_name,
                    pickup_lat: shop.lat,
                    pickup_lng: shop.lng,
                  })
                }
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-left shrink-0 backdrop-blur-md shadow-lg transition ${
                  isSelected
                    ? "bg-emerald-950/95 text-white border-emerald-400"
                    : "bg-white/95 text-slate-900 border-slate-200 hover:bg-white"
                }`}
              >
                {shopImg ? (
                  <img
                    src={shopImg}
                    alt={shop.shop_name}
                    className="w-10 h-10 rounded-lg object-cover border border-white/40 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Store size={16} />
                  </div>
                )}

                <div className="min-w-0">
                  <div className="text-[11px] font-black truncate max-w-[140px]">
                    {shop.shop_name}
                  </div>
                  <div
                    className={`text-[10px] font-bold ${
                      isSelected ? "text-emerald-300" : "text-emerald-700"
                    }`}
                  >
                    {shop.distance_km != null ? `${shop.distance_km} กม.` : "โซนนี้"} •{" "}
                    {Number(shop.product_count || 0)} เมนู
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>

    {filteredOpenJobs.length > 0 && (
      <div className="p-3 bg-slate-50 flex items-center gap-2 overflow-x-auto">
        {filteredOpenJobs.map((job) => {
          const active = mapFocusJob?.job_id === job.job_id;
          return (
            <button
              key={job.job_id}
              type="button"
              onClick={() => setSelectedMapJob(job)}
              className={`px-3 py-2 rounded-xl border text-left shrink-0 transition ${
                active
                  ? "bg-emerald-600 text-white border-emerald-600 shadow"
                  : "bg-white text-slate-800 border-slate-200"
              }`}
            >
              <div className="text-xs font-black">{job.pickup_name}</div>
              <div
                className={`text-[10px] font-bold ${
                  active ? "text-emerald-100" : "text-slate-500"
                }`}
              >
                {job.routeKm} กม. • รับ ฿
                {Number(job.shipper_net_earning || 0).toLocaleString()} •{" "}
                {formatMinutesAgo(job.created_at, nowTs)}
              </div>
            </button>
          );
        })}
      </div>
    )}
  </div>
)}

            {/* ร้านค้าใกล้ฉันในโซนรับงาน (ดึงจาก /api/shops/nearby ตามพิกัดลงทะเบียน & รัศมีที่ Admin กำหนด) */}
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-black text-slate-900">
                  <Store size={15} className="text-emerald-600" />
                  <span>
                    ร้านค้าใกล้ฉันในรัศมี {adminAssignedRadiusKm} กม. ({nearbyShops.length} ร้าน)
                  </span>
                </div>
                <span className="text-[11px] font-bold text-emerald-700">
                  พิกัดที่ลงทะเบียน
                </span>
              </div>

              {nearbyShops.length === 0 ? (
                <div className="text-xs text-slate-400 py-2">
                  ไม่พบร้านค้าที่อนุมัติแล้วในรัศมี {adminAssignedRadiusKm} กม.
                </div>
              ) : (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {nearbyShops.map((shop) => (
                    <div
                      key={shop.shop_id}
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 shrink-0 min-w-[180px]"
                    >
                      <div className="text-xs font-black text-slate-900 truncate">
                        {shop.shop_name}
                      </div>
                      <div className="text-[10px] text-slate-600 mt-0.5">
                        {shop.shop_type_name || "ร้านค้า"}
                        {shop.distance_km != null ? ` • ห่าง ${shop.distance_km} กม.` : ""}
                      </div>
                      <div className="text-[10px] font-bold text-emerald-700 mt-0.5">
                        เมนูพร้อมขาย {Number(shop.product_count || 0)} รายการ
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3">
              {filteredOpenJobs.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-400">
                  ยังไม่มีงานใหม่ในรัศมี {adminAssignedRadiusKm} กม. ที่ผู้ดูแลระบบกำหนด ลองกดรีเฟรชด้านบน
                </div>
              ) : (
                filteredOpenJobs.map((job) => {
                  const collateral = Number(job.item_collateral_amount || 0);
                  const netEarning = Number(job.shipper_net_earning || 0);
                  const totalJobPrice = collateral + netEarning;
                  const disabledAccept =
                    hasOngoingJob || !compliance.can_accept_jobs || busyJobId === job.job_id;

                  return (
                    <div
                      key={job.job_id}
                      className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-black text-slate-900">
                              #{job.job_no} {job.preferred_shipper_id ? "⭐ งานเรียกตรง" : ""}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold">
                              {formatMinutesAgo(job.created_at, nowTs)}
                            </span>
                          </div>
                          <div className="text-sm font-black text-slate-900 mt-1">
                            ร้าน: {job.pickup_name}
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-xs text-slate-500">
                            ราคางาน ฿{totalJobPrice.toLocaleString()}
                          </div>
                          <div className="text-base font-black text-emerald-700">
                            รายได้ ฿{netEarning.toLocaleString()}
                          </div>
                        </div>
                      </div>

                      <div className="text-xs text-slate-600 space-y-1 bg-slate-50 rounded-xl p-2.5">
                        <div className="flex items-start gap-1.5">
                          <MapPin size={13} className="text-emerald-600 shrink-0 mt-0.5" />
                          <span>
                            <strong>รับที่ร้าน:</strong> {job.pickup_address}
                            {job.distFromDriverKm !== null
                              ? ` (ห่างคุณ ${job.distFromDriverKm} กม.)`
                              : ""}
                          </span>
                        </div>
                        <div className="flex items-start gap-1.5">
                          <MapPin size={13} className="text-rose-600 shrink-0 mt-0.5" />
                          <span>
                            <strong>ส่งลูกค้า:</strong> {job.dropoff_name} • {job.dropoff_address}{" "}
                            (ระยะส่ง {job.routeKm} กม.)
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-slate-100">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-700">
                          <Wallet size={13} />
                          <span>
                            หักเงินค้ำประกันสินค้า: ฿{collateral.toLocaleString()} (คืนเมื่อส่งสำเร็จ)
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              speakFromSystem(
                                "SHIPPER_NEW_JOB_ALERT",
                                {
                                  shop_name: job.pickup_name || "",
                                  distance_km: job.routeKm,
                                  total_price: totalJobPrice,
                                  net_earning: netEarning,
                                },
                                `งานจากร้าน ${job.pickup_name} ระยะทาง ${job.routeKm} กิโลเมตร ราคางาน ${totalJobPrice} บาท รายได้ของคุณ ${netEarning} บาทครับ`
                              )
                            }
                            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                            title="ให้ AI อ่านรายละเอียดงาน"
                          >
                            <Volume2 size={15} />
                          </button>

                          <button
                            type="button"
                            disabled={disabledAccept}
                            onClick={() => handleAcceptJob(job)}
                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-extrabold"
                          >
                            {hasOngoingJob
                              ? "ติดงานเก่าอยู่"
                              : busyJobId === job.job_id
                              ? "กำลังรับงาน..."
                              : "กดรับงาน"}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        ) : (
          <div className="space-y-2.5">
            {history.length === 0 ? (
              <div className="bg-white border rounded-2xl p-8 text-center text-xs text-slate-400">
                ยังไม่มีประวัติการรับงาน
              </div>
            ) : (
              history.map((h) => (
                <div
                  key={h.job_id}
                  className="bg-white border border-slate-200 rounded-2xl p-3.5 text-xs space-y-1"
                >
                  <div className="flex justify-between font-black text-slate-900">
                    <span>
                      #{h.job_no} ({h.status})
                    </span>
                    <span className="text-emerald-700">
                      +฿{Number(h.shipper_net_earning || 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-slate-600">
                    {h.pickup_name} → {h.dropoff_name}
                  </div>
                  {h.rating && (
                    <div className="text-amber-600 font-bold">
                      คะแนนจากลูกค้า: {"⭐".repeat(h.rating)}{" "}
                      {h.review_comment ? `• "${h.review_comment}"` : ""}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <BottomNavbar />
    </div>
  );
}