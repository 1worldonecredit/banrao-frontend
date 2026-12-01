import React, { useState, useEffect } from "react";
import {
  CheckCircle2,
  ShieldCheck,
  Download,
  Share2,
  Star,
  X,
  ArrowDown,
  Delete,
  Loader2,
  Lock,
} from "lucide-react";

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

// วาดสลิปเป็นรูปภาพ PNG ความละเอียดสูง (ไม่ต้องลง Library เพิ่ม)
function renderSlipToBlob(slip) {
  return new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 1040;
    const ctx = canvas.getContext("2d");

    // พื้นหลังการ์ด
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, 720, 1040);

    // แถบหัวสีเขียวมรกต
    const grad = ctx.createLinearGradient(0, 0, 720, 220);
    grad.addColorStop(0, "#047857");
    grad.addColorStop(1, "#065f46");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 720, 220);

    // โลโก้ & สถานะสำเร็จ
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

    // กล่องข้อมูลหลัก
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(40, 250, 640, 660, 24);
    ctx.fill();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.stroke();

    // รหัสอ้างอิง
    ctx.textAlign = "left";
    ctx.fillStyle = "#64748b";
    ctx.font = "20px sans-serif";
    ctx.fillText("รหัสอ้างอิง (Ref)", 80, 310);
    ctx.textAlign = "right";
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 20px monospace";
    ctx.fillText(slip.txRef || "-", 640, 310);

    // เส้นคั่น
    ctx.strokeStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.moveTo(80, 340);
    ctx.lineTo(640, 340);
    ctx.stroke();

    // ผู้โอน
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

    // ผู้รับ
    ctx.fillStyle = "#64748b";
    ctx.font = "20px sans-serif";
    ctx.fillText("ไปยังบัญชี", 80, 530);
    ctx.fillStyle = "#047857";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(slip.receiverName || "-", 80, 568);
    ctx.fillStyle = "#475569";
    ctx.font = "20px sans-serif";
    ctx.fillText(`${slip.receiverBank || "Banrao Wallet"} • ${slip.receiverAccount || "-"}`, 80, 600);

    // เส้นคั่น
    ctx.strokeStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.moveTo(80, 640);
    ctx.lineTo(640, 640);
    ctx.stroke();

    // จำนวนเงิน
    ctx.fillStyle = "#64748b";
    ctx.font = "22px sans-serif";
    ctx.fillText("จำนวนเงิน", 80, 705);
    ctx.textAlign = "right";
    ctx.fillStyle = "#047857";
    ctx.font = "bold 40px sans-serif";
    ctx.fillText(`฿${formatMoney(slip.amount)}`, 640, 710);

    // ค่าธรรมเนียม
    ctx.textAlign = "left";
    ctx.fillStyle = "#64748b";
    ctx.font = "20px sans-serif";
    ctx.fillText("ค่าธรรมเนียม", 80, 765);
    ctx.textAlign = "right";
    ctx.fillStyle = "#0f172a";
    ctx.font = "22px sans-serif";
    ctx.fillText(`฿${formatMoney(slip.fee || 0)}`, 640, 765);

    // บันทึกช่วยจำ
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

    // ท้ายสลิป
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

  const handlePinDigit = async (digit) => {
    if (submitting || pin.length >= 6) return;
    const nextPin = pin + digit;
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
    <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-3xl bg-white text-slate-900 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* ================= STEP 1: สลิปตรวจสอบก่อนยืนยัน ================= */}
        {step === "REVIEW" && (
          <div>
            <div className="bg-emerald-700 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold text-base">
                <ShieldCheck size={20} className="text-amber-300" />
                ตรวจสอบข้อมูลการโอน
              </div>
              <button type="button" onClick={onClose} className="p-1 rounded-full hover:bg-white/15">
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                <div>
                  <div className="text-[11px] text-slate-500">จากบัญชี</div>
                  <div className="font-bold text-slate-900">{transferData.senderName || "บัญชีของฉัน"}</div>
                  <div className="text-xs text-slate-500 font-mono">{transferData.senderAccount || "-"}</div>
                </div>

                <div className="flex justify-center">
                  <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <ArrowDown size={15} />
                  </div>
                </div>

                <div>
                  <div className="text-[11px] text-slate-500">ไปยังบัญชี</div>
                  <div className="font-bold text-emerald-700">{transferData.receiverName || "-"}</div>
                  <div className="text-xs text-slate-600 font-mono">
                    {transferData.receiverBank || "Banrao Wallet"} • {transferData.receiverAccount}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs text-emerald-800 font-semibold">จำนวนเงินโอน</div>
                  <div className="text-[11px] text-emerald-700">ค่าธรรมเนียม ฿{formatMoney(transferData.fee || 0)}</div>
                </div>
                <div className="text-2xl font-black text-emerald-700">
                  ฿{formatMoney(transferData.amount)}
                </div>
              </div>

              {transferData.note && (
                <div className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3 py-2 border border-slate-200">
                  <span className="font-bold">บันทึกช่วยจำ:</span> {transferData.note}
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-3 rounded-xl border border-slate-300 text-slate-700 font-bold text-sm hover:bg-slate-50"
                >
                  แก้ไข
                </button>
                <button
                  type="button"
                  onClick={() => setStep("PIN")}
                  className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-lg"
                >
                  ยืนยันการโอน
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= STEP 2: ใส่รหัส PIN 6 หลัก ================= */}
        {step === "PIN" && (
          <div className="p-6 text-center">
            <div className="flex justify-between items-center mb-4">
              <button
                type="button"
                onClick={() => { setPin(""); setStep("REVIEW"); }}
                className="text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                ← ย้อนกลับ
              </button>
              <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>

            <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-3">
              <Lock size={22} />
            </div>
            <h3 className="font-extrabold text-lg text-slate-900">ใส่รหัส PIN 6 หลัก</h3>
            <p className="text-xs text-slate-500 mt-1">
              ยืนยันการโอนเงิน ฿{formatMoney(transferData.amount)} ไปยัง {transferData.receiverName}
            </p>

            {/* จุดแสดง PIN */}
            <div className="flex justify-center gap-3 my-6">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className={`w-3.5 h-3.5 rounded-full transition-all ${
                    pin.length > i ? "bg-emerald-600 scale-110" : "bg-slate-200"
                  }`}
                />
              ))}
            </div>

            {errorMsg && (
              <div className="mb-3 text-xs font-bold text-rose-600 bg-rose-50 py-2 px-3 rounded-xl">
                {errorMsg}
              </div>
            )}

            {submitting ? (
              <div className="py-10 flex flex-col items-center gap-2 text-emerald-700 font-bold text-sm">
                <Loader2 size={28} className="animate-spin" />
                กำลังดำเนินการโอนเงิน...
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5 max-w-[260px] mx-auto">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "DEL"].map((key, idx) => {
                  if (key === "") return <div key={idx} />;
                  if (key === "DEL") {
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPin((p) => p.slice(0, -1))}
                        className="h-14 rounded-2xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                      >
                        <Delete size={20} />
                      </button>
                    );
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handlePinDigit(key)}
                      className="h-14 rounded-2xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 text-xl font-extrabold text-slate-800 active:scale-95 transition"
                    >
                      {key}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= STEP 3: สลิปโอนเงินสำเร็จ (ค้างหน้าสลิป) ================= */}
        {step === "SUCCESS" && receipt && (
          <div>
            <div className="bg-gradient-to-br from-emerald-600 to-emerald-800 text-white px-5 py-5 text-center relative">
              <CheckCircle2 size={44} className="mx-auto text-amber-300 mb-2" />
              <div className="text-lg font-black">โอนเงินสำเร็จ</div>
              <div className="text-xs text-emerald-100 mt-0.5">{formatThaiDateTime(receipt.createdAt)}</div>
              <div className="text-[11px] font-mono text-emerald-200 mt-1">Ref: {receipt.txRef}</div>
            </div>

            <div className="p-5 space-y-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">จาก</span>
                  <span className="font-bold text-slate-900 text-right">{receipt.senderName || "บัญชีของฉัน"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">ไปยัง</span>
                  <span className="font-bold text-emerald-700 text-right">{receipt.receiverName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">เลขบัญชี</span>
                  <span className="font-mono text-slate-700">{receipt.receiverAccount}</span>
                </div>
                <div className="border-t border-dashed border-slate-300 pt-2.5 flex justify-between items-center">
                  <span className="text-slate-600 font-bold">จำนวนเงิน</span>
                  <span className="text-xl font-black text-emerald-700">฿{formatMoney(receipt.amount)}</span>
                </div>
                {receipt.note && (
                  <div className="flex justify-between pt-1">
                    <span className="text-slate-500">บันทึก</span>
                    <span className="text-slate-800">{receipt.note}</span>
                  </div>
                )}
              </div>

              {/* ปุ่ม บันทึก / แชร์ / บันทึกรายการโปรด */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleSaveSlipImage}
                  className="py-2.5 px-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] flex flex-col items-center gap-1"
                >
                  <Download size={17} className="text-emerald-700" />
                  บันทึกสลิป
                </button>

                <button
                  type="button"
                  onClick={handleShareSlip}
                  className="py-2.5 px-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] flex flex-col items-center gap-1"
                >
                  <Share2 size={17} className="text-sky-600" />
                  แชร์สลิป
                </button>

                <button
                  type="button"
                  onClick={handleSaveFavorite}
                  disabled={favSaved}
                  className={`py-2.5 px-2 rounded-xl font-bold text-[11px] flex flex-col items-center gap-1 ${
                    favSaved
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-100 hover:bg-amber-50 text-slate-800"
                  }`}
                >
                  <Star size={17} className={favSaved ? "fill-amber-500 text-amber-500" : "text-amber-500"} />
                  {favSaved ? "บันทึกแล้ว" : "รายการโปรด"}
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm"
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