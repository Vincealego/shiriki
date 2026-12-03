import { Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import HomePage from './pages/HomePage';
import ItemDetail from './pages/ItemDetail';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import WishlistPage from './pages/WishlistPage';
import MyBorrowsPage from './pages/MyBorrowsPage';
import WaitlistPage from './pages/WaitlistPage';
import SpaceBookingPage from './pages/SpaceBookingPage';
import NotFoundPage from './pages/NotFoundPage';
import AdminItems from './pages/admin/AdminItems';
import AdminBorrowRequests from './pages/admin/AdminBorrowRequests';
import AdminBookings from './pages/admin/AdminBookings';
import AdminWaitlist from './pages/admin/AdminWaitlist';

export default function App() {
  return (
    <>
      <Navbar />
      <main className="container main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/items/:id" element={<ItemDetail />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/wishlist" element={<ProtectedRoute><WishlistPage /></ProtectedRoute>} />
          <Route path="/my-borrows" element={<ProtectedRoute><MyBorrowsPage /></ProtectedRoute>} />
          <Route path="/waitlist" element={<ProtectedRoute><WaitlistPage /></ProtectedRoute>} />
          <Route path="/spaces" element={<ProtectedRoute><SpaceBookingPage /></ProtectedRoute>} />
          <Route path="/admin/items" element={<ProtectedRoute role="STEWARD"><AdminItems /></ProtectedRoute>} />
          <Route path="/admin/borrow-requests" element={<ProtectedRoute role="STEWARD"><AdminBorrowRequests /></ProtectedRoute>} />
          <Route path="/admin/bookings" element={<ProtectedRoute role="STEWARD"><AdminBookings /></ProtectedRoute>} />
          <Route path="/admin/waitlist" element={<ProtectedRoute role="STEWARD"><AdminWaitlist /></ProtectedRoute>} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <footer className="footer">
        <div className="container">Shiriki Library of Things · Borrow, don&apos;t buy · Supporting UN SDG 12: Responsible Consumption &amp; Production</div>
      </footer>
    </>
  );
}
