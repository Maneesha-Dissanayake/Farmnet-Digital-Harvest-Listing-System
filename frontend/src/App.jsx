import React from 'react';
import { Routes, Route, useNavigate, Navigate, Outlet } from 'react-router-dom';
import './App.css';
import ProductDetails from './Pages/ProductDetails';

// Modals
import LoginModal from './Components/Auth/LoginModal';
import RegisterModal from './Components/Auth/RegisterModal';
import ProtectedRoute from './Components/Auth/ProtectedRoute';
import ForgotPassword from './Components/Auth/ForgotPassword';
import ResetPassword from './Components/Auth/ResetPassword';

// Pages
import Home from './Pages/Landing/Home';
import About from './Pages/About/About';
import ChatPage from './Pages/Landing/ChatPage';
import Marketplace from './Pages/Marketplace';
import Dashboard from './Pages/Seller/Dashboard';
import PostAdvertesetment from './Pages/Seller/PostAdvertesetment';
import PublicProfile from './Pages/Seller/PublicProfile';
import EditAdvertisement from './Pages/Seller/EditAdvertisement';
import ReportPage from './Pages/ReportPage';
import ReportDetail from './Pages/ReportDetail';
import EditSellerProfile from './Pages/Seller/EditSellerProfile';
import PrivacyPolicy from './Pages/PrivacyPolicy';
import SellerAnalytics from './Pages/Seller/SellerAnalytics';

// Admin Management modules
import AdminDashboard from './Pages/Admin/AdminDashboard';
import UserManagement from './Pages/Admin/UserManagement';
import AdModeration from './Pages/Admin/AdModeration';
import ReportUpdate from './Pages/Admin/ReportUpdate';
import Analytics from './Pages/Admin/Analytics';
import CategorySetup from './Pages/Admin/CategorySetup';
import Settings from './Pages/Admin/Settings';
import ReportSummary from './Pages/Admin/ReportSummary';
import AdminUserDetails from './Pages/Admin/AdminUserDetails';

// Prevent logged-in sellers/admins from visiting guest/buyer routes
function GuestOrBuyerRoute() {
  const token = localStorage.getItem('token');
  let user = null;
  try {
    user = JSON.parse(localStorage.getItem('user'));
  } catch {
    user = null;
  }

  if (token && user?.role === 'seller') {
    return <Navigate to="/dashboard" replace />;
  }
  if (token && user?.role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return <Outlet />;
}

function App() {
  const navigate = useNavigate();

  return (
    <div className="App">
      <Routes>
        {/* Landing & Public Routes */}
        <Route element={<GuestOrBuyerRoute />}>
          <Route path="/" element={<Home />} />
          <Route path="/mainhome" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/products" element={<Marketplace />} />
          <Route path="/market" element={<Marketplace />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
        </Route>

        {/* Auth Modals */}
        <Route
          path="/register"
          element={
            <RegisterModal
              isOpen={true}
              onClose={() => navigate('/')}
              onSwitchToLogin={() => navigate('/login')}
            />
          }
        />
        <Route
          path="/login"
          element={
            <LoginModal
              isOpen={true}
              onClose={() => navigate('/')}
              onSwitchToRegister={() => navigate('/register')}
            />
          }
        />
        <Route path="/forgot-password" element={<ForgotPassword/>} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />

        {/* Authenticated Routes */}
        <Route element={<ProtectedRoute />}>
          <Route path="/chat" element={<ChatPage />} />
        </Route>

        {/* Protected Seller Routes */}
        <Route element={<ProtectedRoute allowedRoles={['seller']} />}>
          <Route path="/post-advertisement" element={<PostAdvertesetment />} />
          <Route path="/edit-advertisement/:id" element={<EditAdvertisement />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/dashboard/about" element={<About showNav={false} />} />
          <Route path="/dashboard/public-profile" element={<PublicProfile showNav={false} />} />
          <Route path="/dashboard/public-profile/:id" element={<PublicProfile showNav={false} />} />
          <Route path="/seller-chat" element={<ChatPage />} />
          <Route path="/seller/edit-profile" element={<EditSellerProfile />} />
          <Route path="/seller-analytics" element={<SellerAnalytics />} />
        </Route>

        {/* Shared Authenticated Routes */}
        <Route element={<ProtectedRoute allowedRoles={['buyer', 'seller', 'admin']} />}>
          <Route path="/seller-profile/:id" element={<PublicProfile />} />
          <Route path="/listings/:id" element={<ProductDetails />} />
          <Route path="/products/:id" element={<ProductDetails />} />
          <Route path="/seller-profile" element={<PublicProfile />} />
          <Route path="/report" element={<ReportPage />} />
          <Route path="/reports/:id" element={<ReportDetail />} />
        </Route>

        {/* Protected Admin Routes */}
        <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/users" element={<UserManagement />} />
          <Route path="/admin/ads" element={<AdModeration />} />
          <Route path="/admin/report-update" element={<ReportUpdate />} />
          <Route path="/admin/analytics" element={<Analytics />} />
          <Route path="/admin/category-setup" element={<CategorySetup />} />
          <Route path="/admin/settings" element={<Settings />} />
          <Route path="/admin/reports" element={<ReportSummary />} />
          <Route path="/admin/users/:id" element={<AdminUserDetails />} />
          <Route
            path="/admin/verifications"
            element={<Navigate to="/admin/users?tab=verifications" replace />}
          />
        </Route>
      </Routes>
    </div>
  );
}

export default App;