import React, { useState, useEffect } from "react";
import {
  CheckCircle2,
  ShieldCheck,
  Download,
  Share2,
  Star,
  X,
  ArrowDown,
  Loader2,
  Lock,
} from "lucide-react";
import CompactNumPad from "./CompactNumPad";

const FAV_STORAGE_KEY = "banrao_favorite_transfers";

export function loadFavoriteTransfers() {
  try {
    const raw = localStorage.getItem(FAV_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveFavoriteTransfer(item) {
  const list = loadFavoriteTransfers();
  const key = String(item.receiverAccount || "").trim();
  const filtered = list.filter((x) => String(x.receiverAccount || "").trim() !== key);
  const next = [
    {
      id: `fav_${Date.now()}`,
      alias: item.alias || item.receiverName || key,
      receiverName: item.receiverName || "-",
      receiverAccount: key,
      receiverBank: item.receiverBank || "Banrao Wallet",
      lastAmount: Number(item.amount || 0),
      note: item.note || "",
      updatedAt: new Date().toISOString(),
    },
    ...filtered,
  ].slice(0, 20);
  localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(next));
  return next;
}

function formatMoney(num) {
  return Number(num || 0).toLocaleString("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatThaiDateTime(iso) {
  try {
    return (
      new Date(iso || Date.now()).toLocaleString("th-TH", {
        timeZone: "Asia/Bangkok",
        dateStyle: "medium",
        timeStyle: "short",
      }) + " น."
    );
  } catch {
    return "-";
  }
}

// วาดสลิปเป็นรูปภาพ PNG ความละเอียดสูง
function renderSlipToBlob(slip) {
  return new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 1040;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, 720, 1040);

    const grad = ctx.createLinearGradient(0, 0, 720, 220);
    grad.addColorStop(0, "#047857");
    grad.addColorStop(1, "#065f46");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 720, 220);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 36px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("BAN RAO WALLET", 360, 75);

    ctx.fillStyle = "#a7f3d0";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText("✓ โอนเงินสำเร็จ", 360, 130);

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "22px sans-serif";
    ctx.fillText(formatThaiDateTime(slip.createdAt), 360, 175);

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(40, 250, 640, 660, 24);
    ctx.fill();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#64748b";
    ctx.font = "20px sans-serif";
    ctx.fillText("รหัสอ้างอิง (Ref)", 80, 310);
    ctx.textAlign = "right";
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 20px monospace";
    ctx.fillText(slip.txRef || "-", 640, 310);

    ctx.strokeStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.moveTo(80, 340);
    ctx.lineTo(640, 340);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#64748b";
    ctx.font = "20px sans-serif";
    ctx.fillText("จากบัญชี", 80, 390);
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(slip.senderName || "บัญชีของฉัน", 80, 428);
    ctx.fillStyle = "#475569";
    ctx.font = "20px sans-serif";
    ctx.fillText(slip.senderAccount || "-", 80, 460);

    ctx.fillStyle = "#64748b";
    ctx.font = "20px sans-serif";
    ctx.fillText("ไปยังบัญชี", 80, 530);
    ctx.fillStyle = "#047857";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(slip.receiverName || "-", 80, 568);
    ctx.fillStyle = "#475569";
    ctx.font = "20px sans-serif";
    ctx.fillText(`${slip.receiverBank || "Banrao Wallet"} • ${slip.receiverAccount || "-"}`, 80, 600);

    ctx.strokeStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.moveTo(80, 640);
    ctx.lineTo(640, 640);
    ctx.stroke();

    ctx.fillStyle = "#64748b";
    ctx.font = "22px sans-serif";
    ctx.fillText("จำนวนเงิน", 80, 705);
    ctx.textAlign = "right";
    ctx.fillStyle = "#047857";
    ctx.font = "bold 40px sans-serif";
    ctx.fillText(`฿${formatMoney(slip.amount)}`, 640, 710);

    ctx.textAlign = "left";
    ctx.fillStyle = "#64748b";
    ctx.font = "20px sans-serif";
    ctx.fillText("ค่าธรรมเนียม", 80, 765);
    ctx.textAlign = "right";
    ctx.fillStyle = "#0f172a";
    ctx.font = "22px sans-serif";
    ctx.fillText(`฿${formatMoney(slip.fee || 0)}`, 640, 765);

    if (slip.note) {
      ctx.textAlign = "left";
      ctx.fillStyle = "#64748b";
      ctx.font = "20px sans-serif";
      ctx.fillText("บันทึกช่วยจำ", 80, 825);
      ctx.textAlign = "right";
      ctx.fillStyle = "#0f172a";
      ctx.font = "20px sans-serif";
      ctx.fillText(String(slip.note).slice(0, 32), 640, 825);
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "18px sans-serif";
    ctx.fillText("เอกสารอิเล็กทรอนิกส์ออกโดยระบบชุมชนบ้านเรา (banrao.life)", 360, 975);

    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

export default function TransferSlipModal({
  open,
  transferData,
  onConfirmTransfer,
  onClose,
  onSavedFavorite,
}) {
  const [step, setStep] = useState("REVIEW"); // 'REVIEW' | 'PIN' | 'SUCCESS'
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [favSaved, setFavSaved] = useState(false);

  useEffect(() => {
    if (open) {
      setStep("REVIEW");
      setPin("");
      setSubmitting(false);
      setErrorMsg("");
      setReceipt(null);
      setFavSaved(false);
    }
  }, [open]);

  if (!open || !transferData) return null;

  const handlePinChange = async (nextPin) => {
    if (submitting) return;
    setPin(nextPin);
    setErrorMsg("");

    if (nextPin.length === 6) {
      setSubmitting(true);
      try {
        const res = await onConfirmTransfer(nextPin);
        if (!res || res.success === false) {
          setErrorMsg(res?.message || "รหัส PIN ไม่ถูกต้อง หรือทำรายการไม่สำเร็จ");
          setPin("");
        } else {
          setReceipt({
            ...transferData,
            txRef: res.tx_ref || res.reference || `TX-${Date.now().toString().slice(-8)}`,
            createdAt: res.created_at || new Date().toISOString(),
          });
          setStep("SUCCESS");
        }
      } catch (err) {
        setErrorMsg(err?.message || "เกิดข้อผิดพลาดในการโอนเงิน");
        setPin("");
      } finally {
        setSubmitting(false);
      }
    }
  };

  const handleSaveSlipImage = async () => {
    if (!receipt) return;
    const blob = await renderSlipToBlob(receipt);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `banrao-slip-${receipt.txRef}.png`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleShareSlip = async () => {
    if (!receipt) return;
    const blob = await renderSlipToBlob(receipt);
    const summaryText = `โอนเงินสำเร็จ ฿${formatMoney(receipt.amount)} ไปยัง ${receipt.receiverName} (${receipt.receiverAccount}) รหัสอ้างอิง ${receipt.txRef}`;

    if (blob && navigator.canShare) {
      const file = new File([blob], `banrao-slip-${receipt.txRef}.png`, { type: "image/png" });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ title: "สลิปการโอนเงิน Banrao", text: summaryText, files: [file] });
          return;
        } catch {
          return;
        }
      }
    }

    if (navigator.share) {
      try {
        await navigator.share({ title: "สลิปการโอนเงิน Banrao", text: summaryText });
        return;
      } catch {
        return;
      }
    }

    await handleSaveSlipImage();
    try {
      await navigator.clipboard.writeText(summaryText);
      alert("บันทึกรูปสลิปและคัดลอกข้อความเรียบร้อยแล้ว");
    } catch {
      alert("บันทึกรูปสลิปเรียบร้อยแล้ว");
    }
  };

  const handleSaveFavorite = () => {
    if (!receipt) return;
    const updated = saveFavoriteTransfer(receipt);
    setFavSaved(true);
    if (onSavedFavorite) onSavedFavorite(updated);
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="w-full max-w-[300px] rounded-2xl bg-white text-slate-900 shadow-2xl overflow-hidden">
        {/* ================= STEP 1: สลิปตรวจสอบก่อนยืนยัน ================= */}
        {step === "REVIEW" && (
          <div>
            <div className="bg-emerald-700 text-white px-3.5 py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-extrabold text-xs">
                <ShieldCheck size={16} className="text-amber-300" />
                ตรวจสอบข้อมูลการโอน
              </div>
              <button type="button" onClick={onClose} className="p-1 rounded-full hover:bg-white/15">
                <X size={15} />
              </button>
            </div>

            <div className="p-3.5 space-y-2.5">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-2">
                <div>
                  <div className="text-[10px] text-slate-500">จากบัญชี</div>
                  <div className="font-bold text-xs text-slate-900 truncate">
                    {transferData.senderName || "บัญชีของฉัน"}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    {transferData.senderAccount || "-"}
                  </div>
                </div>

                <div className="flex justify-center">
                  <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <ArrowDown size={13} />
                  </div>
                </div>

                <div>
                  <div className="text-[10px] text-slate-500">ไปยังบัญชี</div>
                  <div className="font-bold text-xs text-emerald-700 truncate">
                    {transferData.receiverName || "-"}
                  </div>
                  <div className="text-[11px] text-slate-600 font-mono">
                    {transferData.receiverBank || "Banrao Wallet"} • {transferData.receiverAccount}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-emerald-800 font-semibold">จำนวนเงินโอน</div>
                  <div className="text-[10px] text-emerald-700">
                    ค่าธรรมเนียม ฿{formatMoney(transferData.fee || 0)}
                  </div>
                </div>
                <div className="text-lg font-black text-emerald-700">
                  ฿{formatMoney(transferData.amount)}
                </div>
              </div>

              {transferData.note && (
                <div className="text-[11px] text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-200 truncate">
                  <span className="font-bold">บันทึก:</span> {transferData.note}
                </div>
              )}

              <div className="flex gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50"
                >
                  แก้ไข
                </button>
                <button
                  type="button"
                  onClick={() => setStep("PIN")}
                  className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow"
                >
                  ยืนยันการโอน
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= STEP 2: ใส่รหัส PIN 6 หลัก (CompactNumPad) ================= */}
        {step === "PIN" && (
          <div className="p-3.5 space-y-2.5">
            <div className="flex justify-between items-center">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setPin("");
                  setErrorMsg("");
                  setStep("REVIEW");
                }}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-800"
              >
                ← ย้อนกลับ
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X size={15} />
              </button>
            </div>

            <div className="text-center space-y-0.5">
              <div className="w-8 h-8 mx-auto rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Lock size={15} />
              </div>
              <h3 className="font-extrabold text-xs text-slate-900">ใส่รหัส PIN 6 หลัก</h3>
              <p className="text-[11px] text-slate-500 truncate">
                โอน ฿{formatMoney(transferData.amount)} → {transferData.receiverName}
              </p>
            </div>

            {errorMsg && (
              <div className="text-[11px] font-bold text-rose-600 bg-rose-50 py-1.5 px-2.5 rounded-lg text-center">
                {errorMsg}
              </div>
            )}

            {submitting ? (
              <div className="py-8 flex flex-col items-center gap-2 text-emerald-700 font-bold text-xs">
                <Loader2 size={22} className="animate-spin" />
                กำลังดำเนินการโอนเงิน...
              </div>
            ) : (
              <CompactNumPad
                value={pin}
                onChange={handlePinChange}
                maxLength={6}
                mask={true}
                disabled={submitting}
              />
            )}
          </div>
        )}

        {/* ================= STEP 3: สลิปโอนเงินสำเร็จ ================= */}
        {step === "SUCCESS" && receipt && (
          <div>
            <div className="bg-gradient-to-br from-emerald-600 to-emerald-800 text-white px-4 py-3 text-center">
              <CheckCircle2 size={30} className="mx-auto text-amber-300 mb-1" />
              <div className="text-sm font-black">โอนเงินสำเร็จ</div>
              <div className="text-[10px] text-emerald-100">{formatThaiDateTime(receipt.createdAt)}</div>
              <div className="text-[10px] font-mono text-emerald-200">Ref: {receipt.txRef}</div>
            </div>

            <div className="p-3.5 space-y-2.5">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-1.5 text-[11px]">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 shrink-0">จาก</span>
                  <span className="font-bold text-slate-900 text-right truncate">
                    {receipt.senderName || "บัญชีของฉัน"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 shrink-0">ไปยัง</span>
                  <span className="font-bold text-emerald-700 text-right truncate">
                    {receipt.receiverName}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 shrink-0">เลขบัญชี</span>
                  <span className="font-mono text-slate-700">{receipt.receiverAccount}</span>
                </div>
                <div className="border-t border-dashed border-slate-300 pt-1.5 flex justify-between items-center">
                  <span className="text-slate-600 font-bold">จำนวนเงิน</span>
                  <span className="text-base font-black text-emerald-700">
                    ฿{formatMoney(receipt.amount)}
                  </span>
                </div>
                {receipt.note && (
                  <div className="flex justify-between gap-2 pt-0.5">
                    <span className="text-slate-500 shrink-0">บันทึก</span>
                    <span className="text-slate-800 truncate">{receipt.note}</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={handleSaveSlipImage}
                  className="py-2 px-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[10px] flex flex-col items-center gap-0.5"
                >
                  <Download size={14} className="text-emerald-700" />
                  บันทึกสลิป
                </button>

                <button
                  type="button"
                  onClick={handleShareSlip}
                  className="py-2 px-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[10px] flex flex-col items-center gap-0.5"
                >
                  <Share2 size={14} className="text-sky-600" />
                  แชร์สลิป
                </button>

                <button
                  type="button"
                  onClick={handleSaveFavorite}
                  disabled={favSaved}
                  className={`py-2 px-1.5 rounded-xl font-bold text-[10px] flex flex-col items-center gap-0.5 ${
                    favSaved
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-100 hover:bg-amber-50 text-slate-800"
                  }`}
                >
                  <Star
                    size={14}
                    className={favSaved ? "fill-amber-500 text-amber-500" : "text-amber-500"}
                  />
                  {favSaved ? "บันทึกแล้ว" : "รายการโปรด"}
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs"
              >
                เสร็จสิ้น
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}