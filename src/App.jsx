import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';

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

function Guard({ children, allowedRoles = null }) {
  return <ProtectedRoute allowedRoles={allowedRoles}>{children}</ProtectedRoute>;
}
function hasActiveSession() {
  try {
    const token = localStorage.getItem('token');
    const rawUserData = localStorage.getItem('userData');
    if (rawUserData) {
      const user = JSON.parse(rawUserData);
      if (user && (user.account_id || user.id || user.username || token)) {
        return true;
      }
    }
    if (token && token !== 'undefined' && token !== 'null') {
      return true;
    }

    const raw =
      localStorage.getItem('banrao_auth_session') ||
      localStorage.getItem('cyrus_trust_session_v1') ||
      sessionStorage.getItem('banrao_auth_session');
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    const fallbackToken = parsed?.session_token || parsed?.token || parsed?.access_token;
    const accountId = parsed?.account_id || parsed?.user?.account_id;
    if (!fallbackToken && !accountId) return false;
    if (parsed?.expires_at && new Date(parsed.expires_at).getTime() <= Date.now()) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}


function App() {
  const loggedIn = hasActiveSession();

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
        <Route path="*" element={<Navigate to={loggedIn ? '/dashboard' : '/login'} replace />} />
      </Routes>

      {loggedIn && <CustomerDeliveryTrackerPill />}
      <CyrusGlobalAssistant />
    </BrowserRouter>
  );
}

export default App;
