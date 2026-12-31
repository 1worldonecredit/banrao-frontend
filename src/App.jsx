import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import { API_URL } from './config';

// ==========================================
// 1. ส่วนนำเข้า (Import) หน้าต่างๆ (Pages)
// ==========================================
// ระบบบัญชีและหน้าหลัก
import Register from './pages/Register';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import RegisterCitizen from './pages/RegisterCitizen';

// บริการและร้านค้าในชุมชน
import HotelSearch from './pages/HotelSearch';
import HotelMap from './pages/HotelMap';
import NearbyHotels from './pages/NearbyHotels';
import MonthlyRentals from './pages/MonthlyRentals';
import Restaurants from './pages/Restaurants';
import Shop from './pages/Shop';
import Mechanics from './pages/Mechanics';
import Taxis from './pages/Taxis';

// การจัดการสถานที่และหมู่บ้าน
import AddCommunityPlace from './pages/AddCommunityPlace';
import MyPlaces from './pages/MyPlaces';
import EditPlace from './pages/EditPlace';
import RegisterVillage from './pages/RegisterVillage';
import VillageDetails from './pages/TempVillageDetails';
import Layout from './components/Layout';

// ระบบสมาชิก สื่อ และอื่นๆ
import Team from './pages/team';
import Wallet from './pages/Wallet';
import Media from './pages/Media';
import PostVedio from './pages/PostVedio';
import Profile from './pages/Profile';
import Orders from './pages/Orders';
import Bookings from './pages/Bookings';
import Jobs from './pages/Jobs';

// ระบบบริหารจัดการชุมชน (Community Management)
import MenuManagement from './pages/MenuManagement';
import PositionManagement from './pages/PositionManagement';
import CommunityLeaders from './pages/CommunityLeaders';
import AssignPosition from './pages/AssignPosition';
import AddHousehold from './pages/AddHousehold';
import AddVillageMaster from './pages/AddVillageMaster';
import ManagePopulation from './pages/ManagePopulation';
import ApiTracker from './pages/ApiTracker';
import ManageAreaStructure from './pages/ManageAreaStructure';
import WaterUsers from './pages/WaterUsers';
import WaterBilling from './pages/WaterBilling';
import MyWaterBills from './pages/MyWaterBills';
import VillageAccessGuard from './components/VillageAccessGuard';
import ParkgatePackages from './pages/ParkgatePackages';
import BankAccountsPage from './pages/BankAccountsPage';
import MyShopDashboard from './pages/MyShopDashboard';
import LandingPage from './pages/LandingPage';
import PwaInstallModal from './components/PwaInstallModal';
import WaterRequestPage from './pages/WaterRequestPage';
import ShipperRegisterPage from './pages/ShipperRegisterPage';
import ShipperJobBoardPage from './pages/ShipperJobBoardPage';
import ChatPage from './pages/ChatPage';
import CustomerDeliveryTrackerPill from './components/shop/CustomerDeliveryTrackerPill';
import CyrusGlobalAssistant from './components/CyrusGlobalAssistant';
import MerchantVoiceStudio from './pages/MerchantVoiceStudio';

// ระบบรับสายกลาง และแจ้งเตือนความปลอดภัย/สแกน QR เข้าคอมฯ
import GlobalCallListener from './components/chat/GlobalCallListener';
import GlobalSecurityAlertListener from './components/security/GlobalSecurityAlertListener';

function Guard({ children, allowedRoles = null }) {
  return <ProtectedRoute allowedRoles={allowedRoles}>{children}</ProtectedRoute>;
}

function cleanTokenValue(val) {
  return val && val !== 'undefined' && val !== 'null' ? String(val).trim() : '';
}

function readAuthSnapshot() {
  try {
    const token = cleanTokenValue(localStorage.getItem('token'));
    const sessionToken = cleanTokenValue(localStorage.getItem('session_token'));
    const rawUserData = localStorage.getItem('userData');
    let user = null;

    if (rawUserData) {
      const parsedUser = JSON.parse(rawUserData);
      if (parsedUser && typeof parsedUser === 'object') {
        user = {
          ...parsedUser,
          account_id: parsedUser.account_id || parsedUser.id || ''
        };
      }
    }

    if (user && (user.account_id || user.username || token || sessionToken)) {
      return {
        loggedIn: true,
        token: token || sessionToken,
        sessionToken,
        user
      };
    }

    if (token || sessionToken) {
      return {
        loggedIn: true,
        token: token || sessionToken,
        sessionToken,
        user: null
      };
    }

    const raw =
      localStorage.getItem('banrao_auth_session') ||
      localStorage.getItem('cyrus_trust_session_v1') ||
      sessionStorage.getItem('banrao_auth_session');
    if (!raw) return { loggedIn: false, token: '', sessionToken: '', user: null };

    const parsed = JSON.parse(raw);
    const fallbackToken = cleanTokenValue(
      parsed?.session_token || parsed?.token || parsed?.access_token
    );
    const fallbackUser = parsed?.user || (parsed?.account_id ? parsed : null);
    const accountId = fallbackUser?.account_id || parsed?.account_id;

    if (!fallbackToken && !accountId) {
      return { loggedIn: false, token: '', sessionToken: '', user: null };
    }
    if (parsed?.expires_at && new Date(parsed.expires_at).getTime() <= Date.now()) {
      return { loggedIn: false, token: '', sessionToken: '', user: null };
    }

    return {
      loggedIn: true,
      token: fallbackToken,
      sessionToken: cleanTokenValue(parsed?.session_token),
      user: fallbackUser
        ? { ...fallbackUser, account_id: fallbackUser.account_id || fallbackUser.id || accountId || '' }
        : null
    };
  } catch {
    return { loggedIn: false, token: '', sessionToken: '', user: null };
  }
}

