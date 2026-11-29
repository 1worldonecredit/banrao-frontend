import React, { useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { Download, X, CheckCircle2 } from 'lucide-react';
import { thaiBahtText } from '../utils/thaiBahtText';

export default function UniversalReceiptModal({ isOpen, onClose, data }) {
    const receiptRef = useRef(null);
    const [saving, setSaving] = useState(false);

    if (!isOpen || !data) return null;

    const {
        docType = 'SLIP', // 'SLIP' | 'ABB_TAX' | 'FULL_TAX'
        docNo = `BR-${Date.now().toString().slice(-8)}`,
        dateTime = new Date().toLocaleString('th-TH'),
        seller = {
            name: 'บริษัท บ้านเรา แพลตฟอร์ม จำกัด (BANRAO)',
            address: 'สำนักงานใหญ่ กรุงเทพมหานคร',
            taxId: '0105560000000',
            branch: 'สำนักงานใหญ่',
            phone: '02-000-0000'
        },
        buyer = {
            name: '-',
            code: '',
            address: '',
            taxId: '',
            branch: ''
        },
        items = [], // [{ name, qty, unitPrice, total }]
        discount = 0,
        vatRate = 7, // 0 ถ้าไม่คิด VAT
        vatIncluded = true, // true = ราคารวม VAT แล้ว (มาตรฐานร้านค้า/ออนไลน์)
        pointsEarned = 0,
        pointsTotal = null,
        paymentMethod = 'WALLET', // 'WALLET' | 'CASH' | 'TRANSFER'
        cashReceived = 0,
        note = ''
    } = data;

    // คำนวณยอดเงิน
    const subtotal = items.reduce((sum, it) => sum + Number(it.total ?? (it.qty || 1) * (it.unitPrice || 0)), 0);
    const afterDiscount = Math.max(0, subtotal - Number(discount || 0));
    let beforeVat = afterDiscount;
    let vatAmount = 0;
    let grandTotal = afterDiscount;

    if (vatRate > 0) {
        if (vatIncluded) {
            beforeVat = afterDiscount / (1 + vatRate / 100);
            vatAmount = afterDiscount - beforeVat;
            grandTotal = afterDiscount;
        } else {
            beforeVat = afterDiscount;
            vatAmount = afterDiscount * (vatRate / 100);
            grandTotal = afterDiscount + vatAmount;
        }
    }

    const changeAmount = Math.max(0, Number(cashReceived || 0) - grandTotal);

    const docTitleMap = {
        SLIP: 'ใบเสร็จรับเงิน / สลิปการชำระเงิน',
        ABB_TAX: 'ใบกำกับภาษีอย่างย่อ / ใบเสร็จรับเงิน',
        FULL_TAX: 'ใบกำกับภาษีเต็มรูปแบบ / ใบเสร็จรับเงิน'
    };

    const handleDownloadJpg = async () => {
        if (!receiptRef.current) return;
        setSaving(true);
        try {
            const canvas = await html2canvas(receiptRef.current, {
                scale: 2,
                backgroundColor: '#ffffff',
                useCORS: true
            });
            const link = document.createElement('a');
            link.download = `${docType}_${docNo}.jpg`;
            link.href = canvas.toDataURL('image/jpeg', 0.95);
            link.click();
        } catch (err) {
            alert('ไม่สามารถบันทึกรูปภาพได้: ' + err.message);
        } finally {
            setSaving(false);
        }
    };

    const fmt = (n) => Number(n || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    return (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
            <div className="bg-slate-100 rounded-2xl max-w-md w-full shadow-2xl overflow-hidden my-auto">
                {/* แถบควบคุมด้านบน */}
                <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white">
                    <div className="flex items-center gap-2 text-sm font-bold">
                        <CheckCircle2 size={18} className="text-emerald-400" />
                        <span>ทำรายการสำเร็จ</span>
                    </div>
                    <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-lg">
                        <X size={18} />
                    </button>
                </div>

                {/* พื้นที่สลิปที่จะถูกแคปเป็น .JPG */}
                <div className="p-4 max-h-[75vh] overflow-y-auto">
                    <div
                        ref={receiptRef}
                        className="bg-white text-slate-800 p-5 rounded-xl border border-slate-200 shadow-sm text-xs space-y-3"
                    >
                        {/* หัวเอกสาร + ข้อมูลผู้รับเงิน/ร้านค้า */}
                        <div className="text-center border-b border-dashed border-slate-300 pb-3 space-y-1">
                            <div className="text-base font-black text-slate-900 tracking-tight">{seller.name}</div>
                            {seller.address && <div className="text-[11px] text-slate-500">{seller.address}</div>}
                            {(seller.taxId || seller.phone) && (
                                <div className="text-[10px] text-slate-500">
                                    {seller.taxId && `เลขประจำตัวผู้เสียภาษี: ${seller.taxId} (${seller.branch || 'สำนักงานใหญ่'})`}
                                    {seller.phone && ` • โทร. ${seller.phone}`}
                                </div>
                            )}
                            <div className="inline-block mt-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 font-extrabold text-[11px] border border-emerald-200">
                                {docTitleMap[docType]}
                            </div>
                        </div>

                        {/* เลขที่เอกสาร & วันที่ */}
                        <div className="flex justify-between text-[11px] text-slate-600">
                            <span>เลขที่: <strong className="text-slate-900 font-mono">{docNo}</strong></span>
                            <span>{dateTime}</span>
                        </div>

                        {/* ข้อมูลผู้จ่าย / ผู้ซื้อ */}
                        <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200 space-y-0.5 text-[11px]">
                            <div className="font-bold text-slate-800">
                                ผู้ชำระเงิน / ลูกค้า: {buyer.name || '-'} {buyer.code ? `(${buyer.code})` : ''}
                            </div>
                            {docType === 'FULL_TAX' && (
                                <>
                                    <div>เลขประจำตัวผู้เสียภาษี: {buyer.taxId || '-'} ({buyer.branch || 'สำนักงานใหญ่'})</div>
                                    <div>ที่อยู่: {buyer.address || '-'}</div>
                                </>
                            )}
                            {docType !== 'FULL_TAX' && buyer.address && (
                                <div className="text-slate-500">ที่อยู่จัดส่ง: {buyer.address}</div>
                            )}
                        </div>

                        {/* ตารางรายการสินค้า / บริการ */}
                        <div className="border-t border-b border-dashed border-slate-300 py-2 space-y-1.5">
                            <div className="flex justify-between font-bold text-[11px] text-slate-500 pb-1 border-b border-slate-100">
                                <span>รายการ</span>
                                <span>จำนวนเงิน (฿)</span>
                            </div>
                            {items.map((it, idx) => (
                                <div key={idx} className="flex justify-between items-start gap-2 text-[11px]">
                                    <div className="flex-1">
                                        <div className="font-semibold text-slate-800">{it.name}</div>
                                        {(it.qty || 1) > 1 && (
                                            <div className="text-[10px] text-slate-400">
                                                {it.qty} x ฿{fmt(it.unitPrice)}
                                            </div>
                                        )}
                                    </div>
                                    <div className="font-mono font-semibold text-slate-900">
                                        {fmt(it.total ?? (it.qty || 1) * (it.unitPrice || 0))}
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* สรุปยอดเงิน / ส่วนลด / VAT */}
                        <div className="space-y-1 text-[11px]">
                            <div className="flex justify-between text-slate-600">
                                <span>รวมเป็นเงิน</span>
                                <span className="font-mono">฿{fmt(subtotal)}</span>
                            </div>
                            {Number(discount) > 0 && (
                                <div className="flex justify-between text-rose-600">
                                    <span>ส่วนลด</span>
                                    <span className="font-mono">-฿{fmt(discount)}</span>
                                </div>
                            )}
                            {vatRate > 0 && (
                                <>
                                    <div className="flex justify-between text-slate-500">
                                        <span>มูลค่าสินค้าก่อนภาษี</span>
                                        <span className="font-mono">฿{fmt(beforeVat)}</span>
                                    </div>
                                    <div className="flex justify-between text-slate-500">
                                        <span>ภาษีมูลค่าเพิ่ม (VAT {vatRate}%)</span>
                                        <span className="font-mono">฿{fmt(vatAmount)}</span>
                                    </div>
                                </>
                            )}
                            <div className="flex justify-between items-center pt-1.5 border-t border-slate-200 text-sm font-black text-slate-900">
                                <span>ยอดสุทธิทั้งสิ้น</span>
                                <span className="font-mono text-emerald-700">฿{fmt(grandTotal)}</span>
                            </div>
                            <div className="text-right text-[10px] font-bold text-slate-600 bg-amber-50 px-2 py-1 rounded border border-amber-200">
                                ({thaiBahtText(grandTotal)})
                            </div>
                        </div>

                        {/* ช่องทางการชำระเงิน (ซ่อนเงินสด/เงินทอนถ้าหัก Wallet) */}
                        <div className="border-t border-dashed border-slate-300 pt-2 space-y-1 text-[11px]">
                            <div className="flex justify-between">
                                <span className="text-slate-500">ชำระโดย</span>
                                <span className="font-bold text-slate-800">
                                    {paymentMethod === 'WALLET'
                                        ? 'Banrao Wallet (หักยอดกระเป๋าเงิน)'
                                        : paymentMethod === 'CASH'
                                        ? 'เงินสด (Cash)'
                                        : 'โอนเงิน / QR Payment'}
                                </span>
                            </div>
                            {paymentMethod === 'CASH' && (
                                <>
                                    <div className="flex justify-between text-slate-600">
                                        <span>เงินสดรับมา</span>
                                        <span className="font-mono">฿{fmt(cashReceived)}</span>
                                    </div>
                                    <div className="flex justify-between font-bold text-emerald-700">
                                        <span>เงินทอน</span>
                                        <span className="font-mono">฿{fmt(changeAmount)}</span>
                                    </div>
                                </>
                            )}
                        </div>

                        {/* คะแนนสะสม (แสดงเมื่อมีคะแนน) */}
                        {(Number(pointsEarned) > 0 || pointsTotal !== null) && (
                            <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg px-2.5 py-1.5 flex justify-between text-[11px] text-emerald-900">
                                <span>คะแนนสะสมครั้งนี้: <strong>+{Number(pointsEarned).toLocaleString()} แต้ม</strong></span>
                                {pointsTotal !== null && (
                                    <span>คงเหลือ: <strong>{Number(pointsTotal).toLocaleString()} แต้ม</strong></span>
                                )}
                            </div>
                        )}

                        {note && <div className="text-[10px] text-slate-500 text-center">หมายเหตุ: {note}</div>}

                        <div className="text-center text-[10px] text-slate-400 pt-2 border-t border-slate-100">
                            ขอบคุณที่ใช้บริการ BANRAO • เอกสารนี้ออกโดยระบบอิเล็กทรอนิกส์
                        </div>
                    </div>
                </div>

                {/* ปุ่มดาวน์โหลด .JPG และปิด */}
                <div className="p-3 bg-white border-t border-slate-200 flex gap-2">
                    <button
                        type="button"
                        onClick={handleDownloadJpg}
                        disabled={saving}
                        className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition disabled:opacity-50"
                    >
                        <Download size={16} />
                        <span>{saving ? 'กำลังสร้างไฟล์...' : 'บันทึกสลิป (.JPG)'}</span>
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs"
                    >
                        ปิด
                    </button>
                </div>
            </div>
        </div>
    );
}