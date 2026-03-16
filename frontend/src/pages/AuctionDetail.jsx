import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { getAuction, placeBid } from '../services/api';
import { useAuth } from '../App';
import { getSocket, joinAuction, leaveAuction } from '../socket/socket';
import { toast } from 'react-hot-toast';

function Countdown({ endTime, status }) {
  const [parts, setParts] = useState({ h:0, m:0, s:0 });
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    const calc = () => {
      const diff = new Date(endTime) - new Date();
      if (diff <= 0) { setEnded(true); return; }
      setParts({ h:Math.floor(diff/3600000), m:Math.floor((diff%3600000)/60000), s:Math.floor((diff%60000)/1000) });
    };
    calc();
    const iv = setInterval(calc, 1000);
    return () => clearInterval(iv);
  }, [endTime]);
  if (status === 'ended' || ended) return <div style={{color:'var(--danger)', fontWeight:700}}>⏱️ Auction Ended</div>;
  if (status === 'scheduled') return <div style={{color:'var(--warning)', fontWeight:700}}>⏰ Starts Soon</div>;
  return (
    <div className="countdown">
      <div className="countdown-unit"><div className="countdown-value">{parts.h}</div><div className="countdown-label">hrs</div></div>
      <span style={{color:'var(--text-muted)'}}>:</span>
      <div className="countdown-unit"><div className="countdown-value">{parts.m}</div><div className="countdown-label">min</div></div>
      <span style={{color:'var(--text-muted)'}}>:</span>
      <div className="countdown-unit"><div className="countdown-value">{parts.s}</div><div className="countdown-label">sec</div></div>
    </div>
  );
}

