const express = require('express');
const { getOne, getAll } = require('../database');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

router.get('/', authenticateToken, (req, res) => {
  try {
    const user = getOne('SELECT id, wallet_balance, escrow_balance FROM users WHERE id = ?', [req.user.id]);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) { res.status(500).json({ error: 'Failed to fetch wallet' }); }
});

router.get('/transactions', authenticateToken, (req, res) => {
  try {
    const transactions = getAll(`
      SELECT t.*, a.title as auction_title FROM transactions t
      LEFT JOIN auctions a ON t.auction_id = a.id WHERE t.user_id = ? ORDER BY t.created_at DESC LIMIT 100`, [req.user.id]);
    res.json(transactions);
  } catch (err) { res.status(500).json({ error: 'Failed to fetch transactions' }); }
});

module.exports = router;
