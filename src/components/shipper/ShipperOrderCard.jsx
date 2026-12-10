import React from "react";
import { MapPin, Volume2, Navigation, Wallet, Utensils } from "lucide-react";

export default function ShipperOrderCard({
  job,
  timeAgoText,
  disabledAccept,
  hasOngoingJob,
  isBusy,
  onFocusRoute,
  onSpeak,
  onAccept,
}) {
  const collateral = Number(job.item_collateral_amount || 0);
  const netEarning = Number(job.shipper_net_earning || 0);

  return (
    <div
      onClick={() => onFocusRoute?.(job)}
      className="cursor-pointer bg-white border border-slate-200 hover:border-emerald-500 rounded-2xl p-3.5 shadow-xs transition space-y-3"
    >
      {/* หัวการ์ด: ประเภทงาน + เวลาที่รอ */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-black">
            <Utensils size={11} /> ส่งอาหาร #{job.job_no}
          </span>
          {job.preferred_shipper_id && (
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black">
              ⭐ งานเรียกตรง
            </span>
          )}
        </div>
        <span className="text-[10px] font-extrabold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
          {timeAgoText}
        </span>
      </div>

      {/* เนื้อหาหลัก: เส้นทางซ้าย + ตัวเลขเงินขวา */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
        {/* ซ้าย: จุดรับ -> จุดส่ง */}
        <div className="sm:col-span-7 flex flex-col justify-center space-y-2.5 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
          <div className="flex items-start gap-2">
            <span className="mt-1 w-3 h-3 rounded-full border-2 border-emerald-600 bg-white shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-black text-slate-900 truncate">
                {job.pickup_name}
              </div>
              <div className="text-[11px] text-slate-500 line-clamp-1">
                {job.pickup_address}
                {job.distFromDriverKm != null ? ` • ห่าง ${job.distFromDriverKm} กม.` : ""}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <MapPin size={13} className="text-rose-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-xs font-black text-slate-900 truncate">
                {job.dropoff_name}
              </div>
              <div className="text-[11px] text-slate-500 line-clamp-1">
                {job.dropoff_address} • ระยะส่ง {job.routeKm} กม.
              </div>
            </div>
          </div>
        </div>

        {/* ขวา: เงินค้ำประกัน + รายรับสุทธิ */}
        <div className="sm:col-span-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-1.5 border border-slate-100 text-xs">
            <span className="text-slate-600 font-bold flex items-center gap-1">
              <Wallet size={12} className="text-amber-600" /> ค้ำประกัน
            </span>
            <span className="font-black text-slate-900">฿{collateral.toLocaleString()}</span>
          </div>

          <div className="flex items-center justify-between bg-emerald-50 rounded-xl px-3 py-2 border border-emerald-200">
            <span className="text-xs font-extrabold text-emerald-800">รายรับสุทธิ</span>
            <span className="text-lg font-black text-emerald-700">
              ฿{netEarning.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* ปุ่มด้านล่าง */}
      <div
        className="flex items-center gap-2 pt-1"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => onFocusRoute?.(job)}
          className="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-extrabold flex items-center gap-1"
        >
          <Navigation size={13} /> ดูเส้นทาง
        </button>

        <button
          type="button"
          onClick={() => onSpeak?.(job)}
          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
          title="ฟังเสียง AI อ่านงาน"
        >
          <Volume2 size={15} />
        </button>

        <button
          type="button"
          disabled={disabledAccept}
          onClick={() => onAccept?.(job)}
          className="flex-1 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-300 text-white text-xs font-black shadow-xs transition"
        >
          {hasOngoingJob
            ? "ติดงานเดิมอยู่"
            : isBusy
            ? "กำลังรับงาน..."
            : "รับงานนี้"}
        </button>
      </div>
    </div>
  );
}