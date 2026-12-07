import React, { useEffect, useState, useCallback } from "react";
import {
  ShoppingBag,
  Store,
  Trash2,
  Wallet,
  Sparkles,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import ThaiPromoCountdown from "./ThaiPromoCountdown";
import FinancialSummaryPanel from "./FinancialSummaryPanel";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

/**
 * โมดูลเสียบหน้า /profile (และใช้เลือกตะกร้าตอนโพสต์ Video/Story ได้ด้วย)
 * - ถ้าไม่ส่ง onSelectForVideo: แสดงเป็นการ์ด "ตะกร้ารีวิวสร้างรายได้ของฉัน" ในหน้า Profile
 * - ถ้าส่ง onSelectForVideo(pin): ใช้เป็นหน้าต่างเลือกสินค้าเพื่อปักลง Video/Story
 */
export default function AffiliateShowcaseSection({
  accountId: propAccountId,
  onSelectForVideo = null,
  selectedProductId = null,
}) {
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const accountId = propAccountId || userData.account_id || userData.id || "";

  const [pins, setPins] = useState([]);
  const [summary, setSummary] = useState({
    pending_amount: 0,
    paid_amount: 0,
    pending_count: 0,
  });
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!accountId) return setLoading(false);
    setLoading(true);
    try {
      const [pinsRes, sumRes] = await Promise.all([
        fetch(`${API_BASE}/api/affiliate/pins?account_id=${encodeURIComponent(accountId)}`),
        fetch(`${API_BASE}/api/affiliate/summary?account_id=${encodeURIComponent(accountId)}`),
      ]);
      const pinsData = await pinsRes.json();
      const sumData = await sumRes.json();
      if (pinsData.success) setPins(pinsData.items || []);
      if (sumData.success && sumData.summary) setSummary(sumData.summary);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [accountId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRemovePin = async (e, productId) => {
    e.stopPropagation();
    if (!window.confirm("ต้องการนำสินค้านี้ออกจากตะกร้ารีวิวของคุณหรือไม่?")) return;
    try {
      const res = await fetch(
        `${API_BASE}/api/affiliate/pins/${encodeURIComponent(productId)}?account_id=${encodeURIComponent(accountId)}`,
        { method: "DELETE" }
      );
      const d = await res.json();
      if (d.success) {
        setPins((prev) => prev.filter((p) => String(p.product_id) !== String(productId)));
      }
    } catch {
      alert("ลบไม่สำเร็จ");
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex items-center justify-center gap-2 text-xs text-slate-400">
        <Loader2 size={18} className="animate-spin text-amber-500" />
        กำลังโหลดตะกร้ารีวิวของคุณ...
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* สรุปรายได้ค่าคอมมิชชั่น วันนี้ / รายเดือน / รายปี แบบวันที่ไทย */}
      {!onSelectForVideo && (
        <FinancialSummaryPanel mode="BUYER_PROMOTER" accountId={accountId} />
      )}

      {/* กล่องตะกร้ารีวิวสร้างรายได้ */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
        {/* หัวข้อ + สรุปค่าคอมมิชชั่น */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-xs">
              <ShoppingBag size={16} />
            </div>
            <div>
              <h2 className="font-black text-slate-900 text-sm">
                {onSelectForVideo
                  ? "เลือกตะกร้าสินค้าที่จะปักใน Video / Story"
                  : `ตะกร้ารีวิวสร้างรายได้ (${pins.length})`}
              </h2>
              <p className="text-[11px] text-slate-500">
                แยกชื่อร้านชัดเจน รับค่าคอมมิชชั่นเข้า Wallet อัตโนมัติเมื่อมีคนสั่งซื้อ
              </p>
            </div>
          </div>

          {!onSelectForVideo && (
            <div className="flex items-center gap-2 text-[11px]">
              <div className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-bold">
                รอยืนยัน: ฿{Number(summary.pending_amount || 0).toLocaleString()}
              </div>
              <div className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold flex items-center gap-1">
                <Wallet size={12} /> เข้ากระเป๋าแล้ว: ฿
                {Number(summary.paid_amount || 0).toLocaleString()}
              </div>
            </div>
          )}
        </div>

        {/* รายการสินค้าที่ปักไว้ */}
        {pins.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 py-8 px-4 text-center space-y-1">
            <Sparkles size={24} className="mx-auto text-amber-400" />
            <div className="font-bold text-slate-700 text-xs">
              ยังไม่มีสินค้าในตะกร้ารีวิวของคุณ
            </div>
            <p className="text-[11px] text-slate-400">
              ไปที่หน้า ร้านค้า แล้วกดปุ่ม "ปักตะกร้ารับค่าคอม" ที่สินค้าที่ต้องการได้เลยครับ
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {pins.map((pin) => {
              const isSelected =
                onSelectForVideo && String(selectedProductId) === String(pin.product_id);
              const feeText =
                pin.marketing_fee_type === "PERCENT"
                  ? `${pin.marketing_fee}%`
                  : `฿${Number(pin.marketing_fee || 0).toLocaleString()}`;

              return (
                <div
                  key={pin.pin_id}
                  onClick={() => onSelectForVideo && onSelectForVideo(pin)}
                  className={`p-2.5 rounded-xl border flex gap-2.5 transition ${
                    onSelectForVideo ? "cursor-pointer hover:border-amber-400" : ""
                  } ${
                    isSelected
                      ? "border-amber-500 bg-amber-50/50 ring-2 ring-amber-200"
                      : "border-slate-200 bg-slate-50/40"
                  }`}
                >
                  <img
                    src={pin.product_image_url || "https://placehold.co/150x150?text=Item"}
                    alt={pin.product_name}
                    className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0 bg-white"
                  />
                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-1">
                    <div>
                      {/* ป้ายชื่อร้านค้าชัดเจน */}
                      <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9.5px] font-extrabold max-w-full truncate">
                        <Store size={10} className="shrink-0" />
                        <span className="truncate">ร้าน: {pin.shop_name}</span>
                      </div>

                      <div className="font-extrabold text-slate-900 text-xs truncate mt-0.5">
                        {pin.product_name}
                      </div>

                      {pin.promo_type && pin.promo_type !== "NONE" && (
                        <div className="mt-1">
                          <ThaiPromoCountdown
                            promoType={pin.promo_type}
                            promoMinSpend={pin.promo_min_spend}
                            promoStartAt={pin.promo_start_at}
                            promoEndAt={pin.promo_end_at}
                            compact
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-black text-emerald-600 text-xs">
                          ฿{Number(pin.price || 0).toLocaleString()}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-black">
                          ค่าคอม {feeText}
                        </span>
                      </div>

                      {onSelectForVideo ? (
                        isSelected && (
                          <span className="inline-flex items-center gap-0.5 text-amber-600 text-[10px] font-black">
                            <CheckCircle2 size={14} /> เลือกแล้ว
                          </span>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => handleRemovePin(e, pin.product_id)}
                          title="นำออกจากตะกร้า"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}