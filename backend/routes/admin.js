const express = require('express');
const { getOne, getAll, runQuery } = require('../database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const router = express.Router();

router.get('/users', authenticateToken, requireAdmin, (req, res) => {
  try {
    const users = getAll('SELECT id, username, email, wallet_balance, escrow_balance, role, created_at FROM users ORDER BY created_at DESC');
    res.json(users);
  } catch (err) { res.status(500).json({ error: 'Failed to fetch users' }); }
});

router.post('/users/:id/credit', authenticateToken, requireAdmin, (req, res) => {
  try {
    const { amount } = req.body;
    if (!amount || amount <= 0) return res.status(400).json({ error: 'Invalid amount' });
    runQuery('UPDATE users SET wallet_balance = wallet_balance + ? WHERE id = ?', [amount, Number(req.params.id)]);
    runQuery('INSERT INTO transactions (user_id, type, amount, description) VALUES (?, ?, ?, ?)', [Number(req.params.id), 'admin_credit', amount, 'Credits added by admin']);
    const user = getOne('SELECT id, username, wallet_balance, escrow_balance FROM users WHERE id = ?', [Number(req.params.id)]);
    res.json(user);
  } catch (err) { res.status(500).json({ error: 'Failed to add credits' }); }
});

router.post('/users/:id/debit', authenticateToken, requireAdmin, (req, res) => {
  try {
    const { amount } = req.body;
    if (!amount || amount <= 0) return res.status(400).json({ error: 'Invalid amount' });
    const user = getOne('SELECT * FROM users WHERE id = ?', [Number(req.params.id)]);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.wallet_balance < amount) return res.status(400).json({ error: 'Insufficient balance' });
    runQuery('UPDATE users SET wallet_balance = wallet_balance - ? WHERE id = ?', [amount, Number(req.params.id)]);
    runQuery('INSERT INTO transactions (user_id, type, amount, description) VALUES (?, ?, ?, ?)', [Number(req.params.id), 'admin_debit', amount, 'Credits removed by admin']);
    const updated = getOne('SELECT id, username, wallet_balance, escrow_balance FROM users WHERE id = ?', [Number(req.params.id)]);
    res.json(updated);
  } catch (err) { res.status(500).json({ error: 'Failed to remove credits' }); }
});

router.get('/analytics', authenticateToken, requireAdmin, (req, res) => {
  try {
    const totalUsers = getOne("SELECT COUNT(*) as count FROM users WHERE role = 'bidder'");
    const activeAuctions = getOne("SELECT COUNT(*) as count FROM auctions WHERE status = 'active'");
    const totalAuctions = getOne('SELECT COUNT(*) as count FROM auctions');
    const totalBids = getOne('SELECT COUNT(*) as count FROM bids');
    const totalCredits = getOne('SELECT SUM(wallet_balance) as total FROM users');
    const totalEscrow = getOne('SELECT SUM(escrow_balance) as total FROM users');
    const endedAuctions = getOne("SELECT COUNT(*) as count FROM auctions WHERE status = 'ended'");
    const scheduledAuctions = getOne("SELECT COUNT(*) as count FROM auctions WHERE status = 'scheduled'");

    const bidActivity = getAll(`
      SELECT DATE(created_at) as date, COUNT(*) as count, SUM(bid_amount) as total_amount
      FROM bids WHERE created_at >= datetime('now', '-7 days') GROUP BY DATE(created_at) ORDER BY date ASC`);

    const topAuctions = getAll(`
      SELECT a.id, a.title, COUNT(b.id) as bid_count, a.current_highest_bid
      FROM auctions a LEFT JOIN bids b ON a.id = b.auction_id GROUP BY a.id ORDER BY bid_count DESC LIMIT 5`);

    res.json({
      totalUsers: totalUsers?.count || 0, activeAuctions: activeAuctions?.count || 0,
      totalAuctions: totalAuctions?.count || 0, endedAuctions: endedAuctions?.count || 0,
      scheduledAuctions: scheduledAuctions?.count || 0, totalBids: totalBids?.count || 0,
      totalCreditsInSystem: totalCredits?.total || 0, totalEscrowLocked: totalEscrow?.total || 0,
      bidActivity, topAuctions
    });
  } catch (err) {
    console.error('Analytics error:', err);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

module.exports = router;
