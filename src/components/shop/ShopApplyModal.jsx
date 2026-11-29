import React, { useEffect, useState } from 'react';
import { Store, X, MapPin, CheckCircle2, Loader2 } from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

export default function ShopApplyModal({ isOpen, onClose, accountId, onSuccess }) {
    const [shopTypes, setShopTypes] = useState([]);
    const [loadingTypes, setLoadingTypes] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [locating, setLocating] = useState(false);
    const [error, setError] = useState('');

    const [form, setForm] = useState({
        shop_name: '',
        shop_type_id: '',
        phone: '',
        address: '',
        lat: '',
        lng: '',
        description: '',
        vat_registered: false,
        tax_id: '',
        branch_name: 'สำนักงานใหญ่'
    });

    useEffect(() => {
        if (!isOpen) return;
        setError('');
        setLoadingTypes(true);
        fetch(`${API_BASE}/api/shop-types`)
            .then((r) => r.json())
            .then((data) => {
                if (data.success && Array.isArray(data.items)) {
                    setShopTypes(data.items);
                    if (data.items.length > 0 && !form.shop_type_id) {
                        setForm((prev) => ({ ...prev, shop_type_id: String(data.items[0].shop_type_id) }));
                    }
                }
            })
            .catch(() => setError('โหลดประเภทร้านค้าไม่สำเร็จ'))
            .finally(() => setLoadingTypes(false));
    }, [isOpen]);

    if (!isOpen) return null;

    const handleGetLocation = () => {
        if (!navigator.geolocation) {
            setError('เบราว์เซอร์นี้ไม่รองรับการดึงพิกัด GPS');
            return;
        }
        setLocating(true);
        setError('');
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setForm((prev) => ({
                    ...prev,
                    lat: pos.coords.latitude.toFixed(6),
                    lng: pos.coords.longitude.toFixed(6)
                }));
                setLocating(false);
            },
            () => {
                setError('ไม่สามารถดึงพิกัดได้ กรุณาเปิดอนุญาตตำแหน่ง (Location) ในเบราว์เซอร์');
                setLocating(false);
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (!accountId) return setError('ไม่พบข้อมูลบัญชีผู้ใช้ กรุณาเข้าสู่ระบบใหม่');
        if (!form.shop_name.trim()) return setError('กรุณากรอกชื่อร้านค้า');
        if (!form.shop_type_id) return setError('กรุณาเลือกประเภทร้านค้า');

        setSubmitting(true);
        try {
            const res = await fetch(`${API_BASE}/api/shops/apply`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    owner_account_id: accountId,
                    shop_type_id: Number(form.shop_type_id),
                    shop_name: form.shop_name.trim(),
                    phone: form.phone.trim(),
                    address: form.address.trim(),
                    lat: form.lat ? Number(form.lat) : null,
                    lng: form.lng ? Number(form.lng) : null,
                    description: form.description.trim(),
                    vat_registered: form.vat_registered,
                    tax_id: form.tax_id.trim(),
                    branch_name: form.branch_name.trim() || 'สำนักงานใหญ่'
                })
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.message || 'ส่งคำขอเปิดร้านไม่สำเร็จ');
            }
            if (onSuccess) onSuccess(data.shop);
            onClose();
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-100 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden my-auto">
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 bg-emerald-700 text-white">
                    <div className="flex items-center gap-2 font-bold text-sm">
                        <Store size={18} />
                        <span>ยื่นคำขอเปิดร้านค้า Banrao</span>
                    </div>
                    <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-lg">
                        <X size={18} />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-4 space-y-3 max-h-[80vh] overflow-y-auto text-xs">
                    {error && (
                        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                            {error}
                        </div>
                    )}

                    <div>
                        <label className="block font-bold text-slate-700 mb-1">ชื่อร้านค้า *</label>
                        <input
                            type="text"
                            required
                            placeholder="เช่น ร้านบ้านเราการค้า, ครัวคุณแม่"
                            value={form.shop_name}
                            onChange={(e) => setForm({ ...form, shop_name: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                        />
                    </div>

                    <div>
                        <label className="block font-bold text-slate-700 mb-1">ประเภทร้านค้า *</label>
                        <select
                            required
                            disabled={loadingTypes}
                            value={form.shop_type_id}
                            onChange={(e) => setForm({ ...form, shop_type_id: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-emerald-500"
                        >
                            {loadingTypes && <option value="">กำลังโหลดประเภทร้าน...</option>}
                            {shopTypes.map((t) => (
                                <option key={t.shop_type_id} value={t.shop_type_id}>
                                    {t.name_th}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block font-bold text-slate-700 mb-1">เบอร์โทรติดต่อร้าน</label>
                        <input
                            type="tel"
                            placeholder="08X-XXX-XXXX"
                            value={form.phone}
                            onChange={(e) => setForm({ ...form, phone: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                        />
                    </div>

                    <div>
                        <label className="block font-bold text-slate-700 mb-1">ที่อยู่ร้านค้า (แสดงบนสลิปและแผนที่)</label>
                        <textarea
                            rows={2}
                            placeholder="บ้านเลขที่ ถนน ตำบล อำเภอ จังหวัด"
                            value={form.address}
                            onChange={(e) => setForm({ ...form, address: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                        />
                    </div>

                    {/* พิกัด GPS สำหรับแผนที่ใกล้ฉัน 5 กม. */}
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-700">พิกัดร้าน (สำหรับแผนที่ใกล้ฉัน)</span>
                            <button
                                type="button"
                                onClick={handleGetLocation}
                                disabled={locating}
                                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[11px] hover:bg-emerald-700 disabled:opacity-50"
                            >
                                {locating ? <Loader2 size={13} className="animate-spin" /> : <MapPin size={13} />}
                                <span>{locating ? 'กำลังดึงพิกัด...' : 'ดึงพิกัดปัจจุบัน'}</span>
                            </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <input
                                type="text"
                                placeholder="ละติจูด (Lat)"
                                value={form.lat}
                                onChange={(e) => setForm({ ...form, lat: e.target.value })}
                                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-[11px]"
                            />
                            <input
                                type="text"
                                placeholder="ลองจิจูด (Lng)"
                                value={form.lng}
                                onChange={(e) => setForm({ ...form, lng: e.target.value })}
                                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-[11px]"
                            />
                        </div>
                    </div>

                    {/* ข้อมูลใบกำกับภาษี (เชื่อมกับระบบออกสลิปกลาง) */}
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2">
                        <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                            <input
                                type="checkbox"
                                checked={form.vat_registered}
                                onChange={(e) => setForm({ ...form, vat_registered: e.target.checked })}
                                className="rounded text-emerald-600"
                            />
                            <span>ร้านจดทะเบียนภาษีมูลค่าเพิ่ม (ออกใบกำกับภาษี VAT 7%)</span>
                        </label>
                        {form.vat_registered && (
                            <div className="grid grid-cols-2 gap-2 pt-1">
                                <input
                                    type="text"
                                    maxLength={13}
                                    placeholder="เลขผู้เสียภาษี 13 หลัก"
                                    value={form.tax_id}
                                    onChange={(e) => setForm({ ...form, tax_id: e.target.value.replace(/\D/g, '') })}
                                    className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-[11px]"
                                />
                                <input
                                    type="text"
                                    placeholder="สาขา (สำนักงานใหญ่)"
                                    value={form.branch_name}
                                    onChange={(e) => setForm({ ...form, branch_name: e.target.value })}
                                    className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-[11px]"
                                />
                            </div>
                        )}
                    </div>

                    <div>
                        <label className="block font-bold text-slate-700 mb-1">คำอธิบายร้านค้า (ไม่บังคับ)</label>
                        <textarea
                            rows={2}
                            placeholder="ขายอะไร เวลาเปิด-ปิด หรือจุดเด่นของร้าน"
                            value={form.description}
                            onChange={(e) => setForm({ ...form, description: e.target.value })}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                        />
                    </div>

                    <div className="flex gap-2 pt-2">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                            {submitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                            <span>{submitting ? 'กำลังส่งคำขอ...' : 'ส่งคำขอเปิดร้านค้า'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold"
                        >
                            ยกเลิก
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}