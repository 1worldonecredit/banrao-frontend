import React, { useState, useEffect } from 'react';
import { Check } from 'lucide-react';

export default function PaymentSuccessOverlay() {
  const [overlay, setOverlay] = useState(null); // { title, amount, recipientName }

  useEffect(() => {
    let timer = null;
    const onSuccess = (e) => {
      const detail = e.detail || {};
      setOverlay({
        title: detail.title || 'โอนสำเร็จ',
        amount: Number(detail.amount || 0),
        recipientName: detail.recipientName || ''
      });
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        setOverlay(null);
      }, 2000); // แสดงเต็มจอ 2 วินาทีแล้วหายไปอัตโนมัติ
    };

    window.addEventListener('banraoPaymentSuccess', onSuccess);
    return () => {
      window.removeEventListener('banraoPaymentSuccess', onSuccess);
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (!overlay) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-emerald-600/95 backdrop-blur-md flex flex-col items-center justify-center text-white p-6 select-none animate-fadeIn">
      <div className="w-36 h-36 rounded-full bg-white flex items-center justify-center shadow-2xl mb-6 animate-bounce">
        <Check size={88} strokeWidth={4} className="text-emerald-600" />
      </div>

      <div className="text-4xl sm:text-5xl font-black tracking-wide drop-shadow-md">
        {overlay.title}
      </div>

      {overlay.amount > 0 && (
        <div className="mt-3 text-3xl sm:text-4xl font-extrabold text-amber-300 drop-shadow">
          ฿{overlay.amount.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
        </div>
      )}

      {overlay.recipientName && (
        <div className="mt-2 text-lg sm:text-xl font-bold text-emerald-50">
          ไปยัง {overlay.recipientName}
        </div>
      )}
    </div>
  );
}
