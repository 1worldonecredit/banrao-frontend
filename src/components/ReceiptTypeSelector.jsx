import React from 'react';
import { Receipt, FileText, Building2 } from 'lucide-react';

export default function ReceiptTypeSelector({ value, onChange }) {
    const docType = value?.docType || 'SLIP'; // 'SLIP' | 'ABB_TAX' | 'FULL_TAX'

    const update = (patch) => {
        onChange({ ...value, ...patch });
    };

    return (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5 text-left">
            <div className="text-xs font-bold text-slate-700">รูปแบบเอกสาร / ใบกำกับภาษี</div>
            <div className="grid grid-cols-3 gap-1.5">
                {[
                    { key: 'SLIP', label: 'สลิปทั่วไป', icon: Receipt },
                    { key: 'ABB_TAX', label: 'ใบกำกับอย่างย่อ', icon: FileText },
                    { key: 'FULL_TAX', label: 'ใบกำกับเต็มรูป', icon: Building2 }
                ].map((opt) => {
                    const Icon = opt.icon;
                    const active = docType === opt.key;
                    return (
                        <button
                            key={opt.key}
                            type="button"
                            onClick={() => update({ docType: opt.key })}
                            className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-lg border text-[11px] font-bold transition ${
                                active
                                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                        >
                            <Icon size={15} />
                            <span>{opt.label}</span>
                        </button>
                    );
                })}
            </div>

            {docType === 'FULL_TAX' && (
                <div className="space-y-2 pt-2 border-t border-slate-200">
                    <input
                        type="text"
                        placeholder="ชื่อ-นามสกุล หรือ ชื่อบริษัท *"
                        value={value?.buyerName || ''}
                        onChange={(e) => update({ buyerName: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                    <div className="grid grid-cols-2 gap-2">
                        <input
                            type="text"
                            maxLength={13}
                            placeholder="เลขผู้เสียภาษี 13 หลัก *"
                            value={value?.buyerTaxId || ''}
                            onChange={(e) => update({ buyerTaxId: e.target.value.replace(/\D/g, '') })}
                            className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                        />
                        <input
                            type="text"
                            placeholder="สาขา (เช่น สำนักงานใหญ่)"
                            value={value?.buyerBranch || 'สำนักงานใหญ่'}
                            onChange={(e) => update({ buyerBranch: e.target.value })}
                            className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                        />
                    </div>
                    <textarea
                        rows={2}
                        placeholder="ที่อยู่สำหรับออกใบกำกับภาษี *"
                        value={value?.buyerAddress || ''}
                        onChange={(e) => update({ buyerAddress: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                </div>
            )}
        </div>
    );
}