export default function AuctionDetail() {
  const { id } = useParams();
  const { user, refreshUser } = useAuth();
  const [auction, setAuction] = useState(null);
  const [bids, setBids] = useState([]);
  const [bidAmount, setBidAmount] = useState('');
  const [loading, setLoading] = useState(true);
  const [bidding, setBidding] = useState(false);
  const bidListRef = useRef(null);

  const load = async () => {
    try {
      const data = await getAuction(id);
      setAuction(data);
      setBids(data.bids || []);
    } catch(e) { toast.error('Failed to load auction'); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    load();
    joinAuction(id);
    const socket = getSocket();
    if (socket) {
      socket.on('new_bid', (data) => {
        setAuction(prev => ({ ...prev, ...data.auction }));
        setBids(prev => [data.bid, ...prev]);
        refreshUser();
      });
      socket.on('auction_ended', (data) => {
        if (data.id === Number(id)) {
          setAuction(prev => ({ ...prev, ...data }));
          toast('🏁 This auction has ended!');
          refreshUser();
        }
      });
    }
    return () => {
      leaveAuction(id);
      if (socket) { socket.off('new_bid'); socket.off('auction_ended'); }
    };
  }, [id]);

  const handleBid = async (e) => {
    e.preventDefault();
    if (!bidAmount) return;
    setBidding(true);
    try {
      const result = await placeBid(id, parseFloat(bidAmount));
      setAuction(prev => ({ ...prev, ...result.auction }));
      toast.success(`🎯 Bid placed: $${bidAmount}`);
      setBidAmount('');
      refreshUser();
    } catch(err) { toast.error(err.message); }
    finally { setBidding(false); }
  };

  const suggestBid = () => {
    const current = auction?.current_highest_bid || auction?.starting_price || 0;
    const increment = current < 100 ? 10 : current < 500 ? 25 : 50;
    return (current + increment).toFixed(2);
  };

  if (loading) return <div className="loader"><div className="spinner"></div></div>;
  if (!auction) return <div className="empty-state"><h3>Auction not found</h3></div>;

  const isActive = auction.status === 'active';
  const isWinner = auction.highest_bidder_id === user.id;

  return (
    <div className="page-container fade-in">
      <div className="auction-detail">
        {/* Left: Auction Info */}
        <div>
          <div style={{display:'flex',alignItems:'center',gap:'12px',marginBottom:'1rem'}}>
            <span className={`badge ${auction.status === 'active' ? 'badge-active' : auction.status === 'scheduled' ? 'badge-scheduled' : 'badge-ended'}`}>
              {auction.status === 'active' && <><span className="live-dot"></span> Live</>}
              {auction.status === 'scheduled' && '⏰ Scheduled'}
              {auction.status === 'ended' && '🏁 Ended'}
            </span>
            {isActive && <Countdown endTime={auction.end_time} status={auction.status} />}
          </div>

          <h1 style={{fontSize:'1.8rem',fontWeight:800,marginBottom:'0.5rem'}}>{auction.title}</h1>
          <p style={{color:'var(--text-secondary)',marginBottom:'2rem',lineHeight:1.8}}>{auction.description || 'No description provided.'}</p>

          <div className="card" style={{marginBottom:'1.5rem'}}>
            <h3 style={{marginBottom:'1rem',fontWeight:700}}>📋 Auction Details</h3>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'12px',fontSize:'0.85rem'}}>
              <div><span style={{color:'var(--text-muted)'}}>Starting Price:</span> <strong>${auction.starting_price}</strong></div>
              <div><span style={{color:'var(--text-muted)'}}>Total Bids:</span> <strong>{auction.total_bids || 0}</strong></div>
              <div><span style={{color:'var(--text-muted)'}}>Start:</span> <strong>{new Date(auction.start_time).toLocaleString()}</strong></div>
              <div><span style={{color:'var(--text-muted)'}}>End:</span> <strong>{new Date(auction.end_time).toLocaleString()}</strong></div>
            </div>
          </div>

          {/* Bid History */}
          <div className="card">
            <h3 style={{marginBottom:'1rem',fontWeight:700}}>📜 Recent Bids</h3>
            {bids.length === 0 ? <p style={{color:'var(--text-muted)',fontSize:'0.85rem'}}>No bids yet. Be the first!</p> : (
              <div className="bid-list" ref={bidListRef}>
                {bids.map((b, i) => (
                  <div className="bid-item" key={i}>
                    <div>
                      <span style={{fontWeight:600}}>{b.bidder_name}</span>
                      <span style={{color:'var(--text-muted)',fontSize:'0.75rem',marginLeft:'8px'}}>
                        {b.timestamp ? new Date(b.timestamp).toLocaleTimeString() : b.created_at ? new Date(b.created_at).toLocaleTimeString() : ''}
                      </span>
                    </div>
                    <span className="bid-amount">${b.bid_amount}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Bid Panel */}
        <div className="bid-panel">
          <div className="current-bid-display">
            <div className="current-bid-label">Current Highest Bid</div>
            <div className="current-bid-amount">${auction.current_highest_bid}</div>
            <div className="current-bid-user">
              {auction.highest_bidder_name ? (
                isWinner ? <span style={{color:'var(--success)'}}>🏆 You are the highest bidder!</span> : <span>by {auction.highest_bidder_name}</span>
              ) : 'No bids yet'}
            </div>
          </div>

          {isActive && !isWinner && (
            <form onSubmit={handleBid}>
              <div className="bid-input-group">
                <input className="form-input" type="number" step="0.01" min="0" placeholder={`Min: $${suggestBid()}`} value={bidAmount} onChange={e=>setBidAmount(e.target.value)} required />
                <button className="btn btn-primary" type="submit" disabled={bidding}>{bidding ? '...' : '🔨 Bid'}</button>
              </div>
              <button type="button" className="btn btn-outline btn-sm" style={{width:'100%',justifyContent:'center'}} onClick={()=>setBidAmount(suggestBid())}>
                Quick Bid: ${suggestBid()}
              </button>
            </form>
          )}

          {isActive && isWinner && (
            <div style={{textAlign:'center',padding:'1rem',background:'var(--success-bg)',borderRadius:'var(--radius-sm)',border:'1px solid rgba(16,185,129,0.3)'}}>
              <div style={{fontSize:'1.5rem'}}>🎉</div>
              <div style={{fontWeight:700,color:'var(--success)'}}>You're winning!</div>
              <div style={{fontSize:'0.8rem',color:'var(--text-muted)',marginTop:'4px'}}>Your bid of ${auction.current_highest_bid} is the highest</div>
            </div>
          )}

          {auction.status === 'ended' && (
            <div style={{textAlign:'center',padding:'1rem',background: isWinner ? 'var(--success-bg)' : 'var(--bg-input)',borderRadius:'var(--radius-sm)',border:`1px solid ${isWinner ? 'rgba(16,185,129,0.3)' : 'var(--border)'}`}}>
              <div style={{fontSize:'1.5rem'}}>{isWinner ? '🏆' : '🏁'}</div>
              <div style={{fontWeight:700,color: isWinner ? 'var(--success)' : 'var(--text-secondary)'}}>
                {isWinner ? 'You won this auction!' : `Won by ${auction.highest_bidder_name || 'N/A'}`}
              </div>
            </div>
          )}

          {auction.status === 'scheduled' && (
            <div style={{textAlign:'center',padding:'1rem',background:'var(--warning-bg)',borderRadius:'var(--radius-sm)',border:'1px solid rgba(245,158,11,0.3)'}}>
              <div style={{fontSize:'1.5rem'}}>⏰</div>
              <div style={{fontWeight:700,color:'var(--warning)'}}>Auction hasn't started yet</div>
              <div style={{fontSize:'0.8rem',color:'var(--text-muted)',marginTop:'4px'}}>Starts: {new Date(auction.start_time).toLocaleString()}</div>
            </div>
          )}

          <div style={{marginTop:'1.5rem',padding:'1rem',background:'var(--bg-input)',borderRadius:'var(--radius-sm)'}}>
            <div style={{fontSize:'0.75rem',color:'var(--text-muted)',fontWeight:600,marginBottom:'8px'}}>YOUR WALLET</div>
            <div style={{display:'flex',justifyContent:'space-between',fontSize:'0.85rem'}}>
              <span>Available:</span><span style={{fontWeight:700,color:'var(--success)'}}>${user.wallet_balance?.toFixed(2)}</span>
            </div>
            <div style={{display:'flex',justifyContent:'space-between',fontSize:'0.85rem',marginTop:'4px'}}>
              <span>In Escrow:</span><span style={{fontWeight:700,color:'var(--warning)'}}>${user.escrow_balance?.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
