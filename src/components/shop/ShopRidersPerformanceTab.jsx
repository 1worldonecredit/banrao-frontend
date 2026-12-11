import React, { useEffect, useState } from "react";
import {
  Truck,
  Heart,
  Star,
  CheckCircle2,
  User,
  Ban,
  RefreshCw,
} from "lucide-react";
import ThaiDateTimePicker from "./ThaiDateTimePicker";

const API_BASE = `${import.meta.env.VITE_API_URL || "https://api.banrao.life"}/api`;
const BKK_TZ = "Asia/Bangkok";

function getBangkokTodayStr() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BKK_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value || "2026";
  const m = parts.find((p) => p.type === "month")?.value || "01";
  const d = parts.find((p) => p.type === "day")?.value || "01";
  return `${y}-${m}-${d}`;
}

function formatThaiBuddhistDate(input) {
  if (!input) return "-";
  const raw = String(input).trim();
  const dateObj = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? new Date(`${raw}T00:00:00+07:00`)
    : new Date(raw);
  if (Number.isNaN(dateObj.getTime())) return raw;
  return new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
    timeZone: BKK_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(dateObj);
}

function formatThaiBuddhistDateTime(input) {
  if (!input) return "-";
  const dateObj = new Date(String(input).trim());
  if (Number.isNaN(dateObj.getTime())) return String(input);
  const dPart = formatThaiBuddhistDate(dateObj);
  const tPart = new Intl.DateTimeFormat("th-TH", {
    timeZone: BKK_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(dateObj);
  return `${dPart} ${tPart} น.`;
}

export default function ShopRidersPerformanceTab({ shopId }) {
  const [dateBkk, setDateBkk] = useState(getBangkokTodayStr);
  const [summary, setSummary] = useState({});
  const [riders, setRiders] = useState([]);
  const [completedOrders, setCompletedOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState("");

  const loadDashboard = async () => {
    if (!shopId) return;
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/merchant/delivery-dashboard/${shopId}?date_bkk=${encodeURIComponent(dateBkk)}`
      );
      const data = await res.json();
      if (data.success) {
        setSummary(data.summary || {});
        setRiders(Array.isArray(data.riders) ? data.riders : []);
        setCompletedOrders(Array.isArray(data.completed_orders) ? data.completed_orders : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [shopId, dateBkk]);

  const handleTogglePreference = async (rider, nextRelation) => {
    setBusyKey(`${rider.shipper_account_id}-${nextRelation}`);
    try {
      const res = await fetch(`${API_BASE}/merchant/preferred-rider`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shop_id: shopId,
          shipper_account_id: rider.shipper_account_id,
          shipper_id: rider.shipper_id,
          relation_type: nextRelation,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      alert(data.message);
      loadDashboard();
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyKey("");
    }
  };

  const handleRateOrderRider = async (ord, ratingVal) => {
    try {
      const res = await fetch(`${API_BASE}/merchant/rate-rider`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shop_id: shopId,
          order_id: ord.order_id,
          job_id: ord.job_id,
          shipper_account_id: ord.shipper_account_id,
          rating: ratingVal,
          tags: ratingVal >= 4 ? ["ตรงเวลา", "บริการดี"] : [],
        }),
      });
      const data = await res.json();
      if (data.success) loadDashboard();
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4 text-left">
      {/* แถบเลือกวันที่ พ.ศ. ไทย (ใช้ ThaiDateTimePicker ของระบบ) + รีเฟรช */}
      <div className="flex items-center justify-between gap-2 bg-white p-3 rounded-2xl border border-slate-200 flex-wrap">
        <div className="flex-1 min-w-[210px] max-w-xs">
          <ThaiDateTimePicker
            value={dateBkk}
            onChange={(val) => {
              const onlyDate = String(val || "").slice(0, 10);
              if (onlyDate) setDateBkk(onlyDate);
            }}
            placeholder="เลือกวัน/เดือน/ปี (พ.ศ.)"
          />
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          className="px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> รีเฟรชข้อมูล
        </button>
      </div>

      {/* การ์ดสรุปผลงานจัดส่ง */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-2xl bg-white border border-slate-200">
          <div className="text-[11px] font-bold text-slate-500">
            ส่งสำเร็จ ({formatThaiBuddhistDate(dateBkk)})
          </div>
          <div className="text-xl font-black text-emerald-700 mt-0.5">
            {summary.completed_today || 0} <span className="text-xs font-bold">รายการ</span>
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-white border border-slate-200">
          <div className="text-[11px] font-bold text-slate-500">ส่งตรงเวลา</div>
          <div className="text-xl font-black text-slate-900 mt-0.5">
            {summary.completed_today > 0
              ? `${Math.round(((summary.on_time_today || 0) / summary.completed_today) * 100)}%`
              : "100%"}
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-white border border-slate-200">
          <div className="text-[11px] font-bold text-slate-500">ดาวลูกค้าเฉลี่ย</div>
          <div className="text-xl font-black text-amber-500 mt-0.5 flex items-center gap-1">
            <Star size={16} className="fill-amber-400 text-amber-400" />
            {summary.avg_customer_rating || "5.00"}
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-300">
          <div className="text-[11px] font-bold text-emerald-800">ยอดร้านรอโอนตามรอบ</div>
          <div className="text-xl font-black text-emerald-900 mt-0.5">
            ฿{Number(summary.pending_payout_amount || 0).toLocaleString()}
          </div>
          {summary.next_payout_at && (
            <div className="text-[10px] font-bold text-emerald-700 mt-0.5">
              รอบโอน: {formatThaiBuddhistDateTime(summary.next_payout_at)}
            </div>
          )}
        </div>
      </div>

      {/* ทำเนียบรถที่ส่งให้ร้าน */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2.5">
        <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
          <Truck size={15} className="text-emerald-600" />
          ทำเนียบรถที่ส่งให้ร้าน (ตั้งเป็นรถที่พึงพอใจเพื่อเรียกใช้บริการซ้ำ)
        </div>

        {riders.length === 0 ? (
          <div className="text-xs text-slate-400 py-4 text-center">
            ยังไม่มีประวัติไรเดอร์จัดส่งสำเร็จในร้านนี้
          </div>
        ) : (
          <div className="space-y-2">
            {riders.map((r) => {
              const isPref = r.shop_relation_status === "PREFERRED";
              const isBlocked = r.shop_relation_status === "BLOCKED";
              const onTimePct =
                r.total_shop_deliveries > 0
                  ? Math.round((r.on_time_deliveries / r.total_shop_deliveries) * 100)
                  : 100;

              return (
                <div
                  key={r.shipper_account_id}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 flex-wrap ${
                    isPref
                      ? "bg-rose-50/40 border-rose-300"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {r.shipper_avatar ? (
                      <img
                        src={r.shipper_avatar}
                        alt={r.shipper_name}
                        className="w-11 h-11 rounded-full object-cover border border-slate-300 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 shrink-0">
                        <User size={18} />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                        <span>{r.shipper_name}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px]">
                          {r.license_plate}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5 flex items-center gap-2 flex-wrap">
                        <span>
                          ส่งวันที่เลือก {r.today_shop_deliveries} งาน (รวม {r.total_shop_deliveries} งาน)
                        </span>
                        <span className="text-emerald-700 font-bold">• ตรงเวลา {onTimePct}%</span>
                        <span className="text-amber-600 font-bold">
                          • ⭐ ลูกค้า {r.customer_avg_rating || "5.0"}
                        </span>
                      </div>
                      {r.last_delivered_at && (
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          ส่งล่าสุด: {formatThaiBuddhistDateTime(r.last_delivered_at)}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() =>
                        handleTogglePreference(r, isPref ? "NONE" : "PREFERRED")
                      }
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1 border ${
                        isPref
                          ? "bg-rose-600 text-white border-rose-600"
                          : "bg-white text-rose-700 border-rose-300 hover:bg-rose-50"
                      }`}
                    >
                      <Heart size={12} className={isPref ? "fill-white" : ""} />
                      {isPref ? "รถที่พึงพอใจแล้ว" : "ตั้งเป็นรถพึงพอใจ"}
                    </button>

                    <button
                      type="button"
                      disabled={Boolean(busyKey)}
                      onClick={() =>
                        handleTogglePreference(r, isBlocked ? "NONE" : "BLOCKED")
                      }
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 border ${
                        isBlocked
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white text-slate-500 border-slate-200 hover:text-rose-600"
                      }`}
                      title="งดรับงานชั่วคราว"
                    >
                      <Ban size={12} /> {isBlocked ? "ปลดบล็อก" : "งดรับ"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* รายการออเดอร์ที่ส่งสำเร็จ + รีวิวจากลูกค้า */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2">
        <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
          <CheckCircle2 size={15} className="text-emerald-600" />
          รายการจัดส่งสำเร็จวันที่ {formatThaiBuddhistDate(dateBkk)} ({completedOrders.length} รายการ)
        </div>

        {completedOrders.map((ord) => (
          <div
            key={ord.job_id}
            className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-2 flex-wrap"
          >
            <div>
              <div className="font-black text-slate-900">
                #{ord.order_no} • รถ: {ord.shipper_name} ({ord.license_plate})
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                {ord.completed_at ? `${formatThaiBuddhistDateTime(ord.completed_at)} • ` : ""}
                {Number(ord.delivery_time_diff_minutes || 0) >= 0
                  ? `✅ ส่งก่อนกำหนด ${ord.delivery_time_diff_minutes || 0} นาที`
                  : `⚠️ ส่งช้า ${Math.abs(ord.delivery_time_diff_minutes || 0)} นาที`}
                {ord.customer_review ? ` • ลูกค้ารีวิว: "${ord.customer_review}"` : ""}
              </div>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-[10px] font-bold text-slate-500">ร้านให้ดาว:</span>
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleRateOrderRider(ord, s)}
                >
                  <Star
                    size={14}
                    className={
                      s <= (ord.shop_rating || 0)
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-300"
                    }
                  />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}