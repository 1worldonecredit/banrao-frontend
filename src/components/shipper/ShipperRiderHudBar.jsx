import React from "react";
import { Power, Radio, Wallet, TrendingUp, RefreshCw } from "lucide-react";

const CASH_FILTERS = [
  { label: "ทั้งหมด", value: null },
  { label: "฿500", value: 500 },
  { label: "฿700", value: 700 },
  { label: "มากกว่า ฿1,000", value: 999999 },
];

export default function ShipperRiderHudBar({
  todayEarning = 0,
  walletBalance = 0,
  isOnline = true,
  onToggleOnline,
  maxCashFilter = null,
  onChangeCashFilter,
  radiusKm = 5,
  openJobsCount = 0,
  hasOngoingJob = false,
  loading = false,
  onRefresh,
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm space-y-3">
      {/* แถวบน: รายได้วันนี้ + เครดิตรับงาน + ปุ่มเปิด/งดรับงาน */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-4">
          <div>
            <div className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
              <TrendingUp size={11} className="text-emerald-600" /> รายได้วันนี้
            </div>
            <div className="text-base font-black text-emerald-700 leading-tight">
              ฿{Number(todayEarning || 0).toLocaleString("th-TH", { minimumFractionDigits: 2 })}
            </div>
          </div>

          <div className="h-7 w-px bg-slate-200" />

          <div>
            <div className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
              <Wallet size={11} className="text-sky-600" /> เครดิตรับงาน
            </div>
            <div className="text-base font-black text-slate-900 leading-tight">
              ฿{Number(walletBalance || 0).toLocaleString("th-TH", { minimumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRefresh}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
            title="รีเฟรชงาน"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>

          <button
            type="button"
            onClick={onToggleOnline}
            className={`px-3.5 py-2 rounded-xl text-xs font-black text-white flex items-center gap-1.5 shadow-sm transition ${
              isOnline
                ? "bg-rose-600 hover:bg-rose-700"
                : "bg-emerald-600 hover:bg-emerald-700"
            }`}
          >
            <Power size={14} />
            {isOnline ? "งดรับงาน" : "เปิดรับงาน"}
          </button>
        </div>
      </div>

      {/* แถบเลือกจำนวนเงินสด/วงเงินค้ำประกันที่มี */}
      <div className="space-y-1.5 pt-2 border-t border-slate-100">
        <div className="text-[11px] font-bold text-slate-500">เลือกวงเงินค้ำประกันที่พร้อมรับงาน</div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {CASH_FILTERS.map((f) => {
            const active = maxCashFilter === f.value;
            return (
              <button
                key={String(f.value)}
                type="button"
                onClick={() => onChangeCashFilter?.(f.value)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold border shrink-0 transition ${
                  active
                    ? "bg-emerald-700 text-white border-emerald-700 shadow-xs"
                    : "bg-slate-50 text-slate-600 border-slate-200 hover:border-emerald-400"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* แถบสถานะเรดาร์สแกนหางาน */}
      {isOnline && !hasOngoingJob ? (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-900">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600" />
            </span>
            <span>
              {openJobsCount > 0
                ? `พบออเดอร์พร้อมรับ ${openJobsCount} งาน ในรัศมี ${radiusKm} กม.`
                : `เรากำลังหางานให้คุณในรัศมี ${radiusKm} กม....`}
            </span>
          </div>
          <Radio size={14} className="text-emerald-600 shrink-0" />
        </div>
      ) : !isOnline ? (
        <div className="rounded-xl bg-slate-100 border border-slate-200 px-3 py-2 text-xs font-bold text-slate-500 text-center">
          ปิดรับงานชั่วคราว — กดปุ่ม &ldquo;เปิดรับงาน&rdquo; เพื่อเริ่มรับออเดอร์
        </div>
      ) : null}
    </div>
  );
}