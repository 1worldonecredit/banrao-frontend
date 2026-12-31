import React, { useState, useEffect } from 'react';
import { LogIn, LogOut, Menu, Wallet, Award, Diamond, Crown, QrCode } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import NotificationBell from './NotificationBell';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';

// แสดงป้ายแพ็กเกจเฉพาะระดับ Silver / Diamond / VIP (เอา Free ออกแล้วเพื่อไม่ให้แถบแน่น)
const PACKAGE_BADGE_MAP = {
  SILVER: {
    label: 'Silver',
    Icon: Award,
    bg: 'linear-gradient(135deg, #f4f4f5, #e4e4e7)',
    color: '#27272a',
    border: '1px solid #a1a1aa'
  },
  DIAMOND: {
    label: 'Diamond',
    Icon: Diamond,
    bg: 'linear-gradient(135deg, #e0f2fe, #cffafe)',
    color: '#0369a1',
    border: '1px solid #67e8f9'
  },
  VIP: {
    label: 'VIP',
    Icon: Crown,
    bg: 'linear-gradient(135deg, #fef3c7, #fde68a)',
    color: '#92400e',
    border: '1px solid #f59e0b'
  }
};

const TopNavbar = () => {
  const navigate = useNavigate();

  // State ควบคุม Sidebar และข้อมูลผู้ใช้งานที่ล็อกอินอยู่
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [userData, setUserData] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('userData') || 'null');
    } catch {
      return null;
    }
  });

  // ซิงค์ข้อมูลอัตโนมัติเมื่อมีการอัปเดตโปรไฟล์ รูปภาพ ระดับแพ็กเกจ หรือเข้า/ออกจากระบบ
  useEffect(() => {
    const syncUser = () => {
      try {
        setUserData(JSON.parse(localStorage.getItem('userData') || 'null'));
      } catch {
        setUserData(null);
      }
    };
    window.addEventListener('storage', syncUser);
    window.addEventListener('userDataUpdated', syncUser);
    window.addEventListener('banraoAuthChanged', syncUser);
    return () => {
      window.removeEventListener('storage', syncUser);
      window.removeEventListener('userDataUpdated', syncUser);
      window.removeEventListener('banraoAuthChanged', syncUser);
    };
  }, []);

  // ดึงยอดเงินล่าสุดจากเซิร์ฟเวอร์มาซิงค์บน Navbar อัตโนมัติเมื่อเปิดหน้าเว็บ
  useEffect(() => {
    const accId = userData?.account_id || userData?.id;
    if (!accId) return;
    let active = true;
    fetch(`${API_URL}/api/wallets/my?account_id=${encodeURIComponent(accId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.success || !Array.isArray(data.wallets) || data.wallets.length === 0) return;
        const latestBal = Number(data.wallets[0].balance || 0);
        let current = null;
        try {
          current = JSON.parse(localStorage.getItem('userData') || 'null');
        } catch {
          return;
        }
        // กันกรณีเพิ่งกดออกจากระบบแล้วผล fetch เก่าตอบกลับมาเขียน localStorage ซ้ำ
        if (!current || !(current.account_id || current.id)) return;
        if (Number(current.wallet_balance || 0) !== latestBal) {
          const updated = { ...current, wallet_balance: latestBal };
          localStorage.setItem('userData', JSON.stringify(updated));
          setUserData(updated);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [userData?.account_id, userData?.id]);

  const isLoggedIn = Boolean(userData && (userData.account_id || userData.id));
  const walletBalance = Number(userData?.wallet_balance || 0);
  const rawTier = String(userData?.package_tier || 'FREE').toUpperCase();
  const pkgBadge = PACKAGE_BADGE_MAP[rawTier] || null;
  const PackageIcon = pkgBadge?.Icon || null;

  const handleOpenQrApprove = () => {
    window.dispatchEvent(new Event('banraoOpenQrApprove'));
  };

  const handleLogoutClick = () => {
    if (window.confirm('ต้องการออกจากระบบใช่หรือไม่?')) {
      window.dispatchEvent(new Event('banraoLogout'));
    }
  };

  return (
    <>
      {/* Sidebar เมนูด้านข้าง */}
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      <div
        className="top-navbar"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '6px',
          padding: '8px 10px',
          backgroundColor: '#ffffff',
          borderBottom: '1px solid #e2e8f0',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)'
        }}
      >
        {/* ฝั่งซ้าย: ปุ่มเมนู 3 ขีด + ปุ่มสแกน QR เข้าคอมพิวเตอร์ */}
        <div className="nav-group" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          <button
            type="button"
            className="btn-icon"
            onClick={() => setIsSidebarOpen(true)}
            title="เมนู"
            aria-label="เปิดเมนู"
            style={{
              background: '#f1f5f9',
              border: 'none',
              borderRadius: '10px',
              width: '34px',
              height: '34px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#0f172a',
              flexShrink: 0
            }}
          >
            <Menu size={20} />
          </button>

          {isLoggedIn && (
            <button
              type="button"
              onClick={handleOpenQrApprove}
              title="สแกน QR เข้าคอมพิวเตอร์"
              aria-label="สแกน QR เข้าคอมพิวเตอร์"
              style={{
                background: 'linear-gradient(135deg, #ecfdf5, #d1fae5)',
                border: '1px solid #6ee7b7',
                borderRadius: '10px',
                width: '34px',
                height: '34px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: '#047857',
                flexShrink: 0
              }}
            >
              <QrCode size={18} />
            </button>
          )}
        </div>

        {/* ฝั่งขวา: Badge แพ็กเกจ (ซ่อน Free) + ยอดเงิน + กระดิ่ง + ปุ่มออกจากระบบ + รูปโปรไฟล์ */}
        <div className="nav-group" style={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
          {isLoggedIn ? (
            <>
              {/* 🏅 ป้ายระดับแพ็กเกจ (เฉพาะ Silver / Diamond / VIP) */}
              {pkgBadge && PackageIcon && (
                <button
                  type="button"
                  onClick={() => navigate('/packages')}
                  title={`แพ็กเกจปัจจุบัน: ${userData?.package_name || pkgBadge.label} (กดเพื่อดูหรือเปลี่ยนแพ็กเกจ)`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '3px',
                    padding: '4px 6px',
                    borderRadius: '999px',
                    border: pkgBadge.border,
                    background: pkgBadge.bg,
                    color: pkgBadge.color,
                    fontSize: '10.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  <PackageIcon size={12} />
                  <span>{pkgBadge.label}</span>
                </button>
              )}

              {/* 💰 ป้ายแสดงยอดเงิน */}
              <button
                type="button"
                onClick={() => navigate('/wallet')}
                title="กระเป๋าเงินของฉัน"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '5px 8px',
                  borderRadius: '999px',
                  border: '1px solid #a7f3d0',
                  background: 'linear-gradient(135deg, #ecfdf5, #d1fae5)',
                  color: '#065f46',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  boxShadow: '0 2px 6px rgba(16, 185, 129, 0.15)',
                  flexShrink: 0
                }}
              >
                <Wallet size={13} color="#059669" />
                <span>฿{walletBalance.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </button>

              {/* 🔔 กระดิ่งแจ้งเตือน (พร้อมระบบอ่านออกเสียงภาษาไทย) */}
              <NotificationBell />

              {/* 🚪 ปุ่มออกจากระบบ (มีกล่องยืนยันกันกดพลาด + ยกเลิก Session หลังบ้านจริง) */}
              <button
                type="button"
                onClick={handleLogoutClick}
                title="ออกจากระบบ"
                aria-label="ออกจากระบบ"
                style={{
                  background: '#fff1f2',
                  border: '1px solid #fecdd3',
                  borderRadius: '50%',
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#e11d48',
                  flexShrink: 0
                }}
              >
                <LogOut size={15} />
              </button>

              {/* 👤 รูปโปรไฟล์ผู้ใช้งาน (กดเพื่อไปหน้า Profile) */}
              <button
                type="button"
                onClick={() => navigate('/profile')}
                title={userData?.full_name || 'โปรไฟล์ของฉัน'}
                style={{
                  padding: '2px',
                  borderRadius: '50%',
                  border: 'none',
                  background: 'linear-gradient(135deg, #2563eb, #06b6d4)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 8px rgba(37, 99, 235, 0.25)',
                  flexShrink: 0
                }}
              >
                <img
                  src={userData?.userImage || '/profile-img.jpg'}
                  alt="Profile"
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '50%',
                    objectFit: 'cover',
                    border: '2px solid #ffffff',
                    display: 'block'
                  }}
                />
              </button>
            </>
          ) : (
            /* ปุ่มเข้าสู่ระบบ (แสดงเมื่อยังไม่ได้ล็อกอิน) */
            <button
              type="button"
              className="btn-icon btn-login"
              onClick={() => navigate('/login')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '999px',
                border: 'none',
                background: 'linear-gradient(135deg, #2563eb, #4f46e5)',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <LogIn size={16} />
              <span>เข้าสู่ระบบ</span>
            </button>
          )}
        </div>
      </div>
    </>
  );
};

export default TopNavbar;
