import React, { useState, useEffect } from 'react';
import { Droplets, Wrench, X, Send, CheckCircle2 } from 'lucide-react';
import DraggableFloatingPill from './DraggableFloatingPill';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

export default function WaterCommitteeRequestsDrawer({ villageId, accountId, onCompleted }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('NEW_METER'); // 'NEW_METER' | 'REPLACE_DAMAGED'
  const [requests, setRequests] = useState([]);
  const [counts, setCounts] = useState({ new_meter: 0, replace_damaged: 0, total: 0 });
  const [quoteForm, setQuoteForm] = useState({}); // { [request_id]: { fee, date, note } }
  const [meterInput, setMeterInput] = useState({}); // { [request_id]: 'M-001' }

  const fetchRequests = async () => {
    if (!villageId) return;
    try {
      const res = await fetch(`${API_URL}/api/water/requests/village/${villageId}`);
      const data = await res.json();
      if (data.success) {
        setRequests(data.data || []);
        setCounts(data.counts || { new_meter: 0, replace_damaged: 0, total: 0 });
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [villageId]);

  const handleSendQuote = async (reqId) => {
    const f = quoteForm[reqId] || {};
    if (!f.fee || !f.date) return alert('กรุณากรอกค่าติดตั้งและกำหนดวันติดตั้ง');
    const res = await fetch(`${API_URL}/api/water/requests/${reqId}/quote`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quoted_fee: f.fee,
        install_date: f.date,
        committee_note: f.note || '',
        quoted_by: accountId
      })
    });
    const data = await res.json();
    if (data.success) {
      alert('✅ ส่งใบแจ้งค่าติดตั้งแล้ว');
      fetchRequests();
    } else alert('❌ ' + data.message);
  };

  const handleCompleteInstall = async (reqId) => {
    const meterNo = (meterInput[reqId] || '').trim();
    if (!meterNo) return alert('กรุณากรอกเลขมิเตอร์น้ำที่ติดตั้งจริง');
    const res = await fetch(`${API_URL}/api/water/requests/${reqId}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ meter_no: meterNo, installed_by: accountId })
    });
    const data = await res.json();
    if (data.success) {
      alert('✅ บันทึกติดตั้งเสร็จและเพิ่มเข้าทะเบียนผู้ใช้น้ำแล้ว');
      fetchRequests();
      if (onCompleted) onCompleted();
    } else alert('❌ ' + data.message);
  };

  const filtered = requests.filter((r) => r.request_type === tab);

  return (
    <>
      {/* ปุ่มลอยมุมขวาล่าง ลากย้ายได้ */}
      <DraggableFloatingPill
        icon={<Droplets className="w-4 h-4" />}
        label="คำขอประปาหมู่บ้าน"
        badgeCount={counts.total}
        onClick={() => setOpen(true)}
      />

      {open && (
        <div className="fixed inset-0 z-[9990] bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
          <div className="bg-white rounded-3xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="font-extrabold text-sm">จัดการคำขอใช้น้ำ & แจ้งมิเตอร์เสียหาย</div>
              <button onClick={() => setOpen(false)} className="p-1 rounded-full bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* แท็บแยก 2 ประเภท */}
            <div className="grid grid-cols-2 gap-2 p-3 bg-slate-100">
              <button
                onClick={() => setTab('NEW_METER')}
                className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 ${
                  tab === 'NEW_METER' ? 'bg-emerald-600 text-white shadow' : 'bg-white text-slate-700'
                }`}
              >
                <Droplets className="w-3.5 h-3.5" /> คำขอใช้น้ำใหม่ ({counts.new_meter})
              </button>
              <button
                onClick={() => setTab('REPLACE_DAMAGED')}
                className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 ${
                  tab === 'REPLACE_DAMAGED' ? 'bg-amber-600 text-white shadow' : 'bg-white text-slate-700'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" /> ขอเปลี่ยนมิเตอร์ ({counts.replace_damaged})
              </button>
            </div>

            {/* รายการคำขอ */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {filtered.length === 0 ? (
                <div className="text-center text-xs text-slate-400 py-10">ไม่มีรายการค้างดำเนินการ</div>
              ) : (
                filtered.map((r) => (
                  <div key={r.request_id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="font-extrabold text-sm text-slate-800">
                        {r.first_name} {r.last_name} (บ้านเลขที่ {r.house_no})
                      </div>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800">
                        {r.status}
                      </span>
                    </div>

                    {r.status === 'PENDING_QUOTE' && (
                      <div className="space-y-2 pt-2 border-t border-slate-200">
                        <div className="text-[11px] text-rose-600 font-bold">
                          * ระบุเฉพาะค่าติดตั้งมิเตอร์ (ห้ามรวมค่าเดินท่อภายในบ้าน)
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            placeholder="ค่าติดตั้ง (บาท)"
                            className="p-2 rounded-xl border text-xs bg-white"
                            onChange={(e) =>
                              setQuoteForm((prev) => ({
                                ...prev,
                                [r.request_id]: { ...prev[r.request_id], fee: e.target.value }
                              }))
                            }
                          />
                          <input
                            type="date"
                            className="p-2 rounded-xl border text-xs bg-white"
                            onChange={(e) =>
                              setQuoteForm((prev) => ({
                                ...prev,
                                [r.request_id]: { ...prev[r.request_id], date: e.target.value }
                              }))
                            }
                          />
                        </div>
                        <button
                          onClick={() => handleSendQuote(r.request_id)}
                          className="w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" /> ส่งใบแจ้งราคาให้ผู้ขอ
                        </button>
                      </div>
                    )}

                    {(r.status === 'PAID_WALLET' || r.status === 'PAY_ON_SITE') && (
                      <div className="space-y-2 pt-2 border-t border-slate-200">
                        <div className="text-xs font-bold text-emerald-700">
                          {r.status === 'PAID_WALLET' ? '✅ ชำระ Wallet แล้ว' : '💵 นัดชำระเงินสดหน้างาน'} (฿{Number(r.quoted_fee).toLocaleString()})
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="กรอกเลขมิเตอร์ที่ติดตั้ง"
                            className="flex-1 p-2 rounded-xl border text-xs bg-white"
                            value={meterInput[r.request_id] || ''}
                            onChange={(e) => setMeterInput((prev) => ({ ...prev, [r.request_id]: e.target.value }))}
                          />
                          <button
                            onClick={() => handleCompleteInstall(r.request_id)}
                            className="px-3 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> ติดตั้งเสร็จ
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}