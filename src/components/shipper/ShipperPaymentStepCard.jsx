import React, { useState, useEffect } from "react";
import {
  Wallet,
  Building2,
  Gift,
  Truck,
  Volume2,
  Upload,
  ShieldCheck,
  MapPin,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

export default function ShipperPaymentStepCard({
  accountId,
  shipper,
  settings,
  benefitPackage,
  isRenewal = false,
  onPaymentSuccess,
  speakCyrus,
}) {
  const [channel, setChannel] = useState("WALLET");
  const [shippingAddress, setShippingAddress] = useState(
    shipper?.equipment_shipping_address || shipper?.base_address || ""
  );
  const [slipUrl, setSlipUrl] = useState("");
  const [uploadingSlip, setUploadingSlip] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const feeAmount = Number(
    isRenewal ? settings?.annual_renewal_fee || 500 : settings?.registration_fee || 3500
  );

  const cyrusText = isRenewal
    ? `สวัสดีครับ ขั้นตอนนี้เป็นการต่ออายุการใช้งานระบบบ้านเรา Shipper รอบ 1 ปี สำหรับรถทะเบียน ${shipper?.license_plate || ""} ค่าบริการ ${feeAmount.toLocaleString()} บาท เลือกชำระผ่านกระเป๋า Wallet หรือโอนเงินแนบสลิปได้เลยครับ`
    : `ยินดีด้วยครับ เอกสารของคุณผ่านการอนุมัติแล้ว ขั้นตอนนี้เป็นการชำระค่าบริการสำหรับรถคันแรกที่คุณลงทะเบียนไว้ ทะเบียน ${shipper?.license_plate || ""} ยอดชำระ ${feeAmount.toLocaleString()} บาท คุณจะได้รับชุดอุปกรณ์ต้อนรับจากบ้านเราจัดส่งให้ตามที่อยู่ที่ระบุ และหลังชำระคันแรกผ่านแล้ว ค่อยเข้าไปเพิ่มรถหลายคันในระบบกองรถภายหลังได้ครับ`;

  useEffect(() => {
    if (typeof speakCyrus === "function") {
      speakCyrus(cyrusText);
    }
  }, []);

  const handleUploadSlip = async (file) => {
    if (!file) return;
    setUploadingSlip(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "shipper-slips");
      const res = await fetch(`${API_BASE}/api/upload/r2`, {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      const uploadedUrl = json.url || json.file_url || json.data?.url;
      if (uploadedUrl) {
        setSlipUrl(uploadedUrl);
      } else {
        alert(json.message || "อัปโหลดสลิปไม่สำเร็จ");
      }
    } catch {
      alert("เกิดข้อผิดพลาดในการอัปโหลดสลิป");
    } finally {
      setUploadingSlip(false);
    }
  };

  const handleConfirmPay = async () => {
    if (!isRenewal && !shippingAddress.trim()) {
      alert("กรุณาระบุที่อยู่สำหรับจัดส่งชุดอุปกรณ์");
      return;
    }
    if (channel === "BANK_TRANSFER" && !slipUrl) {
      alert("กรุณาแนบรูปสลิปการโอนเงินก่อนยืนยัน");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/shipper/pay-registration`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account_id: accountId,
          payment_channel: channel,
          shipping_address: shippingAddress.trim(),
          payment_slip_url: slipUrl,
          is_renewal: isRenewal,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        alert(json.message || "ชำระเงินไม่สำเร็จ");
        return;
      }
      if (typeof speakCyrus === "function") {
        speakCyrus(
          "ชำระเงินเรียบร้อยแล้วครับ เปิดใช้งานระบบบ้านเรา Shipper อายุการใช้งาน 1 ปีเต็มและเริ่มนับถอยหลังแล้วครับ"
        );
      }
      onPaymentSuccess?.(json);
    } catch {
      alert("เชื่อมต่อระบบชำระเงินไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  const items = Array.isArray(benefitPackage?.items) ? benefitPackage.items : [];

  return (
    <div
      style={{
        background: "#ffffff",
        border: "1px solid #cbd5e1",
        borderRadius: 18,
        padding: 18,
        color: "#0f172a",
        display: "flex",
        flexDirection: "column",
        gap: 14,
      }}
    >
      {/* AI Cyrus แนะนำขั้นตอน */}
      <div
        style={{
          background: "#0f172a",
          color: "#ffffff",
          borderRadius: 14,
          padding: 14,
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <div style={{ fontSize: 12, lineHeight: 1.55 }}>
          <div style={{ fontWeight: 900, color: "#34d399", marginBottom: 4 }}>
            AI Cyrus แนะนำขั้นตอนการชำระเงินและเปิดใช้งาน
          </div>
          <div style={{ color: "#e2e8f0" }}>{cyrusText}</div>
        </div>
        {typeof speakCyrus === "function" && (
          <button
            type="button"
            onClick={() => speakCyrus(cyrusText)}
            style={{
              padding: "8px 10px",
              borderRadius: 10,
              border: "none",
              background: "#059669",
              color: "#ffffff",
              fontSize: 11,
              fontWeight: 800,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              flexShrink: 0,
            }}
          >
            <Volume2 size={14} /> ฟังเสียง
          </button>
        )}
      </div>

      {/* แจ้งชัดเจนว่าเป็นการชำระสำหรับรถ 1 คันแรก ส่วนเพิ่มรถหลายคันให้ทำภายหลัง */}
      <div
        style={{
          background: "#f8fafc",
          border: "1px solid #cbd5e1",
          borderRadius: 14,
          padding: 14,
        }}
      >
        <div
          style={{
            fontSize: 12,
            fontWeight: 900,
            color: "#0f172a",
            display: "flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <Truck size={15} color="#059669" />
          ชำระสำหรับรถคันที่ลงทะเบียนไว้ (1 คันแรก)
        </div>
        <div style={{ fontSize: 12, color: "#334155", marginTop: 6, fontWeight: 700 }}>
          รถ: <strong style={{ color: "#0f172a" }}>{shipper?.vehicle_brand || "-"}</strong> • ทะเบียน:{" "}
          <strong style={{ color: "#047857" }}>{shipper?.license_plate || "-"}</strong> (
          {shipper?.license_plate_province || "-"})
        </div>
        <div style={{ fontSize: 11, color: "#0369a1", marginTop: 6, fontWeight: 700 }}>
          * หากต้องการเพิ่มรถหลายคันหรือเปิดโหมดอู่แท็กซี่ให้เช่า สามารถเข้าไปเพิ่มรถและคิดราคาเพิ่มในระบบกองรถภายหลังชำระคันแรกผ่านแล้วครับ
        </div>
      </div>

      {/* รายการของแถม / ชุดอุปกรณ์ตามประเภทรถ */}
      {!isRenewal && (
        <div
          style={{
            background: "#ecfdf5",
            border: "1px solid #6ee7b7",
            borderRadius: 14,
            padding: 14,
          }}
        >
          <div
            style={{
              fontSize: 13,
              fontWeight: 900,
              color: "#065f46",
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Gift size={16} color="#059669" />
            {benefitPackage?.title || "ชุดอุปกรณ์สมาชิก บ้านเรา Shipper (สำหรับรถ 1 คันแรก)"}
          </div>
          <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
            {items.map((it, idx) => (
              <div
                key={`${it.name}-${idx}`}
                style={{
                  background: "#ffffff",
                  border: "1px solid #a7f3d0",
                  borderRadius: 10,
                  padding: "8px 12px",
                  fontSize: 12,
                  fontWeight: 800,
                  color: "#0f172a",
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <span>• {it.name}</span>
                <span style={{ color: "#047857" }}>
                  จำนวน {it.qty} {it.unit || "ชิ้น"}
                </span>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 10 }}>
            <label
              style={{
                fontSize: 12,
                fontWeight: 800,
                color: "#065f46",
                display: "flex",
                alignItems: "center",
                gap: 4,
                marginBottom: 4,
              }}
            >
              <MapPin size={13} /> ที่อยู่สำหรับจัดส่งชุดอุปกรณ์ *
            </label>
            <textarea
              rows={2}
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
              placeholder="ระบุบ้านเลขที่ หมู่ ตำบล อำเภอ จังหวัด รหัสไปรษณีย์ และเบอร์ติดต่อ..."
              style={{
                width: "100%",
                padding: 10,
                borderRadius: 10,
                border: "1px solid #6ee7b7",
                background: "#ffffff",
                color: "#0f172a",
                fontSize: 12,
                fontWeight: 700,
              }}
            />
          </div>
        </div>
      )}

      {/* ยอดชำระ + อายุ 1 ปี */}
      <div
        style={{
          background: "#fffbeb",
          border: "1px solid #fcd34d",
          borderRadius: 14,
          padding: 14,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div>
          <div style={{ fontSize: 12, fontWeight: 800, color: "#92400e" }}>
            {isRenewal ? "ค่าต่ออายุการใช้งาน (รอบ 1 ปี)" : "ค่าสมัครและเปิดใช้งานระบบ (อายุการใช้งาน 1 ปี)"}
          </div>
          <div style={{ fontSize: 11, color: "#b45309", marginTop: 2 }}>
            เริ่มนับเวลาถอยหลัง 365 วันทันทีหลังชำระผ่าน
          </div>
        </div>
        <div style={{ fontSize: 24, fontWeight: 900, color: "#b45309" }}>
          ฿{feeAmount.toLocaleString()}
        </div>
      </div>

      {/* เลือกช่องทางชำระเงิน: Wallet หรือ โอนเงิน */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <button
          type="button"
          onClick={() => setChannel("WALLET")}
          style={{
            padding: 12,
            borderRadius: 12,
            border: channel === "WALLET" ? "2px solid #059669" : "1px solid #cbd5e1",
            background: channel === "WALLET" ? "#ecfdf5" : "#ffffff",
            color: "#0f172a",
            fontWeight: 800,
            fontSize: 12,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
          }}
        >
          <Wallet size={16} color="#059669" /> ชำระผ่าน Wallet
        </button>

        <button
          type="button"
          onClick={() => setChannel("BANK_TRANSFER")}
          style={{
            padding: 12,
            borderRadius: 12,
            border: channel === "BANK_TRANSFER" ? "2px solid #059669" : "1px solid #cbd5e1",
            background: channel === "BANK_TRANSFER" ? "#ecfdf5" : "#ffffff",
            color: "#0f172a",
            fontWeight: 800,
            fontSize: 12,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
          }}
        >
          <Building2 size={16} color="#0369a1" /> ชำระด้วยการโอนเงิน
        </button>
      </div>

      {channel === "BANK_TRANSFER" && (
        <div
          style={{
            background: "#f8fafc",
            border: "1px dashed #94a3b8",
            borderRadius: 12,
            padding: 12,
            fontSize: 12,
          }}
        >
          <div style={{ fontWeight: 800, color: "#0f172a", marginBottom: 6 }}>
            โอนเงินยอด ฿{feeAmount.toLocaleString()} แล้วแนบสลิปด้านล่าง:
          </div>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "8px 14px",
              borderRadius: 10,
              background: "#0369a1",
              color: "#ffffff",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            <Upload size={14} />{" "}
            {uploadingSlip ? "กำลังอัปโหลดสลิป..." : slipUrl ? "เปลี่ยนรูปสลิป" : "แนบรูปสลิปการโอน"}
            <input
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={(e) => handleUploadSlip(e.target.files?.[0])}
            />
          </label>
          {slipUrl && (
            <div style={{ marginTop: 8, color: "#047857", fontWeight: 800 }}>
              แนบสลิปเรียบร้อยแล้ว
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        disabled={submitting || uploadingSlip}
        onClick={handleConfirmPay}
        style={{
          width: "100%",
          padding: "14px 16px",
          borderRadius: 14,
          border: "none",
          background: "#059669",
          color: "#ffffff",
          fontSize: 14,
          fontWeight: 900,
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
        }}
      >
        <ShieldCheck size={18} />
        {submitting
          ? "กำลังดำเนินการเปิดใช้งาน..."
          : `ยืนยันชำระเงิน ฿${feeAmount.toLocaleString()} และเปิดใช้งานทันที`}
      </button>
    </div>
  );
}