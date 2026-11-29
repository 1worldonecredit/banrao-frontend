import React, { useState, useEffect, useCallback } from 'react';
import { Crown, Search, KeyRound, CheckCircle2, AlertCircle, X } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

const TIER_META = {
    ALL: { label: 'ทั้งหมด' },
    VIP: { label: 'เลข VIP', bg: '#fef3c7', color: '#92400e' },
    SUPER_NICE: { label: 'สวยมาก', bg: '#ede9fe', color: '#5b21b6' },
    NICE_TIER_2: { label: 'สวยรอง', bg: '#dbeafe', color: '#1e40af' },
    NICE: { label: 'สวย', bg: '#dcfce7', color: '#166534' },
    LUCKY: { label: 'เลขมงคล', bg: '#fce7f3', color: '#9d174d' }
};

export default function PremiumNumberShop({ accountId, wallet, onPurchased }) {
    const [numbers, setNumbers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [tier, setTier] = useState('ALL');
    const [searchQ, setSearchQ] = useState('');

    // Modal ยืนยันการซื้อด้วย PIN
    const [selectedNum, setSelectedNum] = useState(null);
    const [pin, setPin] = useState('');
    const [buying, setBuying] = useState(false);
    const [feedback, setFeedback] = useState(null);

    const loadAvailable = useCallback(async () => {
        setLoading(true);
        try {
            const url = `${API_URL}/api/wallet/premium-numbers?tier=${encodeURIComponent(tier)}&q=${encodeURIComponent(searchQ)}`;
            const res = await fetch(url);
            const data = await res.json().catch(() => ({}));
            if (data.success) setNumbers(data.numbers || []);
        } finally {
            setLoading(false);
        }
    }, [tier, searchQ]);

    useEffect(() => {
        loadAvailable();
    }, [loadAvailable]);

    const handleConfirmBuy = async (e) => {
        e.preventDefault();
        if (!selectedNum) return;
        setBuying(true);
        setFeedback(null);
        try {
            const res = await fetch(`${API_URL}/api/wallet/premium-numbers/purchase`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    account_id: accountId,
                    wallet_id: wallet?.id,
                    number_id: selectedNum.id,
                    pin
                })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) {
                setFeedback({ type: 'error', text: data.message || 'ซื้อเลขสวยไม่สำเร็จ' });
                return;
            }
            setFeedback({ type: 'success', text: data.message });
            setSelectedNum(null);
            setPin('');
            await loadAvailable();
            if (typeof onPurchased === 'function') onPurchased(data);
        } catch (err) {
            setFeedback({ type: 'error', text: err.message });
        } finally {
            setBuying(false);
        }
    };

    const balance = Number(wallet?.balance || 0);

    return (
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
            <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                    <Crown size={18} className="text-amber-500" />
                    <span>เลือกซื้อเลขสวย (เปลี่ยน BANRAO ID ทันที)</span>
                </div>
            </div>

            {feedback && (
                <div
                    className={`p-3 rounded-xl mb-3 text-xs font-bold flex items-center gap-2 ${
                        feedback.type === 'success'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-red-50 text-red-700 border border-red-200'
                    }`}
                >
                    {feedback.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
                    <span>{feedback.text}</span>
                </div>
            )}

            {/* ค้นหา + กรองระดับ */}
            <div className="flex flex-wrap gap-2 mb-3">
                <div className="relative flex-1 min-w-[180px]">
                    <Search size={14} className="text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchQ}
                        onChange={(e) => setSearchQ(e.target.value)}
                        placeholder="ค้นหาเลขที่ชอบ เช่น 888, 999..."
                        className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-500"
                    />
                </div>
                <div className="flex flex-wrap gap-1.5">
                    {Object.entries(TIER_META).map(([k, v]) => (
                        <button
                            key={k}
                            type="button"
                            onClick={() => setTier(k)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                                tier === k
                                    ? 'bg-slate-900 text-amber-400 border-slate-900'
                                    : 'bg-slate-50 text-slate-600 border-slate-200'
                            }`}
                        >
                            {v.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* รายการเลขสวย */}
            {loading ? (
                <div className="py-10 text-center text-xs text-slate-400">กำลังโหลดคลังเลขสวย...</div>
            ) : numbers.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">ยังไม่มีเลขสวยที่เปิดขายในหมวดนี้</div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {numbers.map((n) => {
                        const tMeta = TIER_META[n.tier] || { label: n.tier, bg: '#f1f5f9', color: '#334155' };
                        const canAfford = balance >= Number(n.price);
                        return (
                            <div
                                key={n.id}
                                className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 hover:border-amber-400 transition"
                            >
                                <div>
                                    <div className="font-mono font-extrabold text-sm text-slate-900">
                                        {n.public_code}
                                    </div>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span
                                            style={{ background: tMeta.bg, color: tMeta.color }}
                                            className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                                        >
                                            {tMeta.label}
                                        </span>
                                        <span className="text-xs font-extrabold text-emerald-700">
                                            ฿{Number(n.price).toLocaleString('th-TH')}
                                        </span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setFeedback(null);
                                        setPin('');
                                        setSelectedNum(n);
                                    }}
                                    className={`px-3 py-2 rounded-xl text-xs font-bold ${
                                        canAfford
                                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                            : 'bg-slate-100 text-slate-500'
                                    }`}
                                >
                                    เลือกเลขนี้
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Modal ยืนยันด้วย PIN 6 หลัก */}
            {selectedNum && (
                <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                    <form
                        onSubmit={handleConfirmBuy}
                        className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl"
                    >
                        <div className="flex items-center justify-between mb-3">
                            <div className="font-extrabold text-slate-900 flex items-center gap-2">
                                <Crown size={18} className="text-amber-500" />
                                ยืนยันการเปลี่ยนเลขสวย
                            </div>
                            <button type="button" onClick={() => setSelectedNum(null)} className="text-slate-400">
                                <X size={18} />
                            </button>
                        </div>

                        <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1.5 mb-4 border border-slate-200">
                            <div className="flex justify-between">
                                <span className="text-slate-500">เลขเดิมของคุณ:</span>
                                <span className="font-mono font-bold text-slate-700">{wallet?.public_code}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">เลขใหม่ที่เลือก:</span>
                                <span className="font-mono font-extrabold text-emerald-700">{selectedNum.public_code}</span>
                            </div>
                            <div className="flex justify-between pt-1 border-t border-slate-200">
                                <span className="text-slate-500">ราคาที่หักจากกระเป๋า:</span>
                                <span className="font-extrabold text-amber-600">
                                    ฿{Number(selectedNum.price).toLocaleString('th-TH')}
                                </span>
                            </div>
                        </div>

                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4">
                            <label className="text-xs font-bold text-amber-800 flex items-center gap-1.5 mb-2">
                                <KeyRound size={14} /> กรอกรหัส PIN การเงิน 6 หลักเพื่อยืนยัน
                            </label>
                            <input
                                type="password"
                                inputMode="numeric"
                                maxLength={6}
                                required
                                value={pin}
                                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                placeholder="••••••"
                                className="w-full text-center tracking-[0.5em] font-bold py-2 rounded-xl border border-amber-300 bg-white"
                            />
                        </div>

                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setSelectedNum(null)}
                                className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 text-slate-600"
                            >
                                ยกเลิก
                            </button>
                            <button
                                type="submit"
                                disabled={buying || pin.length !== 6}
                                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white disabled:opacity-50"
                            >
                                {buying ? 'กำลังดำเนินการ...' : 'ยืนยัน PIN และเปลี่ยนเลขทันที'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}