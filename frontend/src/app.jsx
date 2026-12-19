import './app.css';
import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import AdminLayout from './layouts/AdminLayout';
import PublicLayout from './layouts/PublicLayout';
import { getAdminToken } from './lib/api';
import AdminChatbot from './pages/admin/AdminChatbot';
import AdminColors from './pages/admin/AdminColors';
import AdminLogin from './pages/admin/AdminLogin';
import AdminMaterials from './pages/admin/AdminMaterials';
import AdminProducts from './pages/admin/AdminProducts';
import AdminSettings from './pages/admin/AdminSettings';
import AdminSizes from './pages/admin/AdminSizes';
import Dashboard from './pages/admin/Dashboard';
import OrderDetail from './pages/admin/OrderDetail';
import Orders from './pages/admin/Orders';
import Report from './pages/admin/Report';
import Catalog from './pages/public/Catalog';
import ChatbotPage from './pages/public/ChatbotPage';
import Contact from './pages/public/Contact';
import Home from './pages/public/Home';
import HowToOrder from './pages/public/HowToOrder';
import NotFound from './pages/public/NotFound';
import OrderPage from './pages/public/OrderPage';
import ProductDetail from './pages/public/ProductDetail';
import Track from './pages/public/Track';

function RequireAuth({ children }) {
  const token = getAdminToken();
  return token ? children : <Navigate to="/admin/login" replace />;
}

function PublicRoute({ children }) {
  return <PublicLayout>{children}</PublicLayout>;
}

function AdminRoute({ children }) {
  return (
    <RequireAuth>
      <AdminLayout>{children}</AdminLayout>
    </RequireAuth>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
      <Route path="/" element={<PublicRoute><Home /></PublicRoute>} />
      <Route path="/katalog" element={<PublicRoute><Catalog /></PublicRoute>} />
      <Route path="/katalog/:code" element={<PublicRoute><ProductDetail /></PublicRoute>} />
      <Route path="/produk/:code" element={<PublicRoute><ProductDetail /></PublicRoute>} />
      <Route path="/keranjang" element={<Navigate to="/pesan" replace />} />
      <Route path="/checkout" element={<Navigate to="/pesan" replace />} />
      <Route path="/pesan" element={<PublicRoute><OrderPage /></PublicRoute>} />
      <Route path="/lacak" element={<PublicRoute><Track /></PublicRoute>} />
      <Route path="/lacak/:identifier" element={<PublicRoute><Track /></PublicRoute>} />
      <Route path="/cara-pesan" element={<PublicRoute><HowToOrder /></PublicRoute>} />
      <Route path="/chatbot" element={<PublicRoute><ChatbotPage /></PublicRoute>} />
      <Route path="/kontak" element={<PublicRoute><Contact /></PublicRoute>} />

      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminRoute><Dashboard /></AdminRoute>} />
      <Route path="/admin/pesanan" element={<AdminRoute><Orders /></AdminRoute>} />
      <Route path="/admin/pesanan/:id" element={<AdminRoute><OrderDetail /></AdminRoute>} />
      <Route path="/admin/chatbot" element={<AdminRoute><AdminChatbot /></AdminRoute>} />
      <Route path="/admin/produk" element={<AdminRoute><AdminProducts /></AdminRoute>} />
      <Route path="/admin/bahan" element={<AdminRoute><AdminMaterials /></AdminRoute>} />
      <Route path="/admin/warna" element={<AdminRoute><AdminColors /></AdminRoute>} />
      <Route path="/admin/ukuran" element={<AdminRoute><AdminSizes /></AdminRoute>} />
      <Route path="/admin/pesan-masuk" element={<Navigate to="/admin" replace />} />
      <Route path="/admin/pengaturan" element={<AdminRoute><AdminSettings /></AdminRoute>} />
      <Route path="/admin/laporan" element={<AdminRoute><Report /></AdminRoute>} />
      <Route path="/admin/analitik" element={<Navigate to="/admin" replace />} />

      <Route path="*" element={<PublicRoute><NotFound /></PublicRoute>} />
    </Routes>
    </>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
