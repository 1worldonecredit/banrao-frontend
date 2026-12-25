import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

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
import villageDetails from './pages/TempVillageDetails';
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

// 🌟 ระบบบริหารจัดการชุมชน (Community Management)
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
import MyShopDashboard from "./pages/MyShopDashboard";
import LandingPage from './pages/LandingPage';
import PwaInstallModal from './components/PwaInstallModal';
// ด้านบน (ส่วน Import)
import WaterRequestPage from './pages/WaterRequestPage';
import ShipperRegisterPage from "./pages/ShipperRegisterPage";
import ShipperJobBoardPage from "./pages/ShipperJobBoardPage";
import ChatPage from './pages/ChatPage';
import CustomerDeliveryTrackerPill from "./components/shop/CustomerDeliveryTrackerPill";
//import ShipperFleetManager from "./pages/ShipperFleetManager";
import CyrusGlobalAssistant from './components/CyrusGlobalAssistant';
import MerchantVoiceStudio from './pages/MerchantVoiceStudio';



function App() {
  return (
    <BrowserRouter>
      {/* Popup แนะนำแอป + ยอมรับเงื่อนไขการติดตั้ง (แสดงอัตโนมัติเมื่อยังไม่ติดตั้ง) */}
      <PwaInstallModal />

      {/* ========================================== */}
      {/* 2. ส่วนกำหนดเส้นทาง (Routes) */}
      {/* วิธีเพิ่มหน้าใหม่: <Route path="/ชื่อurl" element={<ชื่อComponent />} /> */}
      {/* ========================================== */}
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/register-citizen" element={<RegisterCitizen />} />

        <Route path="/hotels" element={<HotelSearch />} />
        <Route path="/hotel-map" element={<HotelMap />} />
        <Route path="/nearby-hotels" element={<NearbyHotels />} />
        <Route path="/monthly-rentals" element={<MonthlyRentals />} />

        <Route path="/restaurants" element={<Restaurants />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/mechanics" element={<Mechanics />} />
        <Route path="/taxis" element={<Taxis />} />
        <Route path="/add-place" element={<AddCommunityPlace />} />
        <Route path="/my-places" element={<MyPlaces />} />
        <Route path="/edit-place/:id" element={<EditPlace />} />
        <Route path="/register-village" element={<RegisterVillage />} />
        <Route path="/village-details" element={<villageDetails />} />
        <Route path="/team" element={<Team />} />
        <Route path="/wallet" element={<Wallet />} />
        <Route path="/media" element={<Media />} />
        <Route path="/post-vedio" element={<PostVedio />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/bookings" element={<Bookings />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/chat" element={<ChatPage/>} />
        <Route path="/my-orders" element={<Navigate to="/shop" replace />} />

        <Route path="/shipper-jobs" element={<ShipperJobBoardPage />} />

        {/* 🌟 เส้นทางสำหรับระบบบริหารจัดการชุมชน */}
        <Route path="/menu-management" element={<MenuManagement />} />
        <Route path="/position-management" element={<PositionManagement />} />

        {/* 🛡️ เส้นทางที่ล็อกสิทธิ์และกั้นเขตหมู่บ้านด้วย VillageAccessGuard */}
        <Route
          path="/community-leaders"
          element={
            <VillageAccessGuard
              requiredPermission="can_manage_village_core"
              pageTitle="ทำเนียบผู้นำและคณะทำงาน"
            >
              <CommunityLeaders />
            </VillageAccessGuard>
          }
        />
        <Route path="/assign-position" element={<AssignPosition />} />
        <Route path="/add-household" element={<AddHousehold />} />
        <Route path="/add-village-master" element={<AddVillageMaster />} />
        <Route path="/manage-population" element={<ManagePopulation />} />
        <Route path="/api-tracker" element={<ApiTracker />} />
        <Route path="/manage-area" element={<ManageAreaStructure />} />
        <Route path="/packages" element={<ParkgatePackages />} />
        <Route path="/bank-accounts" element={<BankAccountsPage />} />
        <Route path="/my-shop" element={<MyShopDashboard />} />
        <Route path="/water-request" element={<WaterRequestPage />} />
        <Route path="/shipper-register" element={<ShipperRegisterPage />} />
        {/* <Route path="/shipper-jobs" element={<ShipperFleetManager />} />*/}

        <Route
          path="/water-users"
          element={
            <VillageAccessGuard
              requiredPermission="can_view_water_users"
              pageTitle="ผู้ใช้น้ำประปาหมู่บ้าน"
            >
              <WaterUsers />
            </VillageAccessGuard>
          }
        />
        <Route
          path="/water-billing"
          element={
            <VillageAccessGuard
              requiredPermission="can_record_water_bills"
              pageTitle="จดมิเตอร์น้ำและรายงาน"
            >
              <WaterBilling />
            </VillageAccessGuard>
          }
        />
        <Route
          path="/my-water-bills"
          element={
            <VillageAccessGuard
              requiredPermission="can_view_my_water_bills"
              pageTitle="บิลค่าน้ำของฉัน"
            >
              <MyWaterBills />
            </VillageAccessGuard>
          }
        />
           <Route path="/merchant-studio" element={<MerchantVoiceStudio />} />
    </Routes>

    <CustomerDeliveryTrackerPill />
    <CyrusGlobalAssistant />
  </BrowserRouter>

  );
}

export default App;