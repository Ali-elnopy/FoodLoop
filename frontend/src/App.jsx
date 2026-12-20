import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Listings from './pages/Listings.jsx';
import DonationDetail from './pages/DonationDetail.jsx';
import AddDonation from './pages/AddDonation.jsx';
import Requests from './pages/Requests.jsx';
import Predictions from './pages/Predictions.jsx';

// Route guard: mirrors the backend role rules. The backend remains the real authority.
function Protected({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<Dashboard />} />
        <Route path="listings" element={<Listings />} />
        <Route path="listings/:id" element={<DonationDetail />} />
        <Route path="donations/new" element={<Protected roles={['FOOD_PROVIDER']}><AddDonation /></Protected>} />
        <Route path="requests" element={<Requests />} />
        <Route path="predictions" element={<Protected roles={['ADMIN', 'FOOD_PROVIDER']}><Predictions /></Protected>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
