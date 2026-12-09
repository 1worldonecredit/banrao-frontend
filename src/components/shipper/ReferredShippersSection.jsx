import React, { useEffect, useState } from "react";
import { Truck, Share2, CheckCircle2, Clock, Star, Loader2 } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

const STATUS_MAP = {
  ACTIVE: { text: "เปิดรับงานแล้ว", cls: "bg-emerald-100 text-emerald-700" },
  APPROVED_WAITING_PAYMENT: { text: "รอชำระค่าสมัคร", cls: "bg-amber-100 text-amber-700" },
  PENDING_REVIEW: { text: "รอตรวจเอกสาร", cls: "bg-sky-100 text-sky-700" },
  NEEDS_REVISION: { text: "ส่งกลับแก้ไข", cls: "bg-rose-100 text-rose-700" },
  SUSPENDED: { text: "ถูกระงับชั่วคราว", cls: "bg-rose-100 text-rose-700" },
  BANNED: { text: "ตัดสิทธิ์", cls: "bg-slate-200 text-slate-600" },
};

export default function ReferredShippersSection({ accountId, userPhone }) {
  const [shippers, setShippers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [resolvedPhone, setResolvedPhone] = useState(
    String(userPhone || "").replace(/\D/g, "").slice(0, 10)
  );

  useEffect(() => {
    if (!accountId) {
      setLoading(false);
      return;
    }
    fetch(`${API_BASE}/api/shipper/my-referred-shippers?account_id=${encodeURIComponent(accountId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setShippers(d.shippers || []);
      })
      .finally(() => setLoading(false));
  }, [accountId]);

  useEffect(() => {
    const fromProp = String(userPhone || "").replace(/\D/g, "").slice(0, 10);
    if (fromProp.length === 10) {
      setResolvedPhone(fromProp);
      return;
    }
    const localUser = JSON.parse(localStorage.getItem("userData") || "{}");
    const fromLocal = String(
      localUser?.phone || localUser?.phone_number || localUser?.mobile || ""
    )
      .replace(/\D/g, "")
      .slice(0, 10);
    if (fromLocal.length === 10) {
      setResolvedPhone(fromLocal);
      return;
    }
    if (!accountId) return;
    fetch(`${API_BASE}/api/users/profile?account_id=${encodeURIComponent(accountId)}`)
      .then((r) => r.json())
      .then((d) => {
        const raw =
          d?.data?.phone ||
          d?.data?.phone_number ||
          d?.user?.phone ||
          d?.user?.phone_number ||
          d?.phone ||
          "";
        const p = String(raw).replace(/\D/g, "").slice(0, 10);
        if (p.length === 10) setResolvedPhone(p);
      })
      .catch(() => {});
  }, [accountId, userPhone]);

  const handleCopyInviteLink = async () => {
    let phone = resolvedPhone;
    if (!phone) {
      const localUser = JSON.parse(localStorage.getItem("userData") || "{}");
      phone = String(
        userPhone || localUser?.phone || localUser?.phone_number || localUser?.mobile || ""
      )
        .replace(/\D/g, "")
        .slice(0, 10);
    }
    if (!phone && accountId) {
      try {
        const res = await fetch(
          `${API_BASE}/api/users/profile?account_id=${encodeURIComponent(accountId)}`
        );
        const d = await res.json();
        const raw =
          d?.data?.phone ||
          d?.data?.phone_number ||
          d?.user?.phone ||
          d?.user?.phone_number ||
          d?.phone ||
          "";
        phone = String(raw).replace(/\D/g, "").slice(0, 10);
        if (phone) setResolvedPhone(phone);
      } catch {
        // ข้ามหากดึงไม่ได้
      }
    }

    const refParam = phone ? `?ref=${encodeURIComponent(phone)}` : "";
    const url = `${window.location.origin}/shipper-register${refParam}`;
    if (navigator.share) {
      navigator.share({ title: "สมัคร บ้านเรา Shipper", url }).catch(() => {});
    }
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
          <Truck size={18} className="text-emerald-600" />
          Shipper ที่คุณแนะนำ ({shippers.length} คน)
        </h2>
        <button
          type="button"
          onClick={handleCopyInviteLink}
          className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-extrabold flex items-center gap-1.5"
        >
          <Share2 size={13} />
          {copied ? "คัดลอกลิงก์แล้ว!" : "แชร์ลิงก์ชวนสมัคร Shipper"}
        </button>
      </div>

      {loading ? (
        <div className="py-8 flex justify-center text-slate-400">
          <Loader2 size={20} className="animate-spin" />
        </div>
      ) : shippers.length === 0 ? (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500">
          ยังไม่มีรายชื่อ Shipper ที่คุณแนะนำ — กดปุ่ม <strong>"แชร์ลิงก์ชวนสมัคร Shipper"</strong> หรือแจ้งเบอร์โทรของคุณให้ผู้สมัครกรอกในช่องผู้แนะนำครับ
        </div>
      ) : (
        <div className="space-y-2.5">
          {shippers.map((sp) => {
            const st = STATUS_MAP[sp.approval_status] || { text: sp.approval_status, cls: "bg-slate-100 text-slate-700" };
            return (
              <div
                key={sp.shipper_id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 bg-slate-50/70"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={sp.avatar_url || "/profile-img.jpg"}
                    alt={sp.full_name}
                    className="w-11 h-11 rounded-full object-cover border border-emerald-300 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-black text-slate-900 truncate">
                      {sp.full_name} <span className="text-emerald-700 font-bold">({sp.shipper_code})</span>
                    </div>
                    <div className="text-[11px] text-slate-600 truncate">
                      {sp.vehicle_brand} • ทะเบียน {sp.license_plate} {sp.license_plate_province}
                    </div>
                    <div className="text-[10px] text-slate-500 flex items-center gap-2 mt-0.5">
                      <span className="flex items-center gap-0.5 text-amber-600 font-bold">
                        <Star size={10} fill="currentColor" /> {sp.rating_avg || "5.00"}
                      </span>
                      <span>• วิ่งงานแล้ว {sp.completed_jobs_count || 0} งาน</span>
                    </div>
                  </div>
                </div>
                <span className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold shrink-0 flex items-center gap-1 ${st.cls}`}>
                  {sp.approval_status === "ACTIVE" ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                  {st.text}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}