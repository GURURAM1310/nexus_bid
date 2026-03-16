import { Link } from 'react-router-dom';
import { useAuth } from '../App';

export default function Landing() {
  const { user } = useAuth();
  return (
    <div className="landing fade-in">
      <section className="hero">
        <div className="hero-content">
          <h1>Real-Time Auctions with Escrow Protection</h1>
          <p>NexusBid brings you a next-generation auction platform with instant WebSocket bidding, atomic escrow credit locking, and live countdown timers. Your credits are always protected.</p>
          <div className="hero-buttons">
            {user ? (
              <Link to="/dashboard" className="btn btn-primary btn-lg">Go to Dashboard →</Link>
            ) : (<>
              <Link to="/register" className="btn btn-primary btn-lg">Start Bidding →</Link>
              <Link to="/login" className="btn btn-outline btn-lg">Sign In</Link>
            </>)}
          </div>
        </div>
      </section>
      <section className="features-section">
        <h2>Why NexusBid?</h2>
        <div className="features-grid">
          <div className="feature-card slide-up">
            <div className="feature-icon">⚡</div>
            <h3>Real-Time Bidding</h3>
            <p>Instant bid updates via WebSockets. No refresh needed. Sub-50ms latency.</p>
          </div>
          <div className="feature-card slide-up" style={{animationDelay:'0.1s'}}>
            <div className="feature-icon">🔒</div>
            <h3>Escrow Protection</h3>
            <p>Credits are locked in escrow during bidding. Automatic refunds when outbid.</p>
          </div>
          <div className="feature-card slide-up" style={{animationDelay:'0.2s'}}>
            <div className="feature-icon">⏱️</div>
            <h3>Live Countdown</h3>
            <p>Watch auctions end in real-time with precision countdown timers.</p>
          </div>
          <div className="feature-card slide-up" style={{animationDelay:'0.3s'}}>
            <div className="feature-icon">💎</div>
            <h3>Credit System</h3>
            <p>Manage your wallet with detailed transaction logs and balance tracking.</p>
          </div>
          <div className="feature-card slide-up" style={{animationDelay:'0.4s'}}>
            <div className="feature-icon">📊</div>
            <h3>Analytics Dashboard</h3>
            <p>Admin insights with bid activity graphs, user management, and system analytics.</p>
          </div>
          <div className="feature-card slide-up" style={{animationDelay:'0.5s'}}>
            <div className="feature-icon">🛡️</div>
            <h3>Atomic Transactions</h3>
            <p>All financial operations use database transactions to prevent double-spending.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
