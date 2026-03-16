import { useState, useEffect } from 'react';
import { getAnalytics, getUsers, addCredits, removeCredits } from '../services/api';
import { toast } from 'react-hot-toast';
import { Bar, Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend } from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

export default function AdminDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creditModal, setCreditModal] = useState(null);
  const [amount, setAmount] = useState('');

  useEffect(() => {
    Promise.all([getAnalytics(), getUsers()])
      .then(([a, u]) => { setAnalytics(a); setUsers(u); })
      .catch(() => toast.error('Failed to load admin data'))
      .finally(() => setLoading(false));
  }, []);

  const handleCredit = async (action) => {
    if (!amount || parseFloat(amount) <= 0) return toast.error('Enter a valid amount');
    try {
      if (action === 'add') await addCredits(creditModal.id, parseFloat(amount));
      else await removeCredits(creditModal.id, parseFloat(amount));
      toast.success(`Credits ${action === 'add' ? 'added' : 'removed'} successfully`);
      setCreditModal(null); setAmount('');
      const u = await getUsers(); setUsers(u);
    } catch (err) { toast.error(err.message); }
  };

  if (loading) return <div className="loader"><div className="spinner"></div></div>;

  const bidChartData = {
    labels: analytics?.bidActivity?.map(b => b.date) || [],
    datasets: [{
      label: 'Daily Bids',
      data: analytics?.bidActivity?.map(b => b.count) || [],
      backgroundColor: 'rgba(59,130,246,0.6)',
      borderColor: '#3b82f6',
      borderWidth: 2, borderRadius: 6,
    }]
  };

  const auctionDistribution = {
    labels: ['Active', 'Scheduled', 'Ended'],
    datasets: [{
      data: [analytics?.activeAuctions || 0, analytics?.scheduledAuctions || 0, analytics?.endedAuctions || 0],
      backgroundColor: ['#10b981', '#f59e0b', '#ef4444'],
      borderWidth: 0,
    }]
  };

  const chartOpts = {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { backgroundColor: '#1a2234', borderColor: '#1e3a5f', borderWidth: 1 } },
    scales: { x: { grid: { color: '#1e3a5f33' }, ticks: { color: '#64748b' } }, y: { grid: { color: '#1e3a5f33' }, ticks: { color: '#64748b' } } }
  };

  return (
    <div className="page-container fade-in">
      <div className="page-header"><h1>📊 Admin Dashboard</h1><p>System overview and user management</p></div>

      <div className="stats-grid">
        <div className="stat-card blue"><div className="stat-label">Total Users</div><div className="stat-value">{analytics?.totalUsers}</div></div>
        <div className="stat-card green"><div className="stat-label">Active Auctions</div><div className="stat-value">{analytics?.activeAuctions}</div></div>
        <div className="stat-card purple"><div className="stat-label">Total Bids</div><div className="stat-value">{analytics?.totalBids}</div></div>
        <div className="stat-card orange"><div className="stat-label">Escrow Locked</div><div className="stat-value">${analytics?.totalEscrowLocked?.toFixed(0)}</div></div>
      </div>

      {/* Charts */}
      <div className="grid-2" style={{marginBottom:'2rem'}}>
        <div className="card">
          <h3 style={{fontWeight:700,marginBottom:'1rem'}}>📈 Bid Activity (7 Days)</h3>
          <div style={{height:'250px'}}>
            {analytics?.bidActivity?.length > 0 ? <Bar data={bidChartData} options={chartOpts} /> : <div className="empty-state" style={{padding:'2rem'}}><p>No bid activity data yet</p></div>}
          </div>
        </div>
        <div className="card">
          <h3 style={{fontWeight:700,marginBottom:'1rem'}}>🎯 Auction Distribution</h3>
          <div style={{height:'250px',display:'flex',alignItems:'center',justifyContent:'center'}}>
            {(analytics?.totalAuctions || 0) > 0 ? <Doughnut data={auctionDistribution} options={{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'bottom',labels:{color:'#94a3b8',padding:15}}}}} /> : <div className="empty-state" style={{padding:'2rem'}}><p>No auctions yet</p></div>}
          </div>
        </div>
      </div>

      {/* System stats */}
      <div className="grid-2" style={{marginBottom:'2rem'}}>
        <div className="card">
          <h3 style={{fontWeight:700,marginBottom:'1rem'}}>💰 System Credits</h3>
          <div style={{display:'flex',justifyContent:'space-between',padding:'12px',background:'var(--bg-input)',borderRadius:'var(--radius-sm)',marginBottom:'8px'}}>
            <span>Total in Wallets</span><span style={{fontWeight:700,color:'var(--success)'}}>${analytics?.totalCreditsInSystem?.toFixed(2)}</span>
          </div>
          <div style={{display:'flex',justifyContent:'space-between',padding:'12px',background:'var(--bg-input)',borderRadius:'var(--radius-sm)'}}>
            <span>Locked in Escrow</span><span style={{fontWeight:700,color:'var(--warning)'}}>${analytics?.totalEscrowLocked?.toFixed(2)}</span>
          </div>
        </div>
        <div className="card">
          <h3 style={{fontWeight:700,marginBottom:'1rem'}}>🏆 Top Auctions</h3>
          {analytics?.topAuctions?.length > 0 ? analytics.topAuctions.map((a,i) => (
            <div key={a.id} style={{display:'flex',justifyContent:'space-between',padding:'8px 0',borderBottom: i < analytics.topAuctions.length-1 ? '1px solid var(--border)' : 'none',fontSize:'0.85rem'}}>
              <span>{a.title}</span>
              <span style={{color:'var(--accent)',fontWeight:600}}>{a.bid_count} bids</span>
            </div>
          )) : <p style={{color:'var(--text-muted)',fontSize:'0.85rem'}}>No auctions yet</p>}
        </div>
      </div>

      {/* User Management */}
      <h2 style={{fontSize:'1.2rem',fontWeight:700,marginBottom:'1rem'}}>👥 User Management</h2>
      <div className="table-container">
        <table>
          <thead><tr><th>User</th><th>Email</th><th>Role</th><th>Wallet</th><th>Escrow</th><th>Joined</th><th>Actions</th></tr></thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id}>
                <td style={{fontWeight:600}}>{u.username}</td>
                <td style={{color:'var(--text-muted)'}}>{u.email}</td>
                <td><span className={`badge ${u.role==='admin'?'badge-active':'badge-scheduled'}`}>{u.role}</span></td>
                <td style={{fontWeight:700,color:'var(--success)'}}>${u.wallet_balance?.toFixed(2)}</td>
                <td style={{fontWeight:700,color:'var(--warning)'}}>${u.escrow_balance?.toFixed(2)}</td>
                <td style={{color:'var(--text-muted)',fontSize:'0.8rem'}}>{new Date(u.created_at).toLocaleDateString()}</td>
                <td>
                  {u.role !== 'admin' && (
                    <button className="btn btn-outline btn-sm" onClick={()=>setCreditModal(u)}>💰 Credits</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Credit Modal */}
      {creditModal && (
        <div className="modal-overlay" onClick={()=>setCreditModal(null)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h3 className="modal-title">💰 Manage Credits – {creditModal.username}</h3>
            <div style={{marginBottom:'1rem',padding:'12px',background:'var(--bg-input)',borderRadius:'var(--radius-sm)'}}>
              <span style={{color:'var(--text-muted)'}}>Current Balance: </span>
              <span style={{fontWeight:700,color:'var(--success)'}}>${creditModal.wallet_balance?.toFixed(2)}</span>
            </div>
            <div className="form-group">
              <label className="form-label">Amount</label>
              <input className="form-input" type="number" min="1" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Enter amount" />
            </div>
            <div className="modal-actions">
              <button className="btn btn-outline" onClick={()=>setCreditModal(null)}>Cancel</button>
              <button className="btn btn-danger btn-sm" onClick={()=>handleCredit('remove')}>Remove</button>
              <button className="btn btn-success btn-sm" onClick={()=>handleCredit('add')}>Add Credits</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
