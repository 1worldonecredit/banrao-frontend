import React, { useEffect, useState } from "react";
import { Download, ShieldCheck, X, Home, CheckCircle2, Share, Smartphone } from "lucide-react";

// =========================================================================
// ✏️ ข้อความแนะนำแอป และเงื่อนไขสำหรับประชาชน & ผู้นำชุมชน (Banrao.life)
// =========================================================================
const APP_TITLE = "บ้านเรา (Banrao.life)";
const APP_SUBTITLE = "ระบบบริหารจัดการชุมชนและบริการออนไลน์ครบวงจร";

const APP_INTRO_TEXT = `แอปพลิเคชันสำหรับผู้นำชุมชนและประชาชนในหมู่บ้าน
- ตรวจสอบบิลค่าน้ำประปา และร่วมโหวตกองทุนหมู่บ้านออนไลน์
- สั่งซื้อสินค้าจากร้านค้าชุมชน เรียกรถ และจองที่พักได้ทันที
- ตรวจสอบยอดออมฌาปนกิจชุมชน และรับข่าวสารจากผู้ใหญ่บ้าน
- ใช้งานได้รวดเร็วเต็มหน้าจอทั้งบนมือถือและคอมพิวเตอร์`;

const APP_TERMS_TEXT = `เงื่อนไขการติดตั้งและใช้งานระบบ บ้านเรา (Banrao.life):
1. ผู้ใช้งานตกลงให้ข้อมูลที่ถูกต้องตามความเป็นจริงเพื่อประโยชน์ในการรับบริการภายในชุมชน
2. ระบบใช้เทคโนโลยี PWA เพื่อความรวดเร็วในการใช้งานและการแจ้งเตือนข่าวสารสำคัญจากหมู่บ้าน
3. แอปพลิเคชันจะอัปเดตความสามารถใหม่ๆ โดยอัตโนมัติโดยไม่เปลืองพื้นที่จัดเก็บข้อมูล`;
// =========================================================================

const DISMISS_KEY = "banrao_life_pwa_dismissed_at";

