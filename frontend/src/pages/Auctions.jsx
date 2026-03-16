import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getAuctions } from '../services/api';
import { getSocket } from '../socket/socket';

export default function Auctions() {
  const [auctions, setAuctions] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const data = await getAuctions(filter === 'all' ? undefined : filter);
      setAuctions(data);
    } catch(e) {}
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [filter]);
  useEffect(() => {
    const socket = getSocket();
    if (socket) {
      socket.on('auction_started', load);
      socket.on('auction_ended', load);
      socket.on('auction_updated', load);
      return () => { socket.off('auction_started', load); socket.off('auction_ended', load); socket.off('auction_updated', load); };
    }
  }, [filter]);

  const statusBadge = (s) => {
    if (s==='active') return <span className="badge badge-active">🟢 Active</span>;
    if (s==='scheduled') return <span className="badge badge-scheduled">🟡 Scheduled</span>;
    return <span className="badge badge-ended">🔴 Ended</span>;
  };

  return (
    <div className="page-container fade-in">
      <div className="page-header">
        <h1>Auction Market</h1>
        <p>Browse and bid on live and upcoming auctions</p>
      </div>

      <div style={{display:'flex',gap:'8px',marginBottom:'2rem',flexWrap:'wrap'}}>
        {['all','active','scheduled','ended'].map(f => (
          <button key={f} className={`btn btn-sm ${filter===f ? 'btn-primary' : 'btn-outline'}`} onClick={()=>{setFilter(f);setLoading(true);}}>
            {f === 'all' ? '📋 All' : f === 'active' ? '🟢 Active' : f === 'scheduled' ? '🟡 Scheduled' : '🔴 Ended'}
          </button>
        ))}
      </div>

      {loading ? <div className="loader"><div className="spinner"></div></div> : auctions.length === 0 ? (
        <div className="empty-state"><div className="icon">🔍</div><h3>No auctions found</h3><p>Try a different filter.</p></div>
      ) : (
        <div className="grid-3">
          {auctions.map(a => (
            <Link to={`/auctions/${a.id}`} key={a.id} style={{textDecoration:'none',color:'inherit'}}>
              <div className="auction-card">
                <div className="auction-card-img" style={{background: a.status==='active' ? 'linear-gradient(135deg,#10b981,#06b6d4)' : a.status==='scheduled' ? 'linear-gradient(135deg,#f59e0b,#ef4444)' : 'linear-gradient(135deg,#64748b,#475569)'}}>
                  {a.status==='active' ? '🔥' : a.status==='scheduled' ? '⏰' : '🏆'}
                </div>
                <div className="auction-card-body">
                  {statusBadge(a.status)}
                  <div className="auction-card-title" style={{marginTop:'8px'}}>{a.title}</div>
                  <div className="auction-card-desc">{a.description || 'No description provided'}</div>
                  <div className="auction-card-footer">
                    <div>
                      <div className="auction-price-label">{a.status==='active' ? 'Current Bid' : a.status==='ended' ? 'Final Price' : 'Starting Price'}</div>
                      <div className="auction-price">${a.current_highest_bid || a.starting_price}</div>
                    </div>
                    {a.highest_bidder_name && <div style={{textAlign:'right',fontSize:'0.8rem',color:'var(--text-muted)'}}>by {a.highest_bidder_name}</div>}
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
