const express = require('express');
const { getOne, getAll, runQuery, saveDatabase } = require('../database');
const { authenticateToken } = require('../middleware/auth');
const { bidLimiter } = require('../middleware/rateLimiter');
const router = express.Router();

// Place a bid
router.post('/', authenticateToken, bidLimiter, (req, res) => {
  try {
    const { auction_id, bid_amount } = req.body;
    if (!auction_id || !bid_amount) return res.status(400).json({ error: 'auction_id and bid_amount are required' });
    const amount = parseFloat(bid_amount);
    if (isNaN(amount) || amount <= 0) return res.status(400).json({ error: 'Invalid bid amount' });
    const result = placeBid(req.user.id, Number(auction_id), amount, req.app.get('io'));
    res.json(result);
  } catch (err) {
    console.error('Bid error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// Bid history for current user
router.get('/history', authenticateToken, (req, res) => {
  try {
    const bids = getAll(`
      SELECT b.*, a.title as auction_title, a.status as auction_status, a.current_highest_bid, a.highest_bidder_id
      FROM bids b JOIN auctions a ON b.auction_id = a.id WHERE b.bidder_id = ? ORDER BY b.created_at DESC`, [req.user.id]);
    res.json(bids);
  } catch (err) { res.status(500).json({ error: 'Failed to fetch bid history' }); }
});

// Bids for an auction
router.get('/auction/:auctionId', authenticateToken, (req, res) => {
  try {
    const bids = getAll(`
      SELECT b.*, u.username as bidder_name FROM bids b JOIN users u ON b.bidder_id = u.id
      WHERE b.auction_id = ? ORDER BY b.created_at DESC LIMIT 100`, [Number(req.params.auctionId)]);
    res.json(bids);
  } catch (err) { res.status(500).json({ error: 'Failed to fetch bids' }); }
});

function placeBid(userId, auctionId, bidAmount, io) {
  // 1. Validate auction
  const auction = getOne('SELECT * FROM auctions WHERE id = ?', [auctionId]);
  if (!auction) throw new Error('Auction not found');
  if (auction.status !== 'active') throw new Error('Auction is not active');

  const now = new Date();
  const endTime = new Date(auction.end_time);
  if (now > endTime) throw new Error('Auction has ended');

  if (bidAmount <= auction.current_highest_bid) throw new Error(`Bid must be higher than current highest bid: $${auction.current_highest_bid}`);
  if (auction.highest_bidder_id === userId) throw new Error('You are already the highest bidder');

  // 2. Get bidder
  const bidder = getOne('SELECT * FROM users WHERE id = ?', [userId]);
  if (!bidder) throw new Error('Bidder not found');
  if (bidder.wallet_balance < bidAmount) throw new Error('Insufficient wallet balance');

  // 3. Refund previous highest bidder
  if (auction.highest_bidder_id) {
    runQuery('UPDATE users SET wallet_balance = wallet_balance + ?, escrow_balance = escrow_balance - ? WHERE id = ?',
      [auction.current_highest_bid, auction.current_highest_bid, auction.highest_bidder_id]);
    runQuery('INSERT INTO transactions (user_id, type, amount, description, auction_id) VALUES (?, ?, ?, ?, ?)',
      [auction.highest_bidder_id, 'escrow_release', auction.current_highest_bid, `Outbid on: "${auction.title}"`, auctionId]);

    if (io) {
      io.to(`user_${auction.highest_bidder_id}`).emit('refund_triggered', {
        auction_id: auctionId, amount: auction.current_highest_bid, auction_title: auction.title
      });
    }
  }

  // 4. Lock new bidder's credits in escrow
  runQuery('UPDATE users SET wallet_balance = wallet_balance - ?, escrow_balance = escrow_balance + ? WHERE id = ?',
    [bidAmount, bidAmount, userId]);
  runQuery('INSERT INTO transactions (user_id, type, amount, description, auction_id) VALUES (?, ?, ?, ?, ?)',
    [userId, 'escrow_lock', bidAmount, `Bid on: "${auction.title}"`, auctionId]);

  // 5. Record bid
  runQuery('INSERT INTO bids (auction_id, bidder_id, bid_amount) VALUES (?, ?, ?)', [auctionId, userId, bidAmount]);

  // 6. Update auction
  runQuery('UPDATE auctions SET current_highest_bid = ?, highest_bidder_id = ? WHERE id = ?', [bidAmount, userId, auctionId]);

  const updatedAuction = getOne(`SELECT a.*, u.username as highest_bidder_name FROM auctions a LEFT JOIN users u ON a.highest_bidder_id = u.id WHERE a.id = ?`, [auctionId]);
  const updatedBidder = getOne('SELECT id, username, wallet_balance, escrow_balance FROM users WHERE id = ?', [userId]);

  // 7. Broadcast
  if (io) {
    io.to(`auction_${auctionId}`).emit('new_bid', {
      auction: updatedAuction,
      bid: { bidder_name: updatedBidder.username, bid_amount: bidAmount, timestamp: new Date().toISOString() }
    });
    io.emit('auction_updated', updatedAuction);
  }

  saveDatabase();
  return { auction: updatedAuction, bidder: updatedBidder };
}

module.exports = router;
module.exports.placeBid = placeBid;
