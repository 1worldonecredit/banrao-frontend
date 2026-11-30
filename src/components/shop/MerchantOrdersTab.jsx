import React, { useState, useEffect, useCallback } from "react";
import {
  Clock,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Printer,
  Camera,
  Send,
  MapPin,
  Phone,
  Bike,
  ShoppingBag,
  Utensils,
  Loader2,
  QrCode,
  X,
  AlertTriangle,
} from "lucide-react";
import { compressImageToBlob, uploadToR2 } from "../../utils/uploadToR2";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

const STATUS_BADGE = {
  PENDING: { label: "รอร้านกดรับ", cls: "bg-amber-100 text-amber-800 border-amber-300" },
  PREPARING: { label: "กำลังทำ / แพ็ค", cls: "bg-sky-100 text-sky-800 border-sky-300" },
  READY_FOR_PICKUP: { label: "ส่งเข้ากระดานรับงานแล้ว", cls: "bg-emerald-100 text-emerald-800 border-emerald-300" },
  DELIVERING: { label: "ไรเดอร์กำลังไปส่ง", cls: "bg-indigo-100 text-indigo-800 border-indigo-300" },
  COMPLETED: { label: "ส่งสำเร็จ", cls: "bg-teal-100 text-teal-800 border-teal-300" },
  REJECTED: { label: "ร้านไม่รับ (คืนเงินแล้ว)", cls: "bg-rose-100 text-rose-700 border-rose-300" },
  CANCELLED: { label: "ลูกค้ายกเลิก", cls: "bg-slate-100 text-slate-500 border-slate-300" },
};