function clearAuthStorage() {
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('session_token');
    localStorage.removeItem('userData');
    localStorage.removeItem('banrao_auth_session');
    localStorage.removeItem('cyrus_trust_session_v1');
    sessionStorage.removeItem('banrao_auth_session');
  } catch {}
  window.dispatchEvent(new Event('userDataUpdated'));
  window.dispatchEvent(new Event('banraoAuthChanged'));
}

// ตัวรันระบบส่วนกลางภายใน BrowserRouter (ใช้ navigate ได้และรับคำสั่ง Logout กลาง)
function AppGlobalRuntime({ authState, onSyncAuth }) {
  const navigate = useNavigate();

  const handleForceLogout = useCallback(() => {
    clearAuthStorage();
    onSyncAuth();
    navigate('/login', { replace: true });
  }, [navigate, onSyncAuth]);

  const handleLogout = useCallback(async () => {
    const activeToken = cleanTokenValue(authState.token || localStorage.getItem('token'));
    const activeSessionToken = cleanTokenValue(
      authState.sessionToken || localStorage.getItem('session_token')
    );

    if (activeToken || activeSessionToken) {
      try {
        const headers = {};
        if (activeToken) headers.Authorization = `Bearer ${activeToken}`;
        if (activeSessionToken) headers['x-session-token'] = activeSessionToken;
        await fetch(`${API_URL}/api/device-auth/logout`, {
          method: 'POST',
          headers
        });
      } catch {
        // ออกจากระบบฝั่งเครื่องต่อได้แม้เน็ตหลุด
      }
    }

    handleForceLogout();
  }, [authState.token, authState.sessionToken, handleForceLogout]);

  // รองรับการสั่งออกจากระบบจากหน้าใดก็ได้ด้วย event: window.dispatchEvent(new Event('banraoLogout'))
  useEffect(() => {
    const onLogoutEvent = () => handleLogout();
    const onForceLogoutEvent = () => handleForceLogout();
    window.addEventListener('banraoLogout', onLogoutEvent);
    window.addEventListener('banraoForceLogout', onForceLogoutEvent);
    return () => {
      window.removeEventListener('banraoLogout', onLogoutEvent);
      window.removeEventListener('banraoForceLogout', onForceLogoutEvent);
    };
  }, [handleLogout, handleForceLogout]);

  return (
    <>
      {authState.loggedIn && <CustomerDeliveryTrackerPill />}
      {authState.loggedIn && authState.user?.account_id && (
        <GlobalCallListener currentUser={authState.user} />
      )}
      {authState.loggedIn && authState.token && (
        <GlobalSecurityAlertListener
          token={authState.token}
          onForceLogout={handleForceLogout}
        />
      )}
      <CyrusGlobalAssistant />
    </>
  );
}

