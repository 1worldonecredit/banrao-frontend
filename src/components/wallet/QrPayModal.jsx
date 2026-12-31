import React, { useState, useEffect, useRef } from 'react';
import { X, QrCode, Camera, ImagePlus, Download, Lock, CheckCircle2, Loader2 } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { announceTransferOut, announcePaymentOut } from '../../utils/banraoVoice';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

export default function QrPayModal({
  currentUser,
  defaultTab = 'receive', // 'receive' | 'scan'
  initialPayData = null,  // { code, name, amount, note, lockedAmount }
  onClose,
  onTransferSuccess
}) {
  const [tab, setTab] = useState(initialPayData ? 'scan' : defaultTab);
  const [myWallet, setMyWallet] = useState(null);
  const [reqAmount, setReqAmount] = useState('');
  const [reqNote, setReqNote] = useState('');

  const [scannedPay, setScannedPay] = useState(initialPayData);
  const [payAmount, setPayAmount] = useState(
    initialPayData?.amount > 0 ? String(initialPayData.amount) : ''
  );
  const [payNote, setPayNote] = useState(initialPayData?.note || '');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef(null);
  const myId = String(currentUser?.account_id || '');
  const myFullName =
    `${currentUser?.first_name || ''} ${currentUser?.last_name || ''}`.trim() ||
    currentUser?.nickname ||
    'ผู้ใช้งาน';

  // ดึงกระเป๋าเงินส่วนตัว
  useEffect(() => {
    if (!myId) return;
    fetch(`${API_URL}/api/wallets/my-all?account_id=${myId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.wallets) && d.wallets.length > 0) {
          const personal = d.wallets.find((w) => w.owner_type === 'PERSONAL') || d.wallets[0];
          setMyWallet(personal);
        }
      })
      .catch(() => {});
  }, [myId]);

  const qrPayload = myWallet?.public_code
    ? `BANRAO_PAY:${JSON.stringify({
        code: myWallet.public_code,
        name: myWallet.wallet_name || myFullName,
        amount: Number(reqAmount) > 0 ? Number(reqAmount) : 0,
        note: reqNote.trim()
      })}`
    : '';

  const qrImgUrl = qrPayload
    ? `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(qrPayload)}`
    : '';

  const parseQrText = async (decodedText) => {
    setErrorMsg('');
    const raw = String(decodedText || '').trim();

    // รองรับทั้งรูปแบบใหม่ BANRAO_PAY:{...} และรหัส BR-XXXXXXXXXX เดิม
    if (raw.startsWith('BANRAO_PAY:')) {
      try {
        const data = JSON.parse(raw.replace('BANRAO_PAY:', ''));
        if (!data.code) return setErrorMsg('QR Code นี้ไม่มีรหัสบัญชีปลายทาง');
        if (myWallet?.public_code && String(data.code).toUpperCase() === String(myWallet.public_code).toUpperCase()) {
          return setErrorMsg('ไม่สามารถโอนเงินเข้ากระเป๋าตัวเองได้');
        }
        const fixedAmt = Number(data.amount) > 0 ? Number(data.amount) : 0;
        setScannedPay({
          code: String(data.code).toUpperCase(),
          name: data.name || 'ผู้รับเงิน',
          amount: fixedAmt,
          note: data.note || '',
          lockedAmount: fixedAmt > 0
        });
        setPayAmount(fixedAmt > 0 ? String(fixedAmt) : '');
        setPayNote(data.note || '');
        setPin('');
        return;
      } catch {
        return setErrorMsg('รูปแบบ QR Code ไม่ถูกต้อง');
      }
    }

    if (/^BR-[A-Z0-9]+$/i.test(raw)) {
      try {
        const res = await fetch(`${API_URL}/api/wallets/lookup?code=${encodeURIComponent(raw.toUpperCase())}`);
        const d = await res.json();
        if (!d.success || !d.target) return setErrorMsg('ไม่พบรหัสบัญชีนี้ในระบบ');
        setScannedPay({
          code: d.target.public_code,
          name: d.target.wallet_name || d.target.public_code,
          amount: 0,
          note: '',
          lockedAmount: false
        });
        setPayAmount('');
        setPayNote('');
        setPin('');
        return;
      } catch {
        return setErrorMsg('ตรวจสอบบัญชีปลายทางไม่สำเร็จ');
      }
    }

    setErrorMsg('QR Code นี้ไม่ใช่ QR รับเงินของระบบบ้านเรา');
  };

  useEffect(() => {
    if (tab !== 'scan' || scannedPay) return;
    const html5Qr = new Html5Qrcode('banrao-pay-qr-reader');
    html5Qr
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          html5Qr.stop().catch(() => {});
          parseQrText(decodedText);
        },
        () => {}
      )
      .catch(() => setErrorMsg('เปิดกล้องไม่สำเร็จ กรุณาใช้ปุ่มเลือกรูป QR จากคลังภาพ'));

    return () => {
      if (html5Qr.isScanning) html5Qr.stop().catch(() => {});
    };
  }, [tab, scannedPay]);

  const handleScanFromGallery = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const html5Qr = new Html5Qrcode('banrao-pay-qr-tmp');
      const decoded = await html5Qr.scanFile(file, true);
      await parseQrText(decoded);
    } catch {
      setErrorMsg('ไม่พบ QR Code ในรูปภาพนี้');
    }
  };

  const handleConfirmTransfer = async (e) => {
    e.preventDefault();
    if (!myWallet?.wallet_id) return setErrorMsg('ไม่พบกระเป๋าเงินต้นทางของคุณ');
    const finalAmt = scannedPay?.lockedAmount ? scannedPay.amount : Number(payAmount);
    if (!finalAmt || finalAmt <= 0) return setErrorMsg('กรุณาระบุจำนวนเงิน');
    if (!/^\d{6}$/.test(pin)) return setErrorMsg('กรุณากรอกรหัส PIN ตัวเลข 6 หลัก');

    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`${API_URL}/api/wallets/transfer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from_wallet_id: myWallet.wallet_id,
          actor_account_id: myId,
          actor_name: myFullName,
          to_public_code: scannedPay.code,
          amount: finalAmt,
          tx_type: payNote.trim() ? 'PAY_SERVICE' : 'TRANSFER_OUT',
          note: payNote.trim(),
          pin
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.message || 'โอนเงินไม่สำเร็จ กรุณาตรวจสอบ PIN หรือยอดเงิน');
        return;
      }

      // ประกาศเสียงทันทีหลังโอนสำเร็จ
      if (payNote.trim()) {
        announcePaymentOut({ recipientName: scannedPay.name, amount: finalAmt, note: payNote.trim() });
      } else {
        announceTransferOut({ recipientName: scannedPay.name, amount: finalAmt });
      }

      onTransferSuccess?.({
        sender_name: myWallet.wallet_name || myFullName,
        sender_code: myWallet.public_code,
        receiver_code: scannedPay.code,
        receiver_name: scannedPay.name,
        amount: finalAmt,
        note: payNote.trim(),
        tx_ref: data.tx_ref || `TX-${Date.now().toString().slice(-8)}`,
        created_at: new Date().toISOString()
      });
      onClose();
    } catch {
      setErrorMsg('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl overflow-hidden text-xs">
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white">
          <strong className="text-sm flex items-center gap-1.5"><QrCode size={16} /> QR รับเงิน / สแกนโอน</strong>
          <button type="button" onClick={onClose} className="p-1 rounded-full hover:bg-white/20"><X size={16} /></button>
        </div>

        {!initialPayData && (
          <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 font-bold">
            <button type="button" onClick={() => { setTab('receive'); setScannedPay(null); setErrorMsg(''); }} className={`py-2.5 flex items-center justify-center gap-1 ${tab === 'receive' ? 'text-emerald-700 border-b-2 border-emerald-600 bg-white' : 'text-slate-500'}`}>
              <QrCode size={14} /> สร้าง QR รับเงิน
            </button>
            <button type="button" onClick={() => { setTab('scan'); setErrorMsg(''); }} className={`py-2.5 flex items-center justify-center gap-1 ${tab === 'scan' ? 'text-emerald-700 border-b-2 border-emerald-600 bg-white' : 'text-slate-500'}`}>
              <Camera size={14} /> สแกนจ่าย / โอน
            </button>
          </div>
        )}

        <div className="p-4">
          {tab === 'receive' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold text-slate-600">จำนวนเงิน (บาท)</label>
                  <input
                    type="number"
                    min="0"
                    value={reqAmount}
                    onChange={(e) => setReqAmount(e.target.value)}
                    placeholder="ไม่ระบุก็ได้"
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300 outline-none focus:border-emerald-500 font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600">หมายเหตุ (ค่าอะไร)</label>
                  <input
                    type="text"
                    value={reqNote}
                    onChange={(e) => setReqNote(e.target.value)}
                    placeholder="เช่น ค่าน้ำประปา"
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300 outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex flex-col items-center p-3 bg-emerald-50/70 rounded-2xl border border-emerald-200 text-center">
                {qrImgUrl ? (
                  <img src={qrImgUrl} alt="Receive QR" className="w-48 h-48 rounded-xl bg-white p-2 shadow-sm" />
                ) : (
                  <div className="w-48 h-48 flex items-center justify-center text-slate-400">
                    <Loader2 size={24} className="animate-spin" />
                  </div>
                )}
                <div className="mt-2 font-extrabold text-slate-800 text-sm">{myWallet?.wallet_name || myFullName}</div>
                {myWallet?.public_code && (
                  <div className="text-[11px] font-mono text-emerald-700 font-bold">{myWallet.public_code}</div>
                )}
                {Number(reqAmount) > 0 && (
                  <div className="text-base font-black text-emerald-700">฿{Number(reqAmount).toLocaleString()} บาท</div>
                )}
                {reqNote.trim() && <div className="text-[11px] text-slate-600">รายการ: {reqNote.trim()}</div>}
                {qrImgUrl && (
                  <a
                    href={qrImgUrl}
                    download={`banrao-pay-${myWallet?.public_code || myId}.png`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 text-white font-bold"
                  >
                    <Download size={13} /> บันทึกรูป QR
                  </a>
                )}
              </div>
            </div>
          )}

          {tab === 'scan' && !scannedPay && (
            <div className="space-y-3">
              <div id="banrao-pay-qr-reader" className="w-full rounded-xl overflow-hidden bg-slate-100 min-h-[220px]" />
              <div id="banrao-pay-qr-tmp" className="hidden" />
              {errorMsg && <div className="text-rose-600 bg-rose-50 p-2 rounded-xl text-center">{errorMsg}</div>}
              <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={handleScanFromGallery} />
              <button type="button" onClick={() => fileInputRef.current?.click()} className="w-full py-2.5 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 font-bold flex items-center justify-center gap-1.5">
                <ImagePlus size={16} /> เลือกรูป QR จากคลังภาพ
              </button>
            </div>
          )}

          {tab === 'scan' && scannedPay && (
            <form onSubmit={handleConfirmTransfer} className="space-y-3">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
                <div className="text-[11px] text-emerald-700 font-bold">โอนเงินไปยัง</div>
                <div className="text-sm font-black text-slate-800">{scannedPay.name}</div>
                <div className="text-[11px] font-mono text-slate-500">{scannedPay.code}</div>
                {scannedPay.note && <div className="text-xs text-slate-700 font-bold">ค่า: {scannedPay.note}</div>}
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                  จำนวนเงิน (บาท) {scannedPay.lockedAmount && <span className="text-emerald-600 flex items-center gap-0.5"><Lock size={10} /> กำหนดจากผู้รับ</span>}
                </label>
                <input
                  type="number"
                  value={payAmount}
                  disabled={scannedPay.lockedAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className={`w-full mt-1 px-3 py-2 rounded-xl border font-black text-base ${scannedPay.lockedAmount ? 'bg-slate-100 text-emerald-700 border-slate-200' : 'border-slate-300'}`}
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600">รหัส PIN 6 หลัก ยืนยันการโอน</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="กรอก PIN 6 หลัก"
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300 tracking-[0.4em] text-center font-black text-base outline-none focus:border-emerald-500"
                />
              </div>

              {errorMsg && <div className="text-rose-600 bg-rose-50 p-2 rounded-xl text-center">{errorMsg}</div>}

              <div className="flex gap-2">
                {!initialPayData && (
                  <button type="button" onClick={() => setScannedPay(null)} className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold">
                    สแกนใหม่
                  </button>
                )}
                <button type="submit" disabled={loading} className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1">
                  {loading ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} ยืนยันโอนเงิน
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
