import { useState, useEffect } from 'react';
import { getAuctions, createAuction, updateAuction, startAuction, endAuction, deleteAuction } from '../services/api';
import { toast } from 'react-hot-toast';

const defaultForm = { title:'', description:'', starting_price:'', start_time:'', end_time:'' };

function formatDateForInput(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const pad = n => String(n).padStart(2,'0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AuctionManagement() {
  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(defaultForm);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try { const data = await getAuctions(); setAuctions(data); }
    catch(e) { toast.error('Failed to load auctions'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => { setEditing(null); setForm(defaultForm); setShowModal(true); };

  const openEdit = (a) => {
    setEditing(a);
    setForm({
      title: a.title, description: a.description || '', starting_price: a.starting_price,
      start_time: formatDateForInput(a.start_time), end_time: formatDateForInput(a.end_time)
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        starting_price: parseFloat(form.starting_price) || 0,
        start_time: new Date(form.start_time).toISOString(),
        end_time: new Date(form.end_time).toISOString(),
      };
      if (editing) {
        await updateAuction(editing.id, payload);
        toast.success('Auction updated');
      } else {
        await createAuction(payload);
        toast.success('Auction created');
      }
      setShowModal(false);
      load();
    } catch(err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const handleStart = async (id) => {
    try { await startAuction(id); toast.success('Auction started!'); load(); }
    catch(err) { toast.error(err.message); }
  };

  const handleEnd = async (id) => {
    if (!confirm('End this auction? Winner will be determined.')) return;
    try { await endAuction(id); toast.success('Auction ended!'); load(); }
    catch(err) { toast.error(err.message); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this auction? This cannot be undone.')) return;
    try { await deleteAuction(id); toast.success('Auction deleted'); load(); }
    catch(err) { toast.error(err.message); }
  };

  const statusBadge = (s) => {
    if (s==='active') return <span className="badge badge-active">🟢 Active</span>;
    if (s==='scheduled') return <span className="badge badge-scheduled">🟡 Scheduled</span>;
    return <span className="badge badge-ended">🔴 Ended</span>;
  };

  if (loading) return <div className="loader"><div className="spinner"></div></div>;

  return (
    <div className="page-container fade-in">
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'2rem'}}>
        <div className="page-header" style={{marginBottom:0}}>
          <h1>⚙️ Auction Management</h1>
          <p>Create, modify, and manage auction lifecycle</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>+ Create Auction</button>
      </div>

      {auctions.length === 0 ? (
        <div className="empty-state"><div className="icon">🏷️</div><h3>No auctions created</h3><p>Create your first auction to get started.</p></div>
      ) : (
        <div className="table-container">
          <table>
            <thead><tr><th>Title</th><th>Status</th><th>Starting Price</th><th>Current Bid</th><th>Top Bidder</th><th>Start</th><th>End</th><th>Actions</th></tr></thead>
            <tbody>
              {auctions.map(a => (
                <tr key={a.id}>
                  <td style={{fontWeight:600,maxWidth:'200px',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{a.title}</td>
                  <td>{statusBadge(a.status)}</td>
                  <td>${a.starting_price}</td>
                  <td style={{fontWeight:700,color:'var(--success)'}}>${a.current_highest_bid}</td>
                  <td style={{color:'var(--text-muted)'}}>{a.highest_bidder_name || '—'}</td>
                  <td style={{fontSize:'0.75rem',color:'var(--text-muted)'}}>{new Date(a.start_time).toLocaleString()}</td>
                  <td style={{fontSize:'0.75rem',color:'var(--text-muted)'}}>{new Date(a.end_time).toLocaleString()}</td>
                  <td>
                    <div style={{display:'flex',gap:'4px',flexWrap:'wrap'}}>
                      {a.status === 'scheduled' && <>
                        <button className="btn btn-success btn-sm" onClick={()=>handleStart(a.id)}>▶ Start</button>
                        <button className="btn btn-outline btn-sm" onClick={()=>openEdit(a)}>✏️</button>
                      </>}
                      {a.status === 'active' && <button className="btn btn-warning btn-sm" onClick={()=>handleEnd(a.id)}>⏹ End</button>}
                      <button className="btn btn-danger btn-sm" onClick={()=>handleDelete(a.id)}>🗑️</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={()=>setShowModal(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h3 className="modal-title">{editing ? '✏️ Edit Auction' : '🆕 Create Auction'}</h3>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Title *</label>
                <input className="form-input" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} required placeholder="e.g. Vintage Watch Collection" />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea className="form-textarea" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Describe this auction..." />
              </div>
              <div className="form-group">
                <label className="form-label">Starting Price ($)</label>
                <input className="form-input" type="number" min="0" step="0.01" value={form.starting_price} onChange={e=>setForm({...form,starting_price:e.target.value})} placeholder="0.00" />
              </div>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'1rem'}}>
                <div className="form-group">
                  <label className="form-label">Start Time *</label>
                  <input className="form-input" type="datetime-local" value={form.start_time} onChange={e=>setForm({...form,start_time:e.target.value})} required />
                </div>
                <div className="form-group">
                  <label className="form-label">End Time *</label>
                  <input className="form-input" type="datetime-local" value={form.end_time} onChange={e=>setForm({...form,end_time:e.target.value})} required />
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-outline" onClick={()=>setShowModal(false)}>Cancel</button>
                <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Saving...' : editing ? 'Update' : 'Create Auction'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