function App() {
  const [authState, setAuthState] = useState(() => readAuthSnapshot());

  const syncAuth = useCallback(() => {
    setAuthState(readAuthSnapshot());
  }, []);

  useEffect(() => {
    window.addEventListener('userDataUpdated', syncAuth);
    window.addEventListener('banraoAuthChanged', syncAuth);
    window.addEventListener('storage', syncAuth);
    return () => {
      window.removeEventListener('userDataUpdated', syncAuth);
      window.removeEventListener('banraoAuthChanged', syncAuth);
      window.removeEventListener('storage', syncAuth);
    };
  }, [syncAuth]);

  // ขอสิทธิ์จัดเก็บข้อมูลถาวรเมื่อผู้ใช้ล็อกอินอยู่ (ช่วยลดโอกาสเบราว์เซอร์ลบ localStorage เอง)
  useEffect(() => {
    if (authState.loggedIn && navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }
  }, [authState.loggedIn]);

  return (
    <BrowserRouter>
      {/* Popup แนะนำแอป + ยอมรับเงื่อนไขการติดตั้ง (แสดงอัตโนมัติเมื่อยังไม่ติดตั้ง) */}
      <PwaInstallModal />

      {/* ========================================== */}
      {/* 2. ส่วนกำหนดเส้นทาง (Routes) */}
      {/* ========================================== */}
      <Routes>
        {/* หน้าสาธารณะก่อน Login */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/register-citizen" element={<RegisterCitizen />} />

        {/* หน้าภายในระบบ (ต้อง Login ก่อน ห้ามเข้าผ่าน URL ตรงๆ) */}
        <Route path="/dashboard" element={<Guard><Dashboard /></Guard>} />

        <Route path="/hotels" element={<Guard><HotelSearch /></Guard>} />
        <Route path="/hotel-map" element={<Guard><HotelMap /></Guard>} />
        <Route path="/nearby-hotels" element={<Guard><NearbyHotels /></Guard>} />
        <Route path="/monthly-rentals" element={<Guard><MonthlyRentals /></Guard>} />

        <Route path="/restaurants" element={<Guard><Restaurants /></Guard>} />
        <Route path="/shop" element={<Guard><Shop /></Guard>} />
        <Route path="/mechanics" element={<Guard><Mechanics /></Guard>} />
        <Route path="/taxis" element={<Guard><Taxis /></Guard>} />
        <Route path="/add-place" element={<Guard><AddCommunityPlace /></Guard>} />
        <Route path="/my-places" element={<Guard><MyPlaces /></Guard>} />
        <Route path="/edit-place/:id" element={<Guard><EditPlace /></Guard>} />
        <Route path="/register-village" element={<Guard><RegisterVillage /></Guard>} />
        <Route path="/village-details" element={<Guard><VillageDetails /></Guard>} />
        <Route path="/team" element={<Guard><Team /></Guard>} />
        <Route path="/wallet" element={<Guard><Wallet /></Guard>} />
        <Route path="/media" element={<Guard><Media /></Guard>} />
        <Route path="/post-vedio" element={<Guard><PostVedio /></Guard>} />
        <Route path="/profile" element={<Guard><Profile /></Guard>} />
        <Route path="/orders" element={<Guard><Orders /></Guard>} />
        <Route path="/bookings" element={<Guard><Bookings /></Guard>} />
        <Route path="/jobs" element={<Guard><Jobs /></Guard>} />
        <Route path="/chat" element={<Guard><ChatPage /></Guard>} />
        <Route path="/my-orders" element={<Guard><Navigate to="/shop" replace /></Guard>} />

        <Route path="/shipper-jobs" element={<Guard><ShipperJobBoardPage /></Guard>} />

        {/* ระบบบริหารจัดการชุมชน */}
        <Route path="/menu-management" element={<Guard><MenuManagement /></Guard>} />
        <Route path="/position-management" element={<Guard><PositionManagement /></Guard>} />

        {/* เส้นทางที่ล็อกสิทธิ์และกั้นเขตหมู่บ้านด้วย ProtectedRoute + VillageAccessGuard */}
        <Route
          path="/community-leaders"
          element={
            <Guard>
              <VillageAccessGuard
                requiredPermission="can_manage_village_core"
                pageTitle="ทำเนียบผู้นำและคณะทำงาน"
              >
                <CommunityLeaders />
              </VillageAccessGuard>
            </Guard>
          }
        />
        <Route path="/assign-position" element={<Guard><AssignPosition /></Guard>} />
        <Route path="/add-household" element={<Guard><AddHousehold /></Guard>} />
        <Route path="/add-village-master" element={<Guard><AddVillageMaster /></Guard>} />
        <Route path="/manage-population" element={<Guard><ManagePopulation /></Guard>} />
        <Route path="/api-tracker" element={<Guard><ApiTracker /></Guard>} />
        <Route path="/manage-area" element={<Guard><ManageAreaStructure /></Guard>} />
        <Route path="/packages" element={<Guard><ParkgatePackages /></Guard>} />
        <Route path="/bank-accounts" element={<Guard><BankAccountsPage /></Guard>} />
        <Route path="/my-shop" element={<Guard><MyShopDashboard /></Guard>} />
        <Route path="/water-request" element={<Guard><WaterRequestPage /></Guard>} />
        <Route path="/shipper-register" element={<Guard><ShipperRegisterPage /></Guard>} />

        <Route
          path="/water-users"
          element={
            <Guard>
              <VillageAccessGuard
                requiredPermission="can_view_water_users"
                pageTitle="ผู้ใช้น้ำประปาหมู่บ้าน"
              >
                <WaterUsers />
              </VillageAccessGuard>
            </Guard>
          }
        />
        <Route
          path="/water-billing"
          element={
            <Guard>
              <VillageAccessGuard
                requiredPermission="can_record_water_bills"
                pageTitle="จดมิเตอร์น้ำและรายงาน"
              >
                <WaterBilling />
              </VillageAccessGuard>
            </Guard>
          }
        />
        <Route
          path="/my-water-bills"
          element={
            <Guard>
              <VillageAccessGuard
                requiredPermission="can_view_my_water_bills"
                pageTitle="บิลค่าน้ำของฉัน"
              >
                <MyWaterBills />
              </VillageAccessGuard>
            </Guard>
          }
        />
        <Route path="/merchant-studio" element={<Guard><MerchantVoiceStudio /></Guard>} />

        {/* เส้นทางไม่พบหน้า ให้กลับไปหน้าแรก/Login */}
        <Route path="*" element={<Navigate to={authState.loggedIn ? '/dashboard' : '/login'} replace />} />
      </Routes>

      <AppGlobalRuntime authState={authState} onSyncAuth={syncAuth} />
    </BrowserRouter>
  );
}

export default App;
