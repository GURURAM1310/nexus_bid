import { useState, useEffect } from 'react';
import { getWallet, getTransactions } from '../services/api';
import { useAuth } from '../App';

export default function Wallet() {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getTransactions().then(setTransactions).catch(()=>{}).finally(()=>setLoading(false));
  }, []);

  const typeLabels = {
    deposit: '💰 Deposit', withdrawal: '💸 Withdrawal', escrow_lock: '🔒 Escrow Lock',
    escrow_release: '🔓 Escrow Release', escrow_transfer: '💎 Auction Won', refund: '↩️ Refund',
    admin_credit: '🎁 Admin Credit', admin_debit: '🏷️ Admin Debit'
  };

  const isPositive = (type) => ['deposit','admin_credit','escrow_release','refund'].includes(type);

  return (
    <div className="page-container fade-in">
      <div className="page-header"><h1>💎 My Wallet</h1><p>Manage your credits and view transactions</p></div>

      <div className="wallet-summary">
        <div className="wallet-card available">
          <div className="label">Available Balance</div>
          <div className="value">${user.wallet_balance?.toFixed(2)}</div>
        </div>
        <div className="wallet-card escrow">
          <div className="label">Locked in Escrow</div>
          <div className="value">${user.escrow_balance?.toFixed(2)}</div>
        </div>
        <div className="wallet-card total">
          <div className="label">Total Credits</div>
          <div className="value">${((user.wallet_balance || 0) + (user.escrow_balance || 0)).toFixed(2)}</div>
        </div>
      </div>

      <h2 style={{fontSize:'1.2rem',fontWeight:700,marginBottom:'1rem'}}>Transaction History</h2>

      {loading ? <div className="loader"><div className="spinner"></div></div> : transactions.length === 0 ? (
        <div className="empty-state"><div className="icon">📭</div><h3>No transactions yet</h3></div>
      ) : (
        <div className="table-container">
          <table>
            <thead><tr><th>Type</th><th>Amount</th><th>Description</th><th>Date</th></tr></thead>
            <tbody>
              {transactions.map(t => (
                <tr key={t.id}>
                  <td>{typeLabels[t.type] || t.type}</td>
                  <td style={{fontWeight:700,color:isPositive(t.type)?'var(--success)':'var(--danger)'}}>
                    {isPositive(t.type)?'+':'-'}${t.amount?.toFixed(2)}
                  </td>
                  <td style={{color:'var(--text-secondary)',fontSize:'0.8rem'}}>{t.description}</td>
                  <td style={{color:'var(--text-muted)',fontSize:'0.8rem'}}>{new Date(t.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