export default function PwaInstallModal() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    setIsIos(iosDevice);

    const lastDismiss = Number(localStorage.getItem(DISMISS_KEY) || 0);
    const recentlyDismissed = Date.now() - lastDismiss < 24 * 60 * 60 * 1000;

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      if (!recentlyDismissed) setIsOpen(true);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setIsOpen(false);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    if (iosDevice && !recentlyDismissed) {
      const timer = setTimeout(() => setIsOpen(true), 1500);
      return () => {
        clearTimeout(timer);
        window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
        window.removeEventListener("appinstalled", handleAppInstalled);
      };
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleClose = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setIsOpen(false);
  };

  const handleConfirmInstall = async () => {
    if (!accepted || !deferredPrompt) return;
    setInstalling(true);
    try {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") setIsOpen(false);
      setDeferredPrompt(null);
    } finally {
      setInstalling(false);
    }
  };

 if (isInstalled) return null;
  const userData = JSON.parse(localStorage.getItem('userData') || '{}');
  const isLoggedIn = Boolean(userData?.account_id);
  if (isLoggedIn) return null;



  return (
    <>
      {/* ปุ่มลอยมุมขวาล่าง */}
      {!isOpen && (deferredPrompt || isIos) && (
        <button
          type="button"
          onClick={() => {
            setAccepted(false);
            setIsOpen(true);
          }}
          style={{
            position: "fixed",
            bottom: "20px",
            right: "20px",
            zIndex: 9990,
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "11px 18px",
            borderRadius: "999px",
            background: "linear-gradient(135deg, #065f46, #0284c7)",
            border: "1.5px solid rgba(255,255,255,0.65)",
            color: "#ffffff",
            fontSize: "13px",
            fontWeight: 800,
            cursor: "pointer",
            boxShadow: "0 8px 24px rgba(6, 95, 70, 0.45)",
          }}
        >
          <Download size={16} />
          ติดตั้งแอป บ้านเรา
        </button>
      )}

      {/* Popup ติดตั้ง */}
      {isOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(0, 0, 0, 0.72)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            fontFamily: "'Prompt', sans-serif",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "440px",
              borderRadius: "24px",
              background: "#0f172a",
              border: "1.5px solid rgba(52, 211, 153, 0.55)",
              color: "#f8fafc",
              overflow: "hidden",
              boxShadow: "0 24px 50px rgba(0,0,0,0.65)",
            }}
          >
            {/* หัวข้อ */}
            <div
              style={{
                background: "linear-gradient(135deg, #064e3b, #0369a1)",
                padding: "18px 20px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                borderBottom: "1px solid rgba(52, 211, 153, 0.3)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
                <div
                  style={{
                    width: "46px",
                    height: "46px",
                    borderRadius: "14px",
                    background: "rgba(255, 255, 255, 0.15)",
                    border: "1px solid rgba(255, 255, 255, 0.45)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#6ee7b7",
                    flexShrink: 0,
                  }}
                >
                  <Home size={24} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: "15px", color: "#ffffff" }}>
                    {APP_TITLE}
                  </div>
                  <div style={{ fontSize: "11px", color: "#e0f2fe", marginTop: "2px" }}>
                    {APP_SUBTITLE}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                style={{
                  background: "rgba(255,255,255,0.12)",
                  border: "none",
                  borderRadius: "999px",
                  width: "32px",
                  height: "32px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#e2e8f0",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* เนื้อหา */}
            <div
              style={{
                padding: "20px",
                display: "flex",
                flexDirection: "column",
                gap: "14px",
                maxHeight: "75vh",
                overflowY: "auto",
              }}
            >
              <div
                style={{
                  borderRadius: "16px",
                  background: "rgba(6, 78, 59, 0.35)",
                  border: "1px solid rgba(52, 211, 153, 0.35)",
                  padding: "14px",
                }}
              >
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 800,
                    color: "#6ee7b7",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    marginBottom: "6px",
                  }}
                >
                  <Smartphone size={15} /> สิทธิประโยชน์เมื่อติดตั้งแอป
                </div>
                <div style={{ fontSize: "12px", color: "#e2e8f0", whiteSpace: "pre-line", lineHeight: 1.6 }}>
                  {APP_INTRO_TEXT}
                </div>
              </div>

              <div>
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 800,
                    color: "#38bdf8",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    marginBottom: "6px",
                  }}
                >
                  <ShieldCheck size={15} /> เงื่อนไขการติดตั้งและใช้งาน
                </div>
                <div
                  style={{
                    borderRadius: "12px",
                    background: "#1e293b",
                    border: "1px solid #334155",
                    padding: "12px",
                    maxHeight: "120px",
                    overflowY: "auto",
                    fontSize: "11px",
                    color: "#cbd5e1",
                    whiteSpace: "pre-line",
                    lineHeight: 1.6,
                  }}
                >
                  {APP_TERMS_TEXT}
                </div>
              </div>

              <label
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "10px",
                  padding: "12px",
                  borderRadius: "12px",
                  background: "rgba(16, 185, 129, 0.12)",
                  border: "1px solid rgba(52, 211, 153, 0.4)",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => setAccepted(e.target.checked)}
                  style={{ marginTop: "2px", width: "16px", height: "16px", accentColor: "#10b981" }}
                />
                <span style={{ fontSize: "12px", fontWeight: 700, color: "#d1fae5", lineHeight: 1.4 }}>
                  ข้าพเจ้ายอมรับเงื่อนไขการติดตั้งและใช้งานระบบ บ้านเรา (Banrao.life)
                </span>
              </label>

              {isIos && !deferredPrompt ? (
                <div
                  style={{
                    borderRadius: "12px",
                    background: "#1e293b",
                    border: "1px solid #475569",
                    padding: "12px",
                    fontSize: "12px",
                    color: "#e2e8f0",
                    lineHeight: 1.6,
                  }}
                >
                  <div style={{ fontWeight: 800, color: "#38bdf8", display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
                    <Share size={14} /> วิธีติดตั้งบน iPhone / iPad (Safari)
                  </div>
                  1. แตะปุ่ม <strong>แชร์ (Share)</strong> ด้านล่างหน้าจอ<br />
                  2. เลือก <strong>"เพิ่มไปยังหน้าจอโฮม"</strong><br />
                  3. แตะ <strong>"เพิ่ม"</strong> เพื่อเสร็จสิ้น
                </div>
              ) : (
                <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
                  <button
                    type="button"
                    onClick={handleClose}
                    style={{
                      flex: 1,
                      padding: "12px",
                      borderRadius: "12px",
                      background: "#1e293b",
                      border: "1px solid #475569",
                      color: "#cbd5e1",
                      fontSize: "13px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    ไว้ทีหลัง
                  </button>
                  <button
                    type="button"
                    disabled={!accepted || installing || !deferredPrompt}
                    onClick={handleConfirmInstall}
                    style={{
                      flex: 1.6,
                      padding: "12px",
                      borderRadius: "12px",
                      background:
                        accepted && deferredPrompt
                          ? "linear-gradient(135deg, #10b981, #0284c7)"
                          : "#334155",
                      border: "none",
                      color: accepted && deferredPrompt ? "#ffffff" : "#94a3b8",
                      fontSize: "13px",
                      fontWeight: 800,
                      cursor: accepted && deferredPrompt ? "pointer" : "not-allowed",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "6px",
                    }}
                  >
                    <CheckCircle2 size={16} />
                    {installing ? "กำลังติดตั้ง..." : "ยอมรับและติดตั้งแอป"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}