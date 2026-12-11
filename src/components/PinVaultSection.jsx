import React, { useState, useEffect, useCallback } from 'react';
import {
    KeyRound,
    Eye,
    EyeOff,
    RefreshCw,
    ShieldCheck,
    CheckCircle2,
    AlertCircle,
    X,
    ArrowRight,
    RotateCcw,
} from 'lucide-react';
import CompactNumPad from './CompactNumPad';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

export default function PinVaultSection({ accountId }) {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [revealedMap, setRevealedMap] = useState(null);
    const [showUnlockModal, setShowUnlockModal] = useState(false);
    const [unlockPin, setUnlockPin] = useState('');
    const [unlocking, setUnlocking] = useState(false);

    // ฟอร์มตั้งเป็นรหัสเดียวกันทุกตาราง (แบ่งทีละขั้นเพื่อใช้แป้นตัวเลขเล็ก ไม่ซ้อนกัน)
    const [showSyncForm, setShowSyncForm] = useState(false);
    const [syncStep, setSyncStep] = useState(1);
    const [currentFinPin, setCurrentFinPin] = useState('');
    const [newUnifiedPin, setNewUnifiedPin] = useState('');
    const [syncing, setSyncing] = useState(false);
    const [feedback, setFeedback] = useState(null);

    const loadSummary = useCallback(async () => {
        if (!accountId) return;
        setLoading(true);
        try {
            const res = await fetch(`${API_URL}/api/profile/pins/summary?account_id=${encodeURIComponent(accountId)}`);
            const data = await res.json().catch(() => ({}));
            if (data.success) setItems(data.items || []);
        } finally {
            setLoading(false);
        }
    }, [accountId]);

    useEffect(() => {
        loadSummary();
    }, [loadSummary]);

    const hasFinancePin = Boolean(items.find((i) => i.key === 'FINANCE')?.is_set);

    const openSyncForm = () => {
        if (showSyncForm) {
            setShowSyncForm(false);
            return;
        }
        setFeedback(null);
        setCurrentFinPin('');
        setNewUnifiedPin('');
        setSyncStep(hasFinancePin ? 1 : 2);
        setShowSyncForm(true);
    };

    const handleUnlockReveal = async (e) => {
        e?.preventDefault();
        if (unlockPin.length < 6) return;
        setUnlocking(true);
        setFeedback(null);
        try {
            const res = await fetch(`${API_URL}/api/profile/pins/reveal`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ account_id: accountId, finance_pin: unlockPin }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) {
                setFeedback({ type: 'error', text: data.message || 'รหัสการเงินไม่ถูกต้อง' });
                setUnlockPin('');
                return;
            }
            setRevealedMap(data.revealed);
            setShowUnlockModal(false);
            setUnlockPin('');
        } finally {
            setUnlocking(false);
        }
    };

    const handleSyncAllPins = async (e) => {
        e?.preventDefault();
        if (!/^\d{6}$/.test(newUnifiedPin)) {
            setFeedback({ type: 'error', text: 'กรุณากดรหัส PIN ใหม่เป็นตัวเลข 6 หลัก' });
            return;
        }
        setSyncing(true);
        setFeedback(null);
        try {
            const res = await fetch(`${API_URL}/api/profile/pins/sync-all`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    account_id: accountId,
                    current_finance_pin: currentFinPin,
                    new_pin: newUnifiedPin,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) {
                setFeedback({ type: 'error', text: data.message || 'อัปเดตรหัสไม่สำเร็จ' });
                return;
            }
            setFeedback({ type: 'success', text: data.message });
            setShowSyncForm(false);
            setCurrentFinPin('');
            setNewUnifiedPin('');
            setRevealedMap(null);
            await loadSummary();
        } finally {
            setSyncing(false);
        }
    };

    return (
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
                    <KeyRound size={15} className="text-amber-500 shrink-0" />
                    ศูนย์รวมรหัส PIN ความปลอดภัย
                </div>
                <div className="flex items-center gap-1.5">
                    {revealedMap ? (
                        <button
                            type="button"
                            onClick={() => setRevealedMap(null)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center gap-1"
                        >
                            <EyeOff size={12} /> ซ่อน
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={() => {
                                setUnlockPin('');
                                setShowUnlockModal(true);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-bold flex items-center gap-1"
                        >
                            <Eye size={12} /> ดูรหัส
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={openSyncForm}
                        className="px-2.5 py-1 rounded-lg bg-slate-900 text-amber-300 text-[11px] font-extrabold flex items-center gap-1"
                    >
                        <RefreshCw size={11} /> ตั้งเป็นรหัสเดียวกัน
                    </button>
                </div>
            </div>

            {feedback && (
                <div
                    className={`p-2.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border ${
                        feedback.type === 'success'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-red-50 text-red-700 border-red-200'
                    }`}
                >
                    {feedback.type === 'success' ? (
                        <CheckCircle2 size={14} className="shrink-0" />
                    ) : (
                        <AlertCircle size={14} className="shrink-0" />
                    )}
                    <span>{feedback.text}</span>
                </div>
            )}

            {/* รายการรหัส PIN ทุกจุด */}
            {loading ? (
                <div className="text-[11px] text-slate-400 py-3 text-center">กำลังโหลดข้อมูลรหัส PIN...</div>
            ) : (
                <div className="divide-y divide-slate-100">
                    {items.map((it) => (
                        <div key={it.key} className="py-2 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                                <div className="text-xs font-extrabold text-slate-800 truncate">{it.label}</div>
                                <div className="text-[10px] text-slate-500">
                                    {it.is_set ? 'ตั้งรหัสแล้ว' : 'ยังไม่ได้ตั้งรหัส'}
                                </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                                <span className="font-mono text-xs font-black tracking-widest px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800">
                                    {!it.is_set ? '------' : revealedMap ? revealedMap[it.key] || '••••••' : '••••••'}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (revealedMap) {
                                            setRevealedMap(null);
                                        } else {
                                            setUnlockPin('');
                                            setShowUnlockModal(true);
                                        }
                                    }}
                                    className="p-1 rounded-lg hover:bg-slate-100 text-slate-600"
                                    title="ดู/ซ่อนรหัส"
                                >
                                    {revealedMap ? <EyeOff size={14} /> : <Eye size={14} />}
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* ฟอร์มตั้ง PIN เป็นรหัสเดียวกันทุกตาราง (ใช้ CompactNumPad ทีละขั้น) */}
            {showSyncForm && (
                <form
                    onSubmit={handleSyncAllPins}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 max-w-[270px] mx-auto"
                >
                    <div className="flex items-center justify-between gap-1">
                        <div className="text-[11px] font-extrabold text-slate-800 flex items-center gap-1">
                            <ShieldCheck size={14} className="text-emerald-600 shrink-0" />
                            <span>
                                {hasFinancePin
                                    ? syncStep === 1
                                        ? 'ขั้นที่ 1/2: รหัสการเงินเดิม'
                                        : 'ขั้นที่ 2/2: ตั้งรหัส PIN ใหม่'
                                    : 'ตั้งรหัส PIN ใหม่ 6 หลัก'}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowSyncForm(false)}
                            className="p-0.5 text-slate-400 hover:text-slate-700"
                        >
                            <X size={14} />
                        </button>
                    </div>

                    {syncStep === 1 && hasFinancePin ? (
                        <>
                            <CompactNumPad
                                value={currentFinPin}
                                onChange={setCurrentFinPin}
                                maxLength={6}
                                mask={true}
                            />
                            <button
                                type="button"
                                disabled={currentFinPin.length < 6}
                                onClick={() => setSyncStep(2)}
                                className="w-full py-2 rounded-xl bg-slate-900 disabled:opacity-50 text-amber-300 text-xs font-extrabold flex items-center justify-center gap-1"
                            >
                                ถัดไป <ArrowRight size={13} />
                            </button>
                        </>
                    ) : (
                        <>
                            <CompactNumPad
                                value={newUnifiedPin}
                                onChange={setNewUnifiedPin}
                                maxLength={6}
                                mask={true}
                                disabled={syncing}
                            />
                            <div className="flex items-center gap-1.5">
                                {hasFinancePin && (
                                    <button
                                        type="button"
                                        disabled={syncing}
                                        onClick={() => setSyncStep(1)}
                                        className="px-2.5 py-2 rounded-xl bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1 shrink-0"
                                    >
                                        <RotateCcw size={12} /> เดิม
                                    </button>
                                )}
                                <button
                                    type="submit"
                                    disabled={syncing || newUnifiedPin.length < 6}
                                    className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold"
                                >
                                    {syncing ? 'กำลังอัปเดต...' : 'ยืนยันตั้งรหัสเดียวกัน'}
                                </button>
                            </div>
                        </>
                    )}
                </form>
            )}

            {/* Modal กรอกรหัสการเงินเพื่อกดรูปดวงตาดู (ใช้ CompactNumPad ขนาดเล็ก) */}
            {showUnlockModal && (
                <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-3">
                    <form
                        onSubmit={handleUnlockReveal}
                        className="bg-white rounded-2xl max-w-[265px] w-full p-3.5 space-y-2.5 shadow-2xl"
                    >
                        <div className="flex items-center justify-between">
                            <div className="text-xs font-extrabold text-slate-900">
                                ยืนยันรหัสการเงิน 6 หลัก
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowUnlockModal(false);
                                    setUnlockPin('');
                                }}
                                className="p-1 rounded-full hover:bg-slate-100 text-slate-400"
                            >
                                <X size={15} />
                            </button>
                        </div>

                        <CompactNumPad
                            value={unlockPin}
                            onChange={setUnlockPin}
                            maxLength={6}
                            mask={true}
                            disabled={unlocking}
                        />

                        <button
                            type="submit"
                            disabled={unlocking || unlockPin.length < 6}
                            className="w-full py-2 rounded-xl bg-slate-900 disabled:opacity-50 text-amber-300 text-xs font-extrabold"
                        >
                            {unlocking ? 'กำลังตรวจสอบ...' : 'ปลดล็อกดูรหัส'}
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
}