import React, { useEffect, useState } from "react";
import { Printer, X, FileText, Loader2 } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

const formatMoney = (val) =>
  Number(val || 0).toLocaleString("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function ThaiSalesReceiptModal({ shopId, orderId, onClose }) {
  const [loading, setLoading] = useState(true);
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!shopId || !orderId) return;
    setLoading(true);
    setError("");
    fetch(
      `${API_BASE}/api/merchant/shops/${encodeURIComponent(shopId)}/orders/${encodeURIComponent(orderId)}/receipt`
    )
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.document) {
          setDoc(d.document);
        } else {
          setError(d.message || "ไม่สามารถโหลดบิลขายได้");
        }
      })
      .catch(() => setError("เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์"))
      .finally(() => setLoading(false));
  }, [shopId, orderId]);

  const snap = doc?.snapshot_json || {};
  const seller = snap.seller || {};
  const buyer = snap.buyer || {};
  const items = snap.items || [];
  const totals = snap.totals || {};

  return (
    <div
      className="fixed inset-0 z-[150] bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto"
      onClick={onClose}
    >
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #thai-sales-receipt-print, #thai-sales-receipt-print * { visibility: visible !important; }
          #thai-sales-receipt-print {
            position: fixed !important;
            inset: 0 !important;
            width: 100% !important;
            background: #ffffff !important;
            color: #000000 !important;
            padding: 20px !important;
          }
          .no-print { display: none !important; }
        }
      `}</style>

      <div
        className="bg-white text-slate-900 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* แถบด้านบน (ไม่ติดตอนพิมพ์) */}
        <div className="no-print bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
          <div className="text-xs font-extrabold flex items-center gap-2">
            <FileText size={15} className="text-emerald-400" />
            {doc ? `บิลขายเต็มรูปแบบ (${doc.doc_no})` : "บิลขายเต็มรูปแบบ"}
          </div>
          <div className="flex items-center gap-2">
            {doc && (
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-extrabold flex items-center gap-1"
              >
                <Printer size={14} /> พิมพ์ / บันทึก PDF
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-white"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 size={24} className="animate-spin text-emerald-600" />
            <span className="text-xs font-bold">กำลังจัดเตรียมเอกสารบิลขาย...</span>
          </div>
        ) : error ? (
          <div className="py-12 text-center text-xs font-bold text-rose-600">{error}</div>
        ) : (
          <div id="thai-sales-receipt-print" className="p-6 md:p-8 text-xs space-y-5">
            {/* หัวบิล */}
            <div className="flex justify-between items-start border-b-2 border-slate-900 pb-4 gap-4">
              <div>
                <div className="text-lg font-black text-slate-900">
                  {snap.document_title_th || "ใบเสร็จรับเงิน / บิลเงินสด"}
                </div>
                <div className="text-[11px] text-slate-500">
                  {seller.vat_registered ? "TAX INVOICE / RECEIPT" : "SALES RECEIPT"}
                </div>
                <div className="mt-2 font-extrabold text-sm text-slate-900">
                  {seller.shop_name} ({seller.branch_name || "สำนักงานใหญ่"})
                </div>
                <div className="text-slate-600">{seller.address || "-"}</div>
                <div className="text-slate-600">
                  เลขประจำตัวผู้เสียภาษี: {seller.tax_id || "-"} • โทร: {seller.phone || "-"}
                </div>
              </div>

              <div className="text-right space-y-1 shrink-0">
                <div className="font-black text-sm text-slate-900">เลขที่: {doc.doc_no}</div>
                <div>วันที่: {snap.issue_date_th_label}</div>
                <div>เลขออเดอร์: {snap.order_no}</div>
                {snap.queue_number && <div>คิวที่: #{snap.queue_number}</div>}
              </div>
            </div>

            {/* ข้อมูลผู้ซื้อ */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
              <div className="font-extrabold text-slate-900">ลูกค้า: {buyer.name || "ลูกค้าทั่วไป"}</div>
              <div className="text-slate-600">
                โทร: {buyer.phone || "-"} • รูปแบบรับสินค้า:{" "}
                {buyer.fulfillment_type === "DELIVERY"
                  ? "จัดส่ง"
                  : buyer.fulfillment_type === "DINE_IN"
                  ? "ทานที่ร้าน"
                  : "มารับเอง"}
              </div>
              {buyer.address && buyer.address !== "-" && (
                <div className="text-slate-600">ที่อยู่จัดส่ง: {buyer.address}</div>
              )}
            </div>

            {/* ตารางรายการสินค้า */}
            <table className="w-full border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 py-2 px-2 text-center w-10">#</th>
                  <th className="border border-slate-300 py-2 px-3 text-left">รายการสินค้า</th>
                  <th className="border border-slate-300 py-2 px-2 text-right w-16">จำนวน</th>
                  <th className="border border-slate-300 py-2 px-2 text-right w-24">ราคา/หน่วย</th>
                  <th className="border border-slate-300 py-2 px-3 text-right w-28">จำนวนเงิน</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it, idx) => (
                  <tr key={it.item_id || idx}>
                    <td className="border border-slate-300 py-2 px-2 text-center">{idx + 1}</td>
                    <td className="border border-slate-300 py-2 px-3 font-bold">{it.item_name}</td>
                    <td className="border border-slate-300 py-2 px-2 text-right">{it.quantity}</td>
                    <td className="border border-slate-300 py-2 px-2 text-right">
                      {formatMoney(it.unit_price)}
                    </td>
                    <td className="border border-slate-300 py-2 px-3 text-right font-bold">
                      {formatMoney(it.total_price)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* สรุปยอดเงิน */}
            <div className="flex justify-end">
              <div className="w-full max-w-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-600">รวมค่าสินค้า:</span>
                  <span className="font-bold">฿{formatMoney(totals.subtotal_amount)}</span>
                </div>
                {Number(totals.delivery_fee || 0) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">ค่าจัดส่ง:</span>
                    <span className="font-bold">฿{formatMoney(totals.delivery_fee)}</span>
                  </div>
                )}
                {seller.vat_registered && (
                  <>
                    <div className="flex justify-between text-slate-600">
                      <span>มูลค่าก่อนภาษีมูลค่าเพิ่ม:</span>
                      <span>฿{formatMoney(totals.before_vat_amount)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>ภาษีมูลค่าเพิ่ม (VAT 7%):</span>
                      <span>฿{formatMoney(totals.vat_amount)}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between border-t-2 border-slate-900 pt-2 text-sm font-black text-emerald-800">
                  <span>ยอดชำระสุทธิ:</span>
                  <span>฿{formatMoney(totals.grand_total)}</span>
                </div>
              </div>
            </div>

            <div className="bg-slate-100 border border-slate-300 rounded-lg px-3 py-2 font-bold text-slate-800">
              ตัวอักษร: ({totals.grand_total_thai_text || doc.net_amount_thai_text})
            </div>

            <div className="text-[11px] text-slate-500 flex justify-between pt-2 border-t border-slate-200">
              <span>ชำระผ่าน: {snap.payment_method || "Banrao Wallet"}</span>
              <span>อ้างอิง: {snap.wallet_tx_ref || "-"}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}