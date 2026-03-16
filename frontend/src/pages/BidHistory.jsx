import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getBidHistory } from '../services/api';
import { useAuth } from '../App';

export default function BidHistory() {
  const { user } = useAuth();
  const [bids, setBids] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { getBidHistory().then(setBids).catch(()=>{}).finally(()=>setLoading(false)); }, []);

  return (
    <div className="page-container fade-in">
      <div className="page-header"><h1>📜 My Bid History</h1><p>Track all your auction bids</p></div>

      {loading ? <div className="loader"><div className="spinner"></div></div> : bids.length === 0 ? (
        <div className="empty-state"><div className="icon">🎯</div><h3>No bids yet</h3><p>Start bidding on active auctions!</p></div>
      ) : (
        <div className="table-container">
          <table>
            <thead><tr><th>Auction</th><th>Bid Amount</th><th>Status</th><th>Result</th><th>Date</th></tr></thead>
            <tbody>
              {bids.map(b => {
                const isHighest = b.highest_bidder_id === user.id;
                const isEnded = b.auction_status === 'ended';
                return (
                  <tr key={b.id}>
                    <td><Link to={`/auctions/${b.auction_id}`} style={{color:'var(--accent)',textDecoration:'none',fontWeight:600}}>{b.auction_title}</Link></td>
                    <td style={{fontWeight:700,color:'var(--success)'}}>${b.bid_amount?.toFixed(2)}</td>
                    <td><span className={`badge ${b.auction_status==='active'?'badge-active':b.auction_status==='scheduled'?'badge-scheduled':'badge-ended'}`}>{b.auction_status}</span></td>
                    <td>{isEnded ? (isHighest ? <span style={{color:'var(--success)',fontWeight:700}}>🏆 Won</span> : <span style={{color:'var(--danger)'}}>Outbid</span>) : isHighest ? <span style={{color:'var(--success)'}}>Leading</span> : <span style={{color:'var(--warning)'}}>Outbid</span>}</td>
                    <td style={{color:'var(--text-muted)',fontSize:'0.8rem'}}>{new Date(b.created_at).toLocaleString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
