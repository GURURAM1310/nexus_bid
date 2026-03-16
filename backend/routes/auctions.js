const express = require('express');
const { getOne, getAll, runQuery, getDb, saveDatabase } = require('../database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const router = express.Router();

// Get all auctions
router.get('/', authenticateToken, (req, res) => {
  try {
    const { status } = req.query;
    let auctions;
    if (status) {
      auctions = getAll(`
        SELECT a.*, u.username as highest_bidder_name, c.username as created_by_name
        FROM auctions a LEFT JOIN users u ON a.highest_bidder_id = u.id LEFT JOIN users c ON a.created_by = c.id
        WHERE a.status = ? ORDER BY a.created_at DESC`, [status]);
    } else {
      auctions = getAll(`
        SELECT a.*, u.username as highest_bidder_name, c.username as created_by_name
        FROM auctions a LEFT JOIN users u ON a.highest_bidder_id = u.id LEFT JOIN users c ON a.created_by = c.id
        ORDER BY a.created_at DESC`);
    }
    res.json(auctions);
  } catch (err) {
    console.error('Get auctions error:', err);
    res.status(500).json({ error: 'Failed to fetch auctions' });
  }
});

// Get single auction
router.get('/:id', authenticateToken, (req, res) => {
  try {
    const auction = getOne(`
      SELECT a.*, u.username as highest_bidder_name, c.username as created_by_name
      FROM auctions a LEFT JOIN users u ON a.highest_bidder_id = u.id LEFT JOIN users c ON a.created_by = c.id
      WHERE a.id = ?`, [Number(req.params.id)]);
    if (!auction) return res.status(404).json({ error: 'Auction not found' });

    const bids = getAll(`SELECT b.*, u.username as bidder_name FROM bids b JOIN users u ON b.bidder_id = u.id WHERE b.auction_id = ? ORDER BY b.created_at DESC LIMIT 50`, [Number(req.params.id)]);
    const bidCount = getOne('SELECT COUNT(*) as count FROM bids WHERE auction_id = ?', [Number(req.params.id)]);

    res.json({ ...auction, bids, total_bids: bidCount?.count || 0 });
  } catch (err) {
    console.error('Get auction error:', err);
    res.status(500).json({ error: 'Failed to fetch auction' });
  }
});

// Create auction (Admin)
router.post('/', authenticateToken, requireAdmin, (req, res) => {
  try {
    const { title, description, image_url, start_time, end_time, starting_price } = req.body;
    if (!title || !start_time || !end_time) return res.status(400).json({ error: 'Title, start_time and end_time are required' });

    const sp = starting_price || 0;
    const result = runQuery(
      'INSERT INTO auctions (title, description, image_url, start_time, end_time, starting_price, current_highest_bid, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [title, description || '', image_url || '', start_time, end_time, sp, sp, req.user.id]
    );
    const auction = getOne('SELECT * FROM auctions WHERE id = ?', [result.lastInsertRowid]);
    res.status(201).json(auction);
  } catch (err) {
    console.error('Create auction error:', err);
    res.status(500).json({ error: 'Failed to create auction' });
  }
});

// Update auction (Admin)
router.put('/:id', authenticateToken, requireAdmin, (req, res) => {
  try {
    const { title, description, image_url, start_time, end_time, starting_price, status } = req.body;
    const auction = getOne('SELECT * FROM auctions WHERE id = ?', [Number(req.params.id)]);
    if (!auction) return res.status(404).json({ error: 'Auction not found' });

    runQuery(`UPDATE auctions SET title=?, description=?, image_url=?, start_time=?, end_time=?, starting_price=?, status=? WHERE id=?`, [
      title || auction.title, description !== undefined ? description : auction.description,
      image_url !== undefined ? image_url : auction.image_url, start_time || auction.start_time,
      end_time || auction.end_time, starting_price !== undefined ? starting_price : auction.starting_price,
      status || auction.status, Number(req.params.id)
    ]);
    const updated = getOne('SELECT * FROM auctions WHERE id = ?', [Number(req.params.id)]);
    res.json(updated);
  } catch (err) {
    console.error('Update auction error:', err);
    res.status(500).json({ error: 'Failed to update auction' });
  }
});

// Start auction (Admin)
router.post('/:id/start', authenticateToken, requireAdmin, (req, res) => {
  try {
    const auction = getOne('SELECT * FROM auctions WHERE id = ?', [Number(req.params.id)]);
    if (!auction) return res.status(404).json({ error: 'Auction not found' });
    if (auction.status === 'active') return res.status(400).json({ error: 'Auction already active' });

    runQuery('UPDATE auctions SET status = ? WHERE id = ?', ['active', Number(req.params.id)]);
    const updated = getOne('SELECT * FROM auctions WHERE id = ?', [Number(req.params.id)]);
    const io = req.app.get('io');
    if (io) io.emit('auction_started', updated);
    res.json(updated);
  } catch (err) {
    console.error('Start auction error:', err);
    res.status(500).json({ error: 'Failed to start auction' });
  }
});

// End auction (Admin)
router.post('/:id/end', authenticateToken, requireAdmin, (req, res) => {
  try {
    const result = endAuction(Number(req.params.id), req.app.get('io'));
    res.json(result);
  } catch (err) {
    console.error('End auction error:', err);
    res.status(500).json({ error: err.message || 'Failed to end auction' });
  }
});

// Delete auction (Admin)
router.delete('/:id', authenticateToken, requireAdmin, (req, res) => {
  try {
    const auctionId = Number(req.params.id);
    const auction = getOne('SELECT * FROM auctions WHERE id = ?', [auctionId]);
    if (!auction) return res.status(404).json({ error: 'Auction not found' });

    if (auction.status === 'active' && auction.highest_bidder_id) {
      runQuery('UPDATE users SET wallet_balance = wallet_balance + ?, escrow_balance = escrow_balance - ? WHERE id = ?',
        [auction.current_highest_bid, auction.current_highest_bid, auction.highest_bidder_id]);
      runQuery('INSERT INTO transactions (user_id, type, amount, description, auction_id) VALUES (?, ?, ?, ?, ?)',
        [auction.highest_bidder_id, 'refund', auction.current_highest_bid, `Auction "${auction.title}" cancelled`, auctionId]);
    }
    runQuery('DELETE FROM bids WHERE auction_id = ?', [auctionId]);
    runQuery('DELETE FROM auctions WHERE id = ?', [auctionId]);
    res.json({ message: 'Auction deleted' });
  } catch (err) {
    console.error('Delete auction error:', err);
    res.status(500).json({ error: 'Failed to delete auction' });
  }
});

function endAuction(auctionId, io) {
  const auction = getOne('SELECT * FROM auctions WHERE id = ?', [auctionId]);
  if (!auction) throw new Error('Auction not found');
  if (auction.status === 'ended') return auction;

  runQuery('UPDATE auctions SET status = ? WHERE id = ?', ['ended', auctionId]);

  if (auction.highest_bidder_id) {
    runQuery('UPDATE users SET escrow_balance = escrow_balance - ? WHERE id = ?',
      [auction.current_highest_bid, auction.highest_bidder_id]);
    runQuery('INSERT INTO transactions (user_id, type, amount, description, auction_id) VALUES (?, ?, ?, ?, ?)',
      [auction.highest_bidder_id, 'escrow_transfer', auction.current_highest_bid, `Won auction: "${auction.title}"`, auctionId]);
  }

  const updated = getOne('SELECT a.*, u.username as highest_bidder_name FROM auctions a LEFT JOIN users u ON a.highest_bidder_id = u.id WHERE a.id = ?', [auctionId]);
  if (io) {
    io.to(`auction_${auctionId}`).emit('auction_ended', updated);
    io.emit('auction_ended', updated);
  }
  return updated;
}

module.exports = router;
module.exports.endAuction = endAuction;
