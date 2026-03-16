import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getAuctions } from '../services/api';
import { useAuth } from '../App';
import { getSocket } from '../socket/socket';

function Countdown({ endTime }) {
  const [timeLeft, setTimeLeft] = useState('');
  useEffect(() => {
    const calc = () => {
      const diff = new Date(endTime) - new Date();
      if (diff <= 0) { setTimeLeft('Ended'); return; }
      const h = Math.floor(diff/3600000);
      const m = Math.floor((diff%3600000)/60000);
      const s = Math.floor((diff%60000)/1000);
      setTimeLeft(`${h}h ${m}m ${s}s`);
    };
    calc();
    const interval = setInterval(calc, 1000);
    return () => clearInterval(interval);
  }, [endTime]);
  return <span style={{color:'var(--warning)', fontWeight:700, fontSize:'0.8rem'}}>{timeLeft}</span>;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [active, setActive] = useState([]);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const all = await getAuctions();
      setActive(all.filter(a => a.status === 'active'));
      setRecent(all.slice(0, 6));
    } catch(e) {}
    finally { setLoading(false); }
  };

  useEffect(() => {
    load();
    const socket = getSocket();
    if (socket) {
      socket.on('auction_started', load);
      socket.on('auction_ended', load);
      socket.on('auction_updated', load);
      return () => { socket.off('auction_started', load); socket.off('auction_ended', load); socket.off('auction_updated', load); };
    }
  }, []);

  if (loading) return <div className="loader"><div className="spinner"></div></div>;

  return (
    <div className="page-container fade-in">
      <div className="page-header">
        <h1>Welcome, {user.username}!</h1>
        <p>Your auction dashboard overview</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card blue">
          <div className="stat-label">Wallet Balance</div>
          <div className="stat-value">${user.wallet_balance?.toFixed(2)}</div>
        </div>
        <div className="stat-card orange">
          <div className="stat-label">In Escrow</div>
          <div className="stat-value">${user.escrow_balance?.toFixed(2)}</div>
        </div>
        <div className="stat-card green">
          <div className="stat-label">Active Auctions</div>
          <div className="stat-value">{active.length}</div>
        </div>
        <div className="stat-card purple">
          <div className="stat-label">Your Role</div>
          <div className="stat-value" style={{fontSize:'1.3rem', textTransform:'capitalize'}}>{user.role}</div>
        </div>
      </div>

      <div style={{marginBottom:'1.5rem', display:'flex', justifyContent:'space-between', alignItems:'center'}}>
        <h2 style={{fontSize:'1.3rem', fontWeight:700}}>🔴 Live Auctions</h2>
        <Link to="/auctions" className="btn btn-outline btn-sm">View All →</Link>
      </div>

      {active.length === 0 ? (
        <div className="empty-state"><div className="icon">📭</div><h3>No active auctions right now</h3><p>Check back soon or explore scheduled auctions.</p></div>
      ) : (
        <div className="grid-3">
          {active.map(a => (
            <Link to={`/auctions/${a.id}`} key={a.id} style={{textDecoration:'none',color:'inherit'}}>
              <div className="auction-card">
                <div className="auction-card-img">🏷️</div>
                <div className="auction-card-body">
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'6px'}}>
                    <span className="badge badge-active"><span className="live-dot"></span> Live</span>
                    <Countdown endTime={a.end_time} />
                  </div>
                  <div className="auction-card-title">{a.title}</div>
                  <div className="auction-card-desc">{a.description || 'No description'}</div>
                  <div className="auction-card-footer">
                    <div>
                      <div className="auction-price-label">Current Bid</div>
                      <div className="auction-price">${a.current_highest_bid}</div>
                    </div>
                    <div style={{textAlign:'right'}}>
                      <div className="auction-price-label">Highest Bidder</div>
                      <div style={{fontSize:'0.85rem',fontWeight:600,color:'var(--accent)'}}>{a.highest_bidder_name || 'No bids'}</div>
                    </div>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
