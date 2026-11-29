import React, { useEffect, useState, useCallback } from 'react';
import {
    Store, Clock, Search, MapPin, Flame, Sparkles, Tag,
    SlidersHorizontal, ShoppingBag, Star, ChevronRight
} from 'lucide-react';
import ShopApplyModal from '../components/shop/ShopApplyModal';

const API_BASE = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

const FEED_TABS = [
    { id: 'RECOMMENDED', label: 'แนะนำ', icon: Sparkles },
    { id: 'BEST_SELLER', label: 'ขายดี', icon: Flame },
    { id: 'NEARBY', label: 'ใกล้ฉัน 5 กม.', icon: MapPin },
    { id: 'FLASH_DEAL', label: 'ลดเวลาจำกัด', icon: Tag }
];

export default function Shop() {
    const userData = JSON.parse(localStorage.getItem('userData') || '{}');
    const accountId = userData.account_id || userData.id || '';

    const [shopStatus, setShopStatus] = useState({
        loading: true,
        has_approved_shop: false,
        has_pending_shop: false
    });
    const [showApplyModal, setShowApplyModal] = useState(false);

    // ข้อมูลกลางจากฐานข้อมูล (ไม่ฝังโค้ด)
    const [shopTypes, setShopTypes] = useState([]);
    const [selectedTypeId, setSelectedTypeId] = useState('ALL');
    const [activeTab, setActiveTab] = useState('RECOMMENDED');
    const [searchQuery, setSearchQuery] = useState('');

    // รายการสินค้า (พร้อมเชื่อม API สินค้าจริงในขั้นถัดไป)
    const [products, setProducts] = useState([]);
    const [loadingProducts, setLoadingProducts] = useState(false);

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
        fetch(`${API_BASE}/api/shop-types`)
            .then((r) => r.json())
            .then((data) => {
                if (data.success && Array.isArray(data.items)) {
                    setShopTypes(data.items);
                }
            })
            .catch(() => {});
    }, [checkMyShopStatus]);

    return (
        <div className="w-full max-w-[1440px] mx-auto px-2 sm:px-4 lg:px-6 pt-3 pb-8 space-y-3">
            {/* 1. แถบค้นหา + ตัวกรอง (Sticky ด้านบนของพื้นที่เลื่อน) */}
            <div className="sticky top-0 z-20 bg-[#f8fafc]/95 backdrop-blur-md py-1.5 -mx-2 px-2 sm:-mx-4 sm:px-4 lg:-mx-6 lg:px-6">
                <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="ค้นหาสินค้า ร้านค้า หรือบริการใกล้คุณ..."
                            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-full shadow-sm focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={() => setActiveTab('NEARBY')}
                        className="shrink-0 flex items-center gap-1 px-3 py-2 rounded-full bg-white border border-slate-200 text-slate-700 text-xs font-bold shadow-sm hover:border-emerald-500 hover:text-emerald-700"
                    >
                        <SlidersHorizontal size={14} />
                        <span className="hidden sm:inline">ตัวกรอง</span>
                    </button>
                </div>
            </div>

            {/* 2. แบนเนอร์ขอเปิดร้านค้า: ซ่อนถาวรทันทีเมื่อมีร้านที่อนุมัติแล้ว */}
            {!shopStatus.loading && !shopStatus.has_approved_shop && (
                <div className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-600 text-white rounded-xl sm:rounded-2xl px-3.5 py-3 shadow-sm flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 font-extrabold text-xs sm:text-sm">
                            <Store size={16} className="shrink-0" />
                            <span className="truncate">เปิดร้านค้าชุมชนบน Banrao</span>
                        </div>
                        {shopStatus.has_pending_shop ? (
                            <div className="flex items-center gap-1 text-[11px] sm:text-xs text-amber-200 font-medium">
                                <Clock size={13} className="shrink-0" />
                                <span className="truncate">ส่งคำขอเปิดร้านแล้ว กำลังรอแอดมินตรวจสอบอนุมัติ</span>
                            </div>
                        ) : (
                            <p className="text-[11px] sm:text-xs text-emerald-100 line-clamp-1">
                                ขายได้ทั้งหน้าร้าน ออนไลน์ แผนที่ใกล้ฉัน และปักตะกร้าในวิดีโอ
                            </p>
                        )}
                    </div>

                    {!shopStatus.has_pending_shop && (
                        <button
                            onClick={() => setShowApplyModal(true)}
                            className="shrink-0 px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg bg-white text-emerald-800 font-extrabold text-[11px] sm:text-xs shadow hover:bg-emerald-50 transition"
                        >
                            ขอเปิดร้านค้า
                        </button>
                    )}
                </div>
            )}

            {/* 3. แถบหมวดหมู่ร้านค้า (ดึงจาก master_shop_types ไม่ฝังโค้ด) */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                <button
                    type="button"
                    onClick={() => setSelectedTypeId('ALL')}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition border ${
                        selectedTypeId === 'ALL'
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-400'
                    }`}
                >
                    ทั้งหมด
                </button>
                {shopTypes.map((t) => (
                    <button
                        key={t.shop_type_id}
                        type="button"
                        onClick={() => setSelectedTypeId(String(t.shop_type_id))}
                        className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold transition border ${
                            selectedTypeId === String(t.shop_type_id)
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-400'
                        }`}
                    >
                        {t.name_th}
                    </button>
                ))}
            </div>

            {/* 4. แท็บฟีดอัจฉริยะ (แนะนำสุ่มทุก 1 ชม. / ขายดี / ใกล้ฉัน / ลดเวลาจำกัด) */}
            <div className="flex items-center justify-between border-b border-slate-200">
                <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar">
                    {FEED_TABS.map((tab) => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`shrink-0 flex items-center gap-1 px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-extrabold border-b-2 transition ${
                                    active
                                        ? 'border-emerald-600 text-emerald-700'
                                        : 'border-transparent text-slate-500 hover:text-slate-700'
                                }`}
                            >
                                <Icon size={14} />
                                <span>{tab.label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* 5. ตารางการ์ดสินค้า (มือถือ 3 การ์ดเต็มขอบ | แท็บเล็ต 4-5 | คอม 6-8 ไม่ยืดภาพ) */}
            {loadingProducts ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-1.5 sm:gap-2.5">
                    {Array.from({ length: 12 }).map((_, i) => (
                        <div key={i} className="bg-white rounded-lg border border-slate-100 overflow-hidden animate-pulse">
                            <div className="aspect-square bg-slate-200" />
                            <div className="p-2 space-y-1.5">
                                <div className="h-2.5 bg-slate-200 rounded w-4/5" />
                                <div className="h-3 bg-slate-200 rounded w-1/2" />
                            </div>
                        </div>
                    ))}
                </div>
            ) : products.length === 0 ? (
                <div className="bg-white border border-slate-200/80 rounded-2xl py-12 px-4 text-center space-y-2.5">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                        <ShoppingBag size={24} />
                    </div>
                    <div className="font-extrabold text-slate-800 text-sm">ยังไม่มีสินค้าในหมวดหมู่นี้</div>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                        เมื่อร้านค้าได้รับอนุมัติและลงขายสินค้า รายการสินค้าจะแสดงที่นี่แบบสุ่มอัจฉริยะทุก 1 ชั่วโมง
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-1.5 sm:gap-2.5">
                    {products.map((item) => (
                        <div
                            key={item.product_id}
                            className="group bg-white rounded-lg sm:rounded-xl border border-slate-200/80 overflow-hidden shadow-xs hover:shadow-md hover:border-emerald-300 transition flex flex-col cursor-pointer"
                        >
                            {/* รูปสินค้า 1:1 ไม่ยืดเต็มจอ */}
                            <div className="relative aspect-square w-full bg-slate-100 overflow-hidden">
                                <img
                                    src={item.image_url}
                                    alt={item.name}
                                    loading="lazy"
                                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                                />
                                {item.is_paid_boost && (
                                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-extrabold shadow">
                                        แนะนำ
                                    </span>
                                )}
                                {item.discount_percent > 0 && (
                                    <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-extrabold shadow">
                                        -{item.discount_percent}%
                                    </span>
                                )}
                            </div>

                            {/* รายละเอียดการ์ดแบบกระชับ อ่านง่ายทั้ง 3 การ์ดบนมือถือ */}
                            <div className="p-1.5 sm:p-2 flex-1 flex flex-col justify-between gap-1">
                                <h3 className="text-[11px] sm:text-xs font-semibold text-slate-800 line-clamp-2 leading-tight">
                                    {item.name}
                                </h3>
                                <div className="space-y-0.5">
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-xs sm:text-sm font-extrabold text-emerald-700">
                                            ฿{Number(item.price || 0).toLocaleString()}
                                        </span>
                                        {item.unit_name && (
                                            <span className="text-[9px] text-slate-400 truncate">/{item.unit_name}</span>
                                        )}
                                    </div>
                                    <div className="flex items-center justify-between text-[9px] sm:text-[10px] text-slate-400">
                                        <span className="flex items-center gap-0.5">
                                            <Star size={10} className="fill-amber-400 text-amber-400" />
                                            {item.rating || '5.0'}
                                        </span>
                                        <span className="truncate">ขายแล้ว {item.sold_count || 0}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <ShopApplyModal
                isOpen={showApplyModal}
                onClose={() => setShowApplyModal(false)}
                accountId={accountId}
                onSuccess={() => checkMyShopStatus()}
            />
        </div>
    );
}