function CountdownBadge({ deadlineAt, label }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!deadlineAt) return null;
  const diffSec = Math.floor((new Date(deadlineAt).getTime() - now) / 1000);
  const isOverdue = diffSec < 0;
  const absSec = Math.abs(diffSec);
  const mins = Math.floor(absSec / 60);
  const secs = String(absSec % 60).padStart(2, "0");

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black ${
        isOverdue
          ? "bg-rose-600 text-white animate-pulse"
          : "bg-amber-500 text-white"
      }`}
    >
      <Clock size={11} />
      {label}: {isOverdue ? `เกินเวลา +${mins}:${secs}` : `${mins}:${secs}`}
    </span>
  );
}

export default function MerchantOrdersTab({ shop, accountId }) {
  const todayThai = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
  const [selectedDate, setSelectedDate] = useState(todayThai);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [orders, setOrders] = useState([]);

  // State สำหรับรับ / ปฏิเสธ / แพ็ค / พิมพ์ใบปะหน้า
  const [prepMinMap, setPrepMinMap] = useState({});
  const [rejectModalOrder, setRejectModalOrder] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [packPhotos, setPackPhotos] = useState({}); // { [order_id]: { before, after } }
  const [uploadingKey, setUploadingKey] = useState("");
  const [busyOrderId, setBusyOrderId] = useState("");
  const [printOrder, setPrintOrder] = useState(null);

  const loadOrders = useCallback(async () => {
    if (!shop?.shop_id) return;
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/merchant/shops/${shop.shop_id}/orders?date=${selectedDate}`
      );
      const data = await res.json();
      if (data.success) {
        setSummary(data.summary);
        setOrders(data.orders || []);
      }
    } catch (err) {
      console.error("Load merchant orders error:", err);
    } finally {
      setLoading(false);
    }
  }, [shop?.shop_id, selectedDate]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  // กดรับออเดอร์
  const handleAcceptOrder = async (order) => {
    setBusyOrderId(order.order_id);
    try {
      const prepMinutes = prepMinMap[order.order_id] || order.prep_minutes || 15;
      const res = await fetch(`${API_BASE}/api/merchant/orders/${order.order_id}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchant_account_id: accountId,
          prep_minutes: prepMinutes,
          pack_minutes: 5,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      loadOrders();
    } catch (err) {
      alert("รับออเดอร์ไม่สำเร็จ: " + err.message);
    } finally {
      setBusyOrderId("");
    }
  };

  // กดไม่รับออเดอร์ (คืนเงินลูกค้า)
  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectModalOrder || !rejectReason.trim()) return;
    setBusyOrderId(rejectModalOrder.order_id);
    try {
      const res = await fetch(
        `${API_BASE}/api/merchant/orders/${rejectModalOrder.order_id}/reject`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            merchant_account_id: accountId,
            reject_reason: rejectReason.trim(),
          }),
        }
      );
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      setRejectModalOrder(null);
      setRejectReason("");
      loadOrders();
    } catch (err) {
      alert("ปฏิเสธออเดอร์ไม่สำเร็จ: " + err.message);
    } finally {
      setBusyOrderId("");
    }
  };

  // ถ่าย/อัปโหลดรูปก่อนแพ็ค-หลังแพ็ค ขึ้น R2 (shops/orders)
  const handleUploadPackPhoto = async (orderId, type, file) => {
    if (!file) return;
    const key = `${orderId}_${type}`;
    setUploadingKey(key);
    try {
      const blob = await compressImageToBlob(file, { maxSide: 900, quality: 0.75 });
      const url = await uploadToR2(blob, "shops/orders", `${type}-${orderId.slice(0, 6)}`);
      setPackPhotos((prev) => ({
        ...prev,
        [orderId]: { ...(prev[orderId] || {}), [type]: url },
      }));
    } catch (err) {
      alert("อัปโหลดรูปไม่สำเร็จ: " + err.message);
    } finally {
      setUploadingKey("");
    }
  };

  // แพ็คเสร็จแล้ว → ส่งเข้ากระดานรับงานไรเดอร์
  const handleMarkReady = async (order) => {
    const photos = packPhotos[order.order_id] || {};
    if (order.fulfillment_type === "DELIVERY" && (!photos.before || !photos.after)) {
      return alert("กรุณาถ่าย/แนบรูปก่อนแพ็คและหลังแพ็คให้ครบทั้ง 2 รูปก่อนครับ");
    }
    setBusyOrderId(order.order_id);
    try {
      const res = await fetch(`${API_BASE}/api/merchant/orders/${order.order_id}/ready`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchant_account_id: accountId,
          before_pack_url: photos.before || null,
          after_pack_url: photos.after || null,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      alert("ส่งงานเข้ากระดานรับงานเรียบร้อยแล้ว!");
      loadOrders();
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyOrderId("");
    }
  };

  return (
    <div className="space-y-4">
      {/* แถบเลือกวันที่ + ปุ่มรีเฟรช */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-bold text-slate-700">เลือกวัน:</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 font-bold text-slate-800"
          />
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold flex items-center gap-1.5 hover:bg-emerald-100"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> รีเฟรชออเดอร์
        </button>
      </div>

      {/* การ์ดสรุปยอดรายวัน (ยอดขาย + ค่า GP + ค่าส่ง + รับสุทธิ) */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 p-3">
            <div className="text-[10px] text-slate-500 font-bold">ออเดอร์วันนี้</div>
            <div className="font-black text-lg text-slate-900">
              {summary.active_orders} <span className="text-[10px] font-bold text-amber-600">(รอรับ {summary.pending_count})</span>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-3">
            <div className="text-[10px] text-slate-500 font-bold">ยอดขายสินค้า</div>
            <div className="font-black text-lg text-slate-900">
              ฿{summary.subtotal_sum.toLocaleString()}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-3">
            <div className="text-[10px] text-slate-500 font-bold">หัก GP + ระบบ</div>
            <div className="font-black text-lg text-rose-600">
              -฿{(summary.gp_sum + summary.system_fee_sum).toLocaleString()}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-3">
            <div className="text-[10px] text-slate-500 font-bold">ค่าจัดส่ง (ไรเดอร์)</div>
            <div className="font-black text-lg text-sky-600">
              ฿{summary.delivery_fee_sum.toLocaleString()}
            </div>
          </div>
          <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-3 col-span-2 sm:col-span-1">
            <div className="text-[10px] text-emerald-700 font-bold">ยอดรับสุทธิร้านค้า</div>
            <div className="font-black text-lg text-emerald-700">
              ฿{summary.merchant_net_sum.toLocaleString()}
            </div>
          </div>
        </div>
      )}

      {/* รายการออเดอร์ */}
      {loading ? (
        <div className="py-12 flex flex-col items-center text-slate-400 gap-2">
          <Loader2 size={26} className="animate-spin text-emerald-600" />
          <span className="text-xs font-bold">กำลังโหลดออเดอร์...</span>
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-xs text-slate-500">
          ยังไม่มีคำสั่งซื้อในวันที่ {selectedDate}
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const st = STATUS_BADGE[order.status] || STATUS_BADGE.PENDING;
            const photos = packPhotos[order.order_id] || {};
            const isBusy = busyOrderId === order.order_id;

            return (
              <div
                key={order.order_id}
                className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden text-xs"
              >
                {/* หัวการ์ด: คิว + เลขที่ออเดอร์ + สถานะ + นาฬิกาถอยหลัง */}
                <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-900 text-white font-black text-xs">
                      คิว #{order.queue_number}
                    </span>
                    <span className="font-black text-slate-800">{order.order_no}</span>
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {order.status === "PENDING" && (
                      <CountdownBadge deadlineAt={order.accept_deadline_at} label="รับใน" />
                    )}
                    {order.status === "PREPARING" && (
                      <CountdownBadge deadlineAt={order.pack_deadline_at} label="เสร็จใน" />
                    )}
                    <span className="text-[10px] text-slate-500 font-bold">
                      {new Date(order.created_at).toLocaleTimeString("th-TH", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      น.
                    </span>
                  </div>
                </div>

                <div className="p-3.5 space-y-3">
                  {/* ข้อมูลผู้สั่งซื้อครบถ้วน */}
                  <div className="flex items-start gap-2.5 bg-slate-50/70 p-2.5 rounded-xl border border-slate-100">
                    <img
                      src={
                        order.buyer_avatar_url ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(
                          order.buyer_name || "U"
                        )}&background=0f172a&color=fff&size=64`
                      }
                      alt=""
                      className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="font-black text-slate-900">{order.buyer_name}</span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold">
                          {order.fulfillment_type === "DELIVERY" && <><Bike size={11} className="text-sky-600" /> จัดส่ง</>}
                          {order.fulfillment_type === "SELF_PICKUP" && <><ShoppingBag size={11} className="text-emerald-600" /> มารับเอง</>}
                          {order.fulfillment_type === "DINE_IN" && <><Utensils size={11} className="text-amber-600" /> กินที่ร้าน</>}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 flex items-center gap-1">
                        <Phone size={11} /> {order.buyer_phone}
                      </div>
                      {order.delivery_address && (
                        <div className="text-[11px] text-slate-700 flex items-start gap-1">
                          <MapPin size={12} className="text-rose-500 shrink-0 mt-0.5" />
                          <span>{order.delivery_address}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* รายการสินค้า */}
                  <div className="space-y-1 border-y border-dashed border-slate-200 py-2">
                    {order.items?.map((it) => (
                      <div key={it.order_item_id} className="flex justify-between">
                        <span className="font-bold text-slate-800">
                          {it.item_name} <span className="text-emerald-700">x{it.quantity}</span>
                        </span>
                        <span className="font-bold text-slate-900">
                          ฿{Number(it.total_price).toLocaleString()}
                        </span>
                      </div>
                    ))}
                    {order.buyer_note && (
                      <div className="text-[11px] text-amber-800 bg-amber-50 px-2 py-1 rounded-lg mt-1 font-bold">
                        หมายเหตุลูกค้า: {order.buyer_note}
                      </div>
                    )}
                    <div className="flex justify-between text-[11px] text-slate-500 pt-1">
                      <span>รับสุทธิร้าน (หัก GP {order.gp_percent}% + ระบบ {order.system_fee_percent}%)</span>
                      <span className="font-black text-emerald-700 text-sm">
                        ฿{Number(order.merchant_net_amount || 0).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* ปุ่มดำเนินการตามสถานะ */}
                  {order.status === "PENDING" && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-slate-600">เวลาเตรียม/ทำอาหาร:</span>
                        <div className="flex gap-1">
                          {[10, 15, 20, 30].map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setPrepMinMap({ ...prepMinMap, [order.order_id]: m })}
                              className={`px-2 py-1 rounded-lg font-bold border ${
                                (prepMinMap[order.order_id] || 15) === m
                                  ? "bg-emerald-600 text-white border-emerald-600"
                                  : "bg-white text-slate-600 border-slate-300"
                              }`}
                            >
                              {m} น.
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setRejectModalOrder(order);
                            setRejectReason("");
                          }}
                          className="py-2.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 font-extrabold flex items-center justify-center gap-1 hover:bg-rose-100"
                        >
                          <XCircle size={15} /> ไม่รับ (คืนเงิน)
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAcceptOrder(order)}
                          className="py-2.5 rounded-xl bg-emerald-600 text-white font-extrabold flex items-center justify-center gap-1 hover:bg-emerald-700"
                        >
                          {isBusy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                          รับออเดอร์ (ส่งครัว/คลัง)
                        </button>
                      </div>
                    </div>
                  )}

                  {order.status === "PREPARING" && (
                    <div className="space-y-2.5 bg-sky-50/50 p-3 rounded-xl border border-sky-200">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-sky-900">ขั้นตอนเตรียมของ & แพ็คสินค้า</span>
                        <button
                          type="button"
                          onClick={() => setPrintOrder(order)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold flex items-center gap-1 hover:bg-slate-800"
                        >
                          <Printer size={13} /> ใบสั่งครัว / พิมพ์ใบปะหน้า QR
                        </button>
                      </div>

                      {order.fulfillment_type === "DELIVERY" && (
                        <div className="grid grid-cols-2 gap-2">
                          <label className="p-2 rounded-xl border-2 border-dashed border-slate-300 bg-white flex flex-col items-center justify-center gap-1 cursor-pointer hover:border-emerald-500">
                            {photos.before ? (
                              <img src={photos.before} alt="" className="w-full h-20 object-cover rounded-lg" />
                            ) : (
                              <>
                                {uploadingKey === `${order.order_id}_before` ? (
                                  <Loader2 size={18} className="animate-spin text-emerald-600" />
                                ) : (
                                  <Camera size={18} className="text-slate-400" />
                                )}
                                <span className="text-[10px] font-bold text-slate-600">1. รูปก่อนแพ็ค *</span>
                              </>
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              capture="environment"
                              onChange={(e) => handleUploadPackPhoto(order.order_id, "before", e.target.files?.[0])}
                              className="hidden"
                            />
                          </label>

                          <label className="p-2 rounded-xl border-2 border-dashed border-slate-300 bg-white flex flex-col items-center justify-center gap-1 cursor-pointer hover:border-emerald-500">
                            {photos.after ? (
                              <img src={photos.after} alt="" className="w-full h-20 object-cover rounded-lg" />
                            ) : (
                              <>
                                {uploadingKey === `${order.order_id}_after` ? (
                                  <Loader2 size={18} className="animate-spin text-emerald-600" />
                                ) : (
                                  <Camera size={18} className="text-slate-400" />
                                )}
                                <span className="text-[10px] font-bold text-slate-600">2. รูปหลังแพ็ค *</span>
                              </>
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              capture="environment"
                              onChange={(e) => handleUploadPackPhoto(order.order_id, "after", e.target.files?.[0])}
                              className="hidden"
                            />
                          </label>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleMarkReady(order)}
                        className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-extrabold flex items-center justify-center gap-1.5 hover:bg-emerald-700"
                      >
                        {isBusy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                        {order.fulfillment_type === "DELIVERY"
                          ? "แพ็คเสร็จแล้ว → ส่งเข้ากระดานรับงานไรเดอร์"
                          : "เตรียมเสร็จแล้ว → แจ้งลูกค้ามารับ"}
                      </button>
                    </div>
                  )}

                  {order.status === "READY_FOR_PICKUP" && (
                    <div className="flex items-center justify-between bg-emerald-50 p-2.5 rounded-xl border border-emerald-200">
                      <span className="font-bold text-emerald-800">
                        ส่งเข้ากระดานรับงานแล้ว รอไรเดอร์มารับสินค้า
                      </span>
                      <button
                        type="button"
                        onClick={() => setPrintOrder(order)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold flex items-center gap-1"
                      >
                        <QrCode size={13} /> ดู QR / พิมพ์ใบปะหน้า
                      </button>
                    </div>
                  )}

                  {order.status === "REJECTED" && order.reject_reason && (
                    <div className="text-[11px] text-rose-700 bg-rose-50 p-2 rounded-lg font-bold">
                      เหตุผลที่ไม่รับ: {order.reject_reason}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal ระบุเหตุผลไม่รับออเดอร์ */}
      {rejectModalOrder && (
        <div className="fixed inset-0 z-[150] bg-black/65 flex items-center justify-center p-4">
          <form
            onSubmit={handleRejectSubmit}
            className="bg-white rounded-2xl max-w-sm w-full p-4 space-y-3 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <div className="font-black text-rose-700 flex items-center gap-1.5 text-sm">
                <AlertTriangle size={16} /> ไม่รับออเดอร์ #{rejectModalOrder.order_no}
              </div>
              <button type="button" onClick={() => setRejectModalOrder(null)}>
                <X size={18} className="text-slate-400" />
              </button>
            </div>
            <p className="text-slate-600">
              เมื่อกดยืนยัน ระบบจะคืนเงิน <b>฿{Number(rejectModalOrder.total_amount).toLocaleString()}</b> กลับเข้ากระเป๋าของลูกค้าทันที
            </p>
            <textarea
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="ระบุเหตุผล เช่น วัตถุดิบหมด, คิวเต็ม, ปิดร้านกะทันหัน..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRejectModalOrder(null)}
                className="py-2 rounded-xl bg-slate-100 text-slate-700 font-bold"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={busyOrderId === rejectModalOrder.order_id}
                className="py-2 rounded-xl bg-rose-600 text-white font-extrabold"
              >
                ยืนยันไม่รับและคืนเงิน
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal ใบสั่งงานครัว/คลัง + ใบปะหน้าจัดส่งพร้อม QR Code */}
      {printOrder && (
        <div className="fixed inset-0 z-[160] bg-black/75 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl max-w-sm w-full p-4 space-y-3 shadow-2xl text-xs">
            <div className="flex items-center justify-between border-b pb-2 print:hidden">
              <span className="font-black text-slate-900 text-sm">ใบสั่งงาน / ใบปะหน้าจัดส่ง</span>
              <button type="button" onClick={() => setPrintOrder(null)}>
                <X size={18} className="text-slate-400" />
              </button>
            </div>

            <div className="border-2 border-slate-900 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between border-b border-slate-900 pb-2">
                <div>
                  <div className="font-black text-base">{shop?.shop_name}</div>
                  <div className="text-[11px] font-bold">{printOrder.order_no}</div>
                </div>
                <div className="px-3 py-1 bg-slate-900 text-white font-black text-lg rounded-lg">
                  คิว #{printOrder.queue_number}
                </div>
              </div>

              <div className="space-y-0.5">
                <div className="font-black text-slate-900">ผู้รับ: {printOrder.buyer_name}</div>
                <div className="font-bold">โทร: {printOrder.buyer_phone}</div>
                {printOrder.delivery_address && (
                  <div className="text-[11px] leading-snug">{printOrder.delivery_address}</div>
                )}
              </div>

              <div className="border-y border-dashed border-slate-400 py-2 space-y-1">
                {printOrder.items?.map((it) => (
                  <div key={it.order_item_id} className="flex justify-between font-bold">
                    <span>{it.item_name}</span>
                    <span>x{it.quantity}</span>
                  </div>
                ))}
                {printOrder.buyer_note && (
                  <div className="text-[11px] font-bold pt-1">หมายเหตุ: {printOrder.buyer_note}</div>
                )}
              </div>

              <div className="text-center pt-1">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(
                    JSON.stringify({
                      order_no: printOrder.order_no,
                      pickup_token: printOrder.pickup_qr_token,
                    })
                  )}`}
                  alt="Pickup QR"
                  className="w-32 h-32 mx-auto border border-slate-200 p-1 rounded-lg"
                />
                <div className="text-[10px] font-bold text-slate-600 mt-1">
                  QR สำหรับไรเดอร์สแกนรับงาน (ใช้คู่กับ PIN)
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-extrabold flex items-center justify-center gap-1.5 print:hidden"
            >
              <Printer size={15} /> พิมพ์ใบปะหน้า / ใบสั่งงาน
            </button>
          </div>
        </div>
      )}
    </div>
  );
}