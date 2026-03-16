import { useState, useEffect, createContext, useContext } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation, useNavigate } from 'react-router-dom';
import { Toaster, toast } from 'react-hot-toast';
import { getMe } from './services/api';
import { connectSocket, disconnectSocket, getSocket } from './socket/socket';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Auctions from './pages/Auctions';
import AuctionDetail from './pages/AuctionDetail';
import Wallet from './pages/Wallet';
import BidHistory from './pages/BidHistory';
import AdminDashboard from './pages/AdminDashboard';
import AuctionManagement from './pages/AuctionManagement';
import './index.css';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      getMe().then(u => { setUser(u); connectSocket(token); setupSocketListeners(); })
        .catch(() => { localStorage.removeItem('token'); })
        .finally(() => setLoading(false));
    } else { setLoading(false); }
  }, []);

  function setupSocketListeners() {
    const socket = getSocket();
    if (!socket) return;
    socket.on('refund_triggered', (data) => {
      toast.success(`💰 Refund: $${data.amount} returned from "${data.auction_title}"`);
      refreshUser();
    });
    socket.on('auction_ended', (data) => {
      toast(`🏁 Auction ended: "${data.title}"`);
    });
  }

  const loginUser = (data) => {
    localStorage.setItem('token', data.token);
    setUser(data.user);
    connectSocket(data.token);
    setTimeout(setupSocketListeners, 500);
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
    disconnectSocket();
  };

  const refreshUser = async () => {
    try { const u = await getMe(); setUser(u); } catch(e) {}
  };

  if (loading) return <div className="loader"><div className="spinner"></div></div>;
  return <AuthContext.Provider value={{ user, loginUser, logout, refreshUser }}>{children}</AuthContext.Provider>;
}

function Navbar() {
  const { user, logout, refreshUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => { if (user) refreshUser(); }, [location.pathname]);

  if (!user) return (
    <nav className="navbar">
      <Link to="/" className="navbar-brand"><span className="logo">NexusBid</span><span className="badge">Live</span></Link>
      <div className="nav-links">
        <Link to="/login" className="nav-link">Login</Link>
        <Link to="/register" className="btn btn-primary btn-sm">Get Started</Link>
      </div>
    </nav>
  );

  return (
    <nav className="navbar">
      <Link to="/dashboard" className="navbar-brand"><span className="logo">NexusBid</span><span className="badge">Live</span></Link>
      <div className="nav-links">
        <Link to="/dashboard" className={`nav-link ${location.pathname==='/dashboard'?'active':''}`}>Dashboard</Link>
        <Link to="/auctions" className={`nav-link ${location.pathname==='/auctions'?'active':''}`}>Auctions</Link>
        <Link to="/wallet" className={`nav-link ${location.pathname==='/wallet'?'active':''}`}>Wallet</Link>
        <Link to="/bids" className={`nav-link ${location.pathname==='/bids'?'active':''}`}>My Bids</Link>
        {user.role === 'admin' && <>
          <Link to="/admin" className={`nav-link ${location.pathname==='/admin'?'active':''}`}>📊 Admin</Link>
          <Link to="/admin/auctions" className={`nav-link ${location.pathname==='/admin/auctions'?'active':''}`}>⚙️ Manage</Link>
        </>}
      </div>
      <div className="nav-user">
        <div className="nav-wallet">💎 <span className="amount">${user.wallet_balance?.toFixed(2)}</span></div>
        <button className="btn-logout" onClick={() => { logout(); navigate('/'); }}>Logout</button>
      </div>
    </nav>
  );
}

function ProtectedRoute({ children, adminOnly }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/dashboard" />;
  return children;
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Navbar />
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/auctions" element={<ProtectedRoute><Auctions /></ProtectedRoute>} />
          <Route path="/auctions/:id" element={<ProtectedRoute><AuctionDetail /></ProtectedRoute>} />
          <Route path="/wallet" element={<ProtectedRoute><Wallet /></ProtectedRoute>} />
          <Route path="/bids" element={<ProtectedRoute><BidHistory /></ProtectedRoute>} />
          <Route path="/admin" element={<ProtectedRoute adminOnly><AdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/auctions" element={<ProtectedRoute adminOnly><AuctionManagement /></ProtectedRoute>} />
        </Routes>
        <Toaster position="top-right" toastOptions={{ className: 'notification-toast', duration: 4000 }} />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
