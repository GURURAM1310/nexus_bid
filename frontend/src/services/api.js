const API_URL = 'http://localhost:3001/api';

function getHeaders() {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function request(endpoint, options = {}) {
  const res = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: getHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// Auth
export const login = (email, password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
export const register = (username, email, password) => request('/auth/register', { method: 'POST', body: JSON.stringify({ username, email, password }) });
export const getMe = () => request('/auth/me');

// Auctions
export const getAuctions = (status) => request(`/auctions${status ? `?status=${status}` : ''}`);
export const getAuction = (id) => request(`/auctions/${id}`);
export const createAuction = (data) => request('/auctions', { method: 'POST', body: JSON.stringify(data) });
export const updateAuction = (id, data) => request(`/auctions/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const startAuction = (id) => request(`/auctions/${id}/start`, { method: 'POST' });
export const endAuction = (id) => request(`/auctions/${id}/end`, { method: 'POST' });
export const deleteAuction = (id) => request(`/auctions/${id}`, { method: 'DELETE' });

// Bids
export const placeBid = (auction_id, bid_amount) => request('/bids', { method: 'POST', body: JSON.stringify({ auction_id, bid_amount }) });
export const getBidHistory = () => request('/bids/history');
export const getAuctionBids = (auctionId) => request(`/bids/auction/${auctionId}`);

// Wallet
export const getWallet = () => request('/wallet');
export const getTransactions = () => request('/wallet/transactions');

// Admin
export const getUsers = () => request('/admin/users');
export const addCredits = (userId, amount) => request(`/admin/users/${userId}/credit`, { method: 'POST', body: JSON.stringify({ amount }) });
export const removeCredits = (userId, amount) => request(`/admin/users/${userId}/debit`, { method: 'POST', body: JSON.stringify({ amount }) });
export const getAnalytics = () => request('/admin/analytics');
