import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  TrendingUp,
  RotateCcw,
  CheckCircle2,
  Store,
  Sparkles,
  Calendar,
  Loader2,
  Calculator,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

// คืนค่าวันที่และเดือนแบบไทย (Asia/Bangkok) เช่น "2026-12-07" และ "2026-12"
function getThaiDateParts(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  const ymd = d.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }); // YYYY-MM-DD
  const [year, month, day] = ymd.split("-");
  const thaiYear = Number(year) + 543;
  return {
    ymd,
    yearMonth: `${year}-${month}`,
    year,
    thaiDateLabel: `${Number(day)}/${Number(month)}/${thaiYear}`,
    thaiMonthLabel: `${Number(month)}/${thaiYear}`,
    thaiYearLabel: `พ.ศ. ${thaiYear}`,
  };
}

export default function FinancialSummaryPanel({
  mode = "MERCHANT", // "MERCHANT" | "BUYER_PROMOTER"
  shopId = null,
  accountId: propAccountId = null,
}) {
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const accountId = propAccountId || userData.account_id || userData.id || "";

  const nowThai = getThaiDateParts(new Date());
  const [selectedDate, setSelectedDate] = useState(nowThai.ymd);
  const [periodTab, setPeriodTab] = useState("TODAY"); // "TODAY" | "MONTH" | "YEAR"
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState([]);
  const [commissions, setCommissions] = useState([]);

  const loadFinancialData = useCallback(async () => {
    setLoading(true);
    try {
      if (mode === "MERCHANT" && shopId) {
        // ดึงออเดอร์ทั้งหมดของร้าน (ส่งช่วงกว้างเพื่อคำนวณ วัน / เดือน / ปี ไทยได้ครบ)
        const res = await fetch(
          `${API_BASE}/api/merchant/shops/${shopId}/orders?range=all`
        );
        const data = await res.json();
        if (data.success) setOrders(data.orders || []);
      } else if (mode === "BUYER_PROMOTER" && accountId) {
        const res = await fetch(
          `${API_BASE}/api/affiliate/commissions?account_id=${encodeURIComponent(accountId)}`
        );
        const data = await res.json();
        if (data.success) setCommissions(data.items || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [mode, shopId, accountId]);

  useEffect(() => {
    loadFinancialData();
  }, [loadFinancialData]);

  // =========================================================================
  // ฝั่งร้านค้า: แยก สั่งตรง vs ผ่านรีวิว / ส่งสำเร็จ vs ส่งคืน / ทุน-กำไร
  // =========================================================================
  const merchantStats = useMemo(() => {
    const refParts = getThaiDateParts(selectedDate);

    const matchPeriod = (createdAt) => {
      const p = getThaiDateParts(createdAt);
      if (periodTab === "TODAY") return p.ymd === refParts.ymd;
      if (periodTab === "MONTH") return p.yearMonth === refParts.yearMonth;
      return p.year === refParts.year;
    };

    const filtered = orders.filter((o) => matchPeriod(o.created_at));

    let completedOrders = 0;
    let returnedOrders = 0;
    let directSalesCount = 0;
    let affiliateSalesCount = 0;

    let grossSales = 0;       // รวมยอดขายสินค้า (เฉพาะที่ส่งสำเร็จ)
    let totalCost = 0;        // ต้นทุนสินค้าที่ขายได้
    let totalMarketing = 0;   // ค่าการตลาด/ค่าคอมมิชชั่น
    let totalFees = 0;        // GP + ค่าธรรมเนียมระบบ
    let netProfit = 0;        // กำไรสุทธิของร้าน
    let returnedAmount = 0;   // มูลค่าสินค้ากรณีส่งคืน / คืนเงิน / ยกเลิก

    filtered.forEach((o) => {
      const isReturned =
        o.status === "REJECTED" ||
        o.status === "CANCELLED" ||
        o.status === "RETURNED";
      const isCompleted = o.status === "COMPLETED";
      const isAffiliate = Boolean(o.promoter_account_id);

      if (isAffiliate) affiliateSalesCount += 1;
      else directSalesCount += 1;

      const orderSubtotal = Number(o.subtotal || o.total_amount || 0);
      const orderCost = Number(
        o.total_cost_price ??
          (o.items || []).reduce(
            (s, it) => s + Number(it.cost_price || 0) * Number(it.quantity || 1),
            0
          )
      );
      const orderMktFee = Number(o.marketing_fee_total || 0);
      const orderFees = Number(o.gp_amount || 0) + Number(o.system_fee_amount || 0);

      if (isReturned) {
        returnedOrders += 1;
        returnedAmount += Number(o.total_amount || orderSubtotal);
      } else if (isCompleted) {
        completedOrders += 1;
        grossSales += orderSubtotal;
        totalCost += orderCost;
        totalMarketing += orderMktFee;
        totalFees += orderFees;
        const shopNet =
          o.merchant_net_amount !== undefined
            ? Number(o.merchant_net_amount) - orderCost - orderMktFee
            : orderSubtotal - orderCost - orderMktFee - orderFees;
        netProfit += shopNet;
      }
    });

    return {
      totalCount: filtered.length,
      completedOrders,
      returnedOrders,
      directSalesCount,
      affiliateSalesCount,
      grossSales,
      totalCost,
      totalMarketing,
      totalFees,
      netProfit,
      returnedAmount,
      rows: filtered,
    };
  }, [orders, selectedDate, periodTab]);

  // =========================================================================
  // ฝั่งผู้ซื้อ / นักรีวิว: รายได้ค่าคอมมิชชั่น วันนี้ / รายเดือน / รายปี แบบไทย
  // =========================================================================
  const buyerStats = useMemo(() => {
    const refParts = getThaiDateParts(selectedDate);

    const matchPeriod = (dt) => {
      const p = getThaiDateParts(dt);
      if (periodTab === "TODAY") return p.ymd === refParts.ymd;
      if (periodTab === "MONTH") return p.yearMonth === refParts.yearMonth;
      return p.year === refParts.year;
    };

    const filtered = commissions.filter((c) => matchPeriod(c.created_at));

    let paidIncome = 0;     // รายได้เข้ากระเป๋าแล้ว
    let pendingIncome = 0;  // รอออเดอร์ส่งสำเร็จ
    let returnedCount = 0;
    let completedCount = 0;

    filtered.forEach((c) => {
      const amt = Number(c.commission_amount || 0);
      if (c.status === "PAID_TO_WALLET") {
        paidIncome += amt;
        completedCount += 1;
      } else if (c.status === "CANCELLED" || c.status === "RETURNED") {
        returnedCount += 1;
      } else {
        pendingIncome += amt;
      }
    });

    return {
      totalCount: filtered.length,
      paidIncome,
      pendingIncome,
      completedCount,
      returnedCount,
      rows: filtered,
    };
  }, [commissions, selectedDate, periodTab]);

  const activeDateParts = getThaiDateParts(selectedDate);
  const periodTitle =
    periodTab === "TODAY"
      ? `วันที่ ${activeDateParts.thaiDateLabel}`
      : periodTab === "MONTH"
        ? `ประจำเดือน ${activeDateParts.thaiMonthLabel}`
        : `ประจำปี ${activeDateParts.thaiYearLabel}`;

  return (
    <div className="space-y-3 text-xs">
      {/* แถบเลือกช่วงเวลา วัน / เดือน / ปี แบบไทย */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Calendar size={15} className="text-emerald-600" />
          <span className="font-black text-slate-800">{periodTitle}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex rounded-xl bg-slate-100 p-0.5">
            {[
              { id: "TODAY", label: "วันนี้" },
              { id: "MONTH", label: "รายเดือน" },
              { id: "YEAR", label: "รายปี" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setPeriodTab(t.id)}
                className={`px-3 py-1 rounded-lg font-extrabold text-[11px] transition ${
                  periodTab === t.id
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-600"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-2.5 py-1 rounded-xl border border-slate-300 font-bold text-slate-700 text-[11px]"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-10 flex items-center justify-center gap-2 text-slate-400">
          <Loader2 size={20} className="animate-spin text-emerald-600" />
          <span className="font-bold">กำลังคำนวณสรุปยอด...</span>
        </div>
      ) : mode === "MERCHANT" ? (
        <>
          {/* การ์ดสรุปฝั่งร้านค้า: ยอดขาย / ต้นทุน / ค่าการตลาด / กำไรสุทธิ / ส่งคืน */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-0.5">
              <div className="text-[10px] text-slate-500 font-bold flex items-center gap-1">
                <CheckCircle2 size={12} className="text-emerald-600" />
                รวมรายได้ (ส่งสำเร็จ {merchantStats.completedOrders} ออเดอร์)
              </div>
              <div className="font-black text-base text-slate-900">
                ฿{merchantStats.grossSales.toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-500">
                ตรงร้าน {merchantStats.directSalesCount} • ผ่านรีวิว{" "}
                {merchantStats.affiliateSalesCount}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-0.5">
              <div className="text-[10px] text-slate-500 font-bold flex items-center gap-1">
                <Calculator size={12} className="text-sky-600" />
                รวมต้นทุน + ค่าการตลาด
              </div>
              <div className="font-black text-base text-slate-800">
                ฿{(merchantStats.totalCost + merchantStats.totalMarketing).toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-500">
                ทุน ฿{merchantStats.totalCost.toLocaleString()} • การตลาด ฿
                {merchantStats.totalMarketing.toLocaleString()}
              </div>
            </div>

            <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-3 space-y-0.5">
              <div className="text-[10px] text-emerald-800 font-extrabold flex items-center gap-1">
                <TrendingUp size={12} /> กำไรสุทธิของร้าน
              </div>
              <div
                className={`font-black text-lg ${
                  merchantStats.netProfit >= 0 ? "text-emerald-700" : "text-rose-600"
                }`}
              >
                ฿{merchantStats.netProfit.toLocaleString()}
              </div>
              <div className="text-[10px] text-emerald-700">
                หักค่าธรรมเนียมระบบ ฿{merchantStats.totalFees.toLocaleString()}
              </div>
            </div>

            <div className="bg-rose-50/70 rounded-2xl border border-rose-200 p-3 col-span-2 sm:col-span-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-extrabold text-rose-800">
                <RotateCcw size={14} />
                <span>
                  สินค้ากรณีส่งคืน / คืนเงิน / ยกเลิก ({merchantStats.returnedOrders} รายการ)
                </span>
              </div>
              <span className="font-black text-sm text-rose-700">
                ฿{merchantStats.returnedAmount.toLocaleString()}
              </span>
            </div>
          </div>

          {/* ตารางแยกชัด: สั่งตรงมาที่ร้าน vs สั่งผ่านการรีวิว */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2">
            <div className="font-black text-slate-800">
              รายการสั่งซื้อ ({merchantStats.totalCount} รายการ)
            </div>
            {merchantStats.rows.length === 0 ? (
              <div className="py-6 text-center text-slate-400">
                ไม่มีรายการในช่วงเวลาที่เลือก
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {merchantStats.rows.map((o) => {
                  const isAffiliate = Boolean(o.promoter_account_id);
                  const isReturned =
                    o.status === "REJECTED" ||
                    o.status === "CANCELLED" ||
                    o.status === "RETURNED";
                  return (
                    <div
                      key={o.order_id}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-extrabold text-slate-900">
                            {o.order_no}
                          </span>
                          {isAffiliate ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9.5px] font-black">
                              <Sparkles size={10} /> ผ่านรีวิว
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9.5px] font-black">
                              <Store size={10} /> สั่งตรงร้าน
                            </span>
                          )}
                          {isReturned && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9.5px] font-black">
                              ส่งคืน/ยกเลิก
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {getThaiDateParts(o.created_at).thaiDateLabel}
                        </div>
                      </div>
                      <div className="font-black text-slate-900 shrink-0">
                        ฿{Number(o.total_amount || 0).toLocaleString()}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : (
        /* ฝั่งผู้ซื้อ / นักรีวิว */
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-3 space-y-0.5">
            <div className="text-[10px] text-emerald-800 font-extrabold">
              รายได้ค่าคอมเข้ากระเป๋าแล้ว ({buyerStats.completedCount} รายการ)
            </div>
            <div className="font-black text-lg text-emerald-700">
              ฿{buyerStats.paidIncome.toLocaleString()}
            </div>
          </div>

          <div className="bg-amber-50 rounded-2xl border border-amber-200 p-3 space-y-0.5">
            <div className="text-[10px] text-amber-800 font-extrabold">
              รอส่งสำเร็จ / รอโอนเข้า Wallet
            </div>
            <div className="font-black text-lg text-amber-700">
              ฿{buyerStats.pendingIncome.toLocaleString()}
            </div>
          </div>

          <div className="bg-rose-50 rounded-2xl border border-rose-200 p-3 space-y-0.5">
            <div className="text-[10px] text-rose-800 font-extrabold">
              รายการส่งคืน / ยกเลิกค่าคอม
            </div>
            <div className="font-black text-lg text-rose-700">
              {buyerStats.returnedCount} รายการ
            </div>
          </div>
        </div>
      )}
    </div>
  );
}