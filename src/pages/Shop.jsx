import React, { useEffect, useState, useCallback } from 'react';
import { Store, Clock, CheckCircle2 } from 'lucide-react';
import ShopApplyModal from '../components/shop/ShopApplyModal';
import TopNavbar from '../components/TopNavbar';
import BottomNavbar from '../components/BottomNavbar';

const API_BASE = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

export default function Shop() {
    // ดึง account_id จาก localStorage (ปรับชื่อ key ให้ตรงกับที่เว็บคุณใช้เก็บ user)
    const savedUser = JSON.parse(localStorage.getItem('banrao_user') || localStorage.getItem('user') || '{}');
    const accountId = savedUser.account_id || savedUser.id || '';

    const [shopStatus, setShopStatus] = useState({
        loading: true,
        has_approved_shop: false,
        has_pending_shop: false
    });
    const [showApplyModal, setShowApplyModal] = useState(false);

    const checkMyShopStatus = useCallback(async () => {
        if (!accountId) {
            setShopStatus((prev) => ({ ...prev, loading: false }));
            return;
        }
        try {
            const res = await fetch(`${API_BASE}/api/shops/my?account_id=${encodeURIComponent(accountId)}`);
            const data = await res.json();
            if (data.success) {
                setShopStatus({
                    loading: false,
                    has_approved_shop: Boolean(data.has_approved_shop),
                    has_pending_shop: Boolean(data.has_pending_shop)
                });
            }
        } catch {
            setShopStatus((prev) => ({ ...prev, loading: false }));
        }
    }, [accountId]);

    useEffect(() => {
        checkMyShopStatus();
    }, [checkMyShopStatus]);

    return (
        <div className="max-w-3xl mx-auto px-3 pt-24 pb-24 space-y-4">
          <TopNavbar />
          {/* <TopNavbar />  <-- ถ้าหน้าอื่น import ไว้ในไฟล์ ให้เปิดใช้บรรทัดนี้ */}
            {/* แบนเนอร์คำขอเปิดร้าน: ซ่อนตลอดไปทันทีเมื่อมีร้านที่อนุมัติแล้ว */}
            {!shopStatus.loading && !shopStatus.has_approved_shop && (
                <div className="bg-gradient-to-r from-emerald-700 to-teal-600 text-white rounded-2xl p-4 shadow-md flex items-center justify-between gap-3">
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5 font-extrabold text-sm">
                            <Store size={18} />
                            <span>เปิดร้านค้าบน Banrao</span>
                        </div>
                        {shopStatus.has_pending_shop ? (
                            <div className="flex items-center gap-1 text-xs text-amber-200 font-medium">
                                <Clock size={14} />
                                <span>ส่งคำขอเปิดร้านแล้ว กำลังรอแอดมินตรวจสอบอนุมัติ</span>
                            </div>
                        ) : (
                            <p className="text-xs text-emerald-100">
                                ลงขายสินค้าได้ทั้งหน้าร้าน ออนไลน์ แผนที่ใกล้ฉัน และปักตะกร้าในวิดีโอ
                            </p>
                        )}
                    </div>

                    {!shopStatus.has_pending_shop && (
                        <button
                            onClick={() => setShowApplyModal(true)}
                            className="shrink-0 px-3.5 py-2 rounded-xl bg-white text-emerald-800 font-extrabold text-xs shadow hover:bg-emerald-50 transition"
                        >
                            ขอเปิดร้านค้า
                        </button>
                    )}
                </div>
            )}

            {/* พื้นที่แสดงสินค้า (จะนำ Component สุ่มสินค้า / ขายดี / ใกล้ฉัน มาเสียบในขั้นถัดไป) */}
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-slate-400 space-y-2">
                <Store size={36} className="mx-auto text-amber-500" />
                <div className="font-bold text-slate-700 text-sm">ตลาดสินค้าชุมชน Banrao</div>
                <div className="text-xs">พร้อมรองรับการแสดงสินค้าแบบสุ่ม ขายดี และแผนที่ใกล้ฉัน</div>
            </div>

              <BottomNavbar />
            {/* <BottomNavbar /> <-- ถ้าหน้าอื่น import ไว้ในไฟล์ ให้เปิดใช้บรรทัดนี้ */}

            <ShopApplyModal
                isOpen={showApplyModal}
                onClose={() => setShowApplyModal(false)}
                accountId={accountId}
                onSuccess={() => checkMyShopStatus()}
            />
        </div>
    );